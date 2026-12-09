// YouTube-afdeling, pijplijn A: Twitch-chat anoniem en alleen lezend volgen (IRC over WebSocket).
//
// Twitch laat anonieme lezers toe met de nick "justinfan<getal>": geen account, geen sleutel, geen schrijfrechten.
// We sturen nooit iets in de chat behalve het protocol zelf (CAP, NICK, JOIN, PONG).
//
// De lezer verbindt opnieuw met oplopende wachttijd (1 s, 2 s, 4 s ... tot 60 s, met wat spreiding) bij een
// verbroken verbinding, een RECONNECT van Twitch of als er 6 minuten niets binnenkomt (Twitch pingt elke ~5 min).

export const TWITCH_IRC_URL = "wss://irc-ws.chat.twitch.tv:443";

export type IrcMessage = {
  tags: Record<string, string>;
  prefix: string | null;
  nick: string | null;
  command: string;
  params: string[];
  /** The trailing parameter (after " :"), e.g. the chat text of a PRIVMSG. */
  trailing: string | null;
};

const TAG_ESCAPES: Record<string, string> = { ":": ";", s: " ", "\\": "\\", r: "\r", n: "\n" };
function unescapeTag(v: string) { return v.replace(/\\(.)/g, (_, c: string) => TAG_ESCAPES[c] ?? c); }

/** Parses one IRCv3 line as Twitch sends it. Returns null for an empty or broken line. */
export function parseIrcLine(raw: string): IrcMessage | null {
  let line = raw.replace(/\r?\n$/, "");
  if (!line.trim()) return null;
  const tags: Record<string, string> = {};
  if (line.startsWith("@")) {
    const sp = line.indexOf(" "); if (sp < 0) return null;
    for (const part of line.slice(1, sp).split(";")) {
      if (!part) continue;
      const eq = part.indexOf("=");
      if (eq < 0) tags[part] = ""; else tags[part.slice(0, eq)] = unescapeTag(part.slice(eq + 1));
    }
    line = line.slice(sp + 1).trimStart();
  }
  let prefix: string | null = null;
  if (line.startsWith(":")) {
    const sp = line.indexOf(" "); if (sp < 0) return null;
    prefix = line.slice(1, sp); line = line.slice(sp + 1).trimStart();
  }
  let trailing: string | null = null;
  const t = line.indexOf(" :");
  if (t >= 0) { trailing = line.slice(t + 2); line = line.slice(0, t); }
  else if (line.startsWith(":")) { trailing = line.slice(1); line = ""; }
  const parts = line.split(" ").filter(Boolean);
  const command = (parts.shift() ?? "").toUpperCase();
  if (!command) return null;
  const params = trailing === null ? parts : [...parts, trailing];
  const nick = prefix && prefix.includes("!") ? prefix.slice(0, prefix.indexOf("!")) : null;
  return { tags, prefix, nick, command, params, trailing };
}

/** A WebSocket frame may hold several IRC lines. */
export function parseIrcFrame(frame: string): IrcMessage[] {
  return frame.split(/\r?\n/).map(parseIrcLine).filter((m): m is IrcMessage => m !== null);
}

export type TwitchChatMessage = { at: number; channel: string; user: string; text: string };

/** The subset of the WHATWG WebSocket that the reader needs; Node 22+ has it as a global. Tests pass a fake. */
export interface SocketLike {
  send(data: string): void;
  close(): void;
  onopen: ((ev: unknown) => void) | null;
  onmessage: ((ev: { data: unknown }) => void) | null;
  onclose: ((ev: unknown) => void) | null;
  onerror: ((ev: unknown) => void) | null;
}
export type SocketFactory = (url: string) => SocketLike;

export type Timers = {
  now(): number;
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(h: unknown): void;
};
const realTimers: Timers = {
  now: () => Date.now(),
  setTimeout: (fn, ms) => setTimeout(fn, ms),
  clearTimeout: h => clearTimeout(h as ReturnType<typeof setTimeout>),
};

/** 1 s, 2 s, 4 s ... capped at 60 s, with ±20% spread so many watchers never reconnect in the same second. */
export function backoffMs(attempt: number, random: () => number = Math.random) {
  const base = Math.min(60_000, 1000 * 2 ** Math.max(0, attempt));
  return Math.round(base * (0.8 + 0.4 * random()));
}

export type ReaderState = "verbinden" | "verbonden" | "wachten" | "gestopt";
export type ReaderEvent =
  | { type: "state"; state: ReaderState; detail?: string }
  | { type: "reconnect"; attempt: number; inMs: number; reason: string };

export type TwitchChatReaderOptions = {
  socketFactory?: SocketFactory;
  timers?: Timers;
  random?: () => number;
  /** No data at all for this long = dead connection. Twitch pings about every 5 minutes. */
  idleTimeoutMs?: number;
  url?: string;
};

function defaultSocketFactory(url: string): SocketLike {
  const WS = (globalThis as { WebSocket?: new (u: string) => SocketLike }).WebSocket;
  if (!WS) throw new Error("Deze Node-versie heeft geen ingebouwde WebSocket (Node 22 of nieuwer nodig).");
  return new WS(url);
}

/** Normalises a channel name the way Twitch IRC wants it: lowercase, no '#', only [a-z0-9_]. */
export function normaliseChannel(name: string) {
  const c = name.trim().toLowerCase().replace(/^#/, "").replace(/^https?:\/\/(www\.)?twitch\.tv\//, "").split(/[/?#]/)[0];
  if (!/^[a-z0-9_]{2,25}$/.test(c)) throw new Error(`Ongeldige Twitch-kanaalnaam: ${name}`);
  return c;
}

/** Anonymous read-only Twitch chat reader with reconnect. Call start(), then stop() when done. */
export class TwitchChatReader {
  readonly channel: string;
  private socket: SocketLike | null = null;
  private attempt = 0;
  private stopped = true;
  private retryTimer: unknown = null;
  private idleTimer: unknown = null;
  private readonly f: SocketFactory;
  private readonly t: Timers;
  private readonly random: () => number;
  private readonly idleTimeoutMs: number;
  private readonly url: string;
  private readonly onMessage: (m: TwitchChatMessage) => void;
  private readonly onEvent: (e: ReaderEvent) => void;
  state: ReaderState = "gestopt";
  /** How many times a new connection was opened after the first one. */
  reconnects = 0;
  messages = 0;

  constructor(channel: string, handlers: { onMessage: (m: TwitchChatMessage) => void; onEvent?: (e: ReaderEvent) => void }, opts: TwitchChatReaderOptions = {}) {
    this.channel = normaliseChannel(channel);
    this.onMessage = handlers.onMessage;
    this.onEvent = handlers.onEvent ?? (() => {});
    this.f = opts.socketFactory ?? defaultSocketFactory;
    this.t = opts.timers ?? realTimers;
    this.random = opts.random ?? Math.random;
    this.idleTimeoutMs = opts.idleTimeoutMs ?? 360_000;
    this.url = opts.url ?? TWITCH_IRC_URL;
  }

  start() {
    if (!this.stopped) return;
    this.stopped = false;
    this.connect();
  }

  stop() {
    this.stopped = true;
    if (this.retryTimer) this.t.clearTimeout(this.retryTimer);
    if (this.idleTimer) this.t.clearTimeout(this.idleTimer);
    this.retryTimer = this.idleTimer = null;
    const s = this.socket; this.socket = null;
    if (s) { s.onclose = s.onerror = s.onmessage = s.onopen = null; try { s.close(); } catch { /* already closed */ } }
    this.setState("gestopt");
  }

  private setState(state: ReaderState, detail?: string) { this.state = state; this.onEvent({ type: "state", state, detail }); }

  private connect() {
    if (this.stopped) return;
    this.setState("verbinden");
    let s: SocketLike;
    try { s = this.f(this.url); } catch (e) { this.scheduleReconnect(e instanceof Error ? e.message : "socket kon niet starten"); return; }
    this.socket = s;
    s.onopen = () => {
      // Tags give us tmi-sent-ts and stable user ids; commands give RECONNECT. "SCHMOOPIIE" is Twitch's documented
      // placeholder password for anonymous connections.
      s.send("CAP REQ :twitch.tv/tags twitch.tv/commands");
      s.send("PASS SCHMOOPIIE");
      s.send(`NICK justinfan${10000 + Math.floor(this.random() * 89999)}`);
      s.send(`JOIN #${this.channel}`);
      this.armIdle();
    };
    s.onmessage = ev => {
      this.armIdle();
      const text = typeof ev.data === "string" ? ev.data : String(ev.data);
      for (const m of parseIrcFrame(text)) this.handle(s, m);
    };
    s.onerror = () => { /* onclose follows and decides */ };
    s.onclose = () => { if (this.socket === s) { this.socket = null; this.scheduleReconnect("verbinding gesloten"); } };
  }

  private handle(s: SocketLike, m: IrcMessage) {
    switch (m.command) {
      case "PING": s.send(`PONG :${m.trailing ?? "tmi.twitch.tv"}`); return;
      case "RECONNECT": this.drop(s, "Twitch vroeg om opnieuw te verbinden"); return;
      case "JOIN":
        // Our own JOIN echo: the connection really works, so the next failure starts the backoff from 1 s again.
        if (m.nick?.startsWith("justinfan")) { this.attempt = 0; this.setState("verbonden", `#${this.channel}`); }
        return;
      case "NOTICE":
        if (/login authentication failed|improperly formatted auth/i.test(m.trailing ?? "")) this.drop(s, "aanmelding geweigerd");
        return;
      case "PRIVMSG": {
        const text = m.trailing ?? "";
        const user = m.tags["user-id"] || m.nick || m.tags["display-name"] || "?";
        this.messages++;
        // Local receipt time, not tmi-sent-ts: the meter compares with Date.now(), so both must use the same clock.
        this.onMessage({ at: this.t.now(), channel: (m.params[0] ?? "").replace(/^#/, ""), user, text });
        return;
      }
    }
  }

  private drop(s: SocketLike, reason: string) {
    if (this.socket !== s) return;
    this.socket = null;
    s.onclose = s.onerror = s.onmessage = s.onopen = null;
    try { s.close(); } catch { /* ignore */ }
    this.scheduleReconnect(reason);
  }

  private armIdle() {
    if (this.idleTimer) this.t.clearTimeout(this.idleTimer);
    const s = this.socket;
    this.idleTimer = this.t.setTimeout(() => { if (s && this.socket === s) this.drop(s, "geen gegevens ontvangen (time-out)"); }, this.idleTimeoutMs);
  }

  private scheduleReconnect(reason: string) {
    if (this.stopped) return;
    if (this.idleTimer) { this.t.clearTimeout(this.idleTimer); this.idleTimer = null; }
    const inMs = backoffMs(this.attempt, this.random);
    this.attempt++;
    this.onEvent({ type: "reconnect", attempt: this.attempt, inMs, reason });
    this.setState("wachten", reason);
    this.retryTimer = this.t.setTimeout(() => { this.retryTimer = null; this.reconnects++; this.connect(); }, inMs);
  }
}
