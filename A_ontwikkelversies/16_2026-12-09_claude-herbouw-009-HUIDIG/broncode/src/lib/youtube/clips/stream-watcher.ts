// YouTube-afdeling, Stream Watcher: chat in, elke seconde een momentscore uit, en een moment als de score 5 s boven
// de drempel blijft. Telt alleen, geen AI: dit kost niets per seconde.
//
// Privacy: de watcher bewaart chat alleen kort in het geheugen (laatste 60 s) en geeft bij een moment enkel de
// tekst door, zonder gebruikersnamen en zonder @vermeldingen.
import { ChatMeter, MomentDetector, momentScore, type Moment, type MomentSignals } from "../moment-score";
import { TwitchChatReader, type ReaderEvent, type SocketFactory, type Timers, type TwitchChatMessage } from "./twitch-chat";

export type ScoreTick = { at: number; score: number; signals: MomentSignals; messagesLastSecond: number };
export type FoundMoment = Moment & { channel: string; foundAt: number; signals: MomentSignals; chat: string[] };

const KEEP_CHAT_MS = 60_000;

/** Chat text without who wrote it: strips @mentions (those are usernames too) and trims the length. */
export function anonymiseChat(text: string) {
  return text.replace(/@[A-Za-z0-9_]{2,25}/g, "@…").replace(/\s+/g, " ").trim().slice(0, 200);
}

/** Pure core: feed chat lines and call tick(now) once per second. Easy to test without a network. */
export class MomentEngine {
  readonly meter = new ChatMeter();
  readonly detector: MomentDetector;
  private recent: { at: number; text: string }[] = [];
  private sinceTick = 0;
  messages = 0;

  constructor(readonly channel: string, detector?: MomentDetector, private extra: () => { audioPeak?: number; viewerClips?: number } = () => ({})) {
    this.detector = detector ?? new MomentDetector();
  }

  add(m: { at: number; user: string; text: string }) {
    this.meter.add({ at: m.at, user: m.user, text: m.text });
    this.recent.push({ at: m.at, text: m.text });
    if (this.recent.length > 4000 || this.recent[0].at < m.at - KEEP_CHAT_MS) this.recent = this.recent.filter(r => r.at >= m.at - KEEP_CHAT_MS);
    this.messages++; this.sinceTick++;
  }

  tick(now: number): { tick: ScoreTick; moment: FoundMoment | null } {
    const signals = this.meter.signals(now, this.extra());
    const score = momentScore(signals);
    const tick: ScoreTick = { at: now, score, signals, messagesLastSecond: this.sinceTick };
    this.sinceTick = 0;
    const m = this.detector.update(now, score);
    if (!m) return { tick, moment: null };
    // The chat around the peak: 10 s before to 5 s after, at most 25 lines, no usernames.
    const chat = this.recent.filter(r => r.at >= m.peakAt - 10_000 && r.at <= m.peakAt + 5_000).slice(-25).map(r => anonymiseChat(r.text)).filter(Boolean);
    return { tick, moment: { ...m, channel: this.channel, foundAt: now, signals, chat } };
  }
}

export type StreamWatcherOptions = {
  socketFactory?: SocketFactory;
  timers?: Timers;
  onTick?: (t: ScoreTick) => void;
  onMoment?: (m: FoundMoment) => void;
  onEvent?: (e: ReaderEvent) => void;
  extra?: () => { audioPeak?: number; viewerClips?: number };
  detector?: MomentDetector;
};

/** Live: a Twitch chat reader feeding a MomentEngine, with a score every second. */
export class TwitchStreamWatcher {
  readonly engine: MomentEngine;
  readonly reader: TwitchChatReader;
  private interval: ReturnType<typeof setInterval> | null = null;

  constructor(channel: string, private opts: StreamWatcherOptions = {}) {
    this.reader = new TwitchChatReader(channel, {
      onMessage: (m: TwitchChatMessage) => this.engine.add(m),
      onEvent: opts.onEvent,
    }, { socketFactory: opts.socketFactory, timers: opts.timers });
    this.engine = new MomentEngine(this.reader.channel, opts.detector, opts.extra);
  }

  start() {
    this.reader.start();
    if (this.interval) return;
    const now = this.opts.timers?.now ?? Date.now;
    this.interval = setInterval(() => {
      const { tick, moment } = this.engine.tick(now());
      this.opts.onTick?.(tick);
      if (moment) this.opts.onMoment?.(moment);
    }, 1000);
  }

  stop() {
    if (this.interval) clearInterval(this.interval);
    this.interval = null;
    this.reader.stop();
  }
}
