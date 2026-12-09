// YouTube-afdeling, Stream Watcher (eigenaar 8 dec 2026): een grappig of spectaculair moment herkennen aan de chat,
// het geluid en de clips die kijkers zelf maken, en dan 45 s voor tot 15 s na de piek uit de rolbuffer knippen.
//
// Geen AI nodig om te meten: tellen en vergelijken gebeurt in code, dus het kost niets per seconde. AI komt pas
// daarna, één keer per gevonden moment (transcript beoordelen, hook en titel).
//
// Waarom een z-score: 50 berichten per seconde is gewoon bij een grote streamer en een explosie bij een kleine.
// We meten daarom hoe ver de chat nu boven het eigen normale niveau van díe stream ligt.

export type ChatLine = { at: number; user: string; text: string };

export type MomentSignals = {
  /** How many standard deviations the last 5 s chat rate lies above this stream's normal (last 5 min). */
  chatZ: number;
  /** 0..1: share of unique chatters in the last 10 s that laugh or hype (KEKW, LUL, 😂, HAHA ...). */
  hypeShare: number;
  /** Unique chatters asking to clip in the last 15 s. */
  clipRequests: number;
  /** 0..1 from the audio analyser: laughing, shouting, sudden loudness. 0 when not measured. */
  audioPeak: number;
  /** False when there is no audio analyser (chat-only watching): the other signals are then scaled to 0..100. */
  audioMeasured?: boolean;
  /** Clips viewers made on the platform itself in the last 60 s. */
  viewerClips: number;
};

// Reaction words measured in real xQc and Jynxzi chat (8 Dec 2026): HUH, wtf, OOOO and PagBounce dominate, not only laughs.
const HYPE = /(kekw|\blul\b|omegalul|lmao+|lmfao|icant|😂|🤣|💀|😭|\bha(ha)+\b|\bxd+\b|pog(gers|champ|bounce|u)?|pagbounce|pagman|\bhuh+\b|\bwtf+\b|\bo{4,}\b|\bayo+\b|no ?way|noway|\bholy\b|\bclutch\b|\bw+\b|\bl+\b|monkas|aware|stare|\?{3,}|!{3,})/i;
const CLIP_ASK = /\bclip\s*(it|that|dat|this|dit|ff|pls|please)?\b/i;

const BASELINE_MS = 300_000;
const SKIP_RECENT_MS = 10_000;
const MIN_BASELINE_SECONDS = 60;

/** Keeps a rolling window of chat lines. One message per chatter per second counts, so one spammer cannot fake a moment. */
export class ChatMeter {
  private lines: ChatLine[] = [];

  add(line: ChatLine) {
    this.lines.push(line);
    const cutoff = line.at - BASELINE_MS - 1000;
    if (this.lines.length > 5000 || (this.lines[0] && this.lines[0].at < cutoff)) this.lines = this.lines.filter(l => l.at >= cutoff);
  }

  signals(now: number, extra: { audioPeak?: number; viewerClips?: number } = {}): MomentSignals {
    const perSecond = new Map<number, Set<string>>();
    for (const l of this.lines) {
      const s = Math.floor(l.at / 1000);
      if (!perSecond.has(s)) perSecond.set(s, new Set());
      perSecond.get(s)!.add(l.user);
    }
    const nowS = Math.floor(now / 1000);
    const count = (s: number) => perSecond.get(s)?.size ?? 0;

    // Baseline only over seconds we actually watched: before the watcher started is not "a quiet chat".
    const firstSecond = this.lines.length ? Math.floor(this.lines[0].at / 1000) : nowS;
    const base: number[] = [];
    for (let s = Math.max(nowS - BASELINE_MS / 1000, firstSecond); s < nowS - SKIP_RECENT_MS / 1000; s++) base.push(count(s));
    const enoughHistory = nowS - firstSecond >= MIN_BASELINE_SECONDS;
    const mean = base.reduce((a, b) => a + b, 0) / Math.max(1, base.length);
    const std = Math.sqrt(base.reduce((a, b) => a + (b - mean) ** 2, 0) / Math.max(1, base.length));
    let recent = 0; for (let s = nowS - 4; s <= nowS; s++) recent += count(s);
    const chatZ = enoughHistory ? (recent / 5 - mean) / Math.max(std, 1) : 0;

    const uniqueSince = (ms: number, test: RegExp) => {
      const all = new Set<string>(), hit = new Set<string>();
      for (const l of this.lines) if (l.at > now - ms && l.at <= now) { all.add(l.user); if (test.test(l.text)) hit.add(l.user); }
      return { all: all.size, hit: hit.size };
    };
    const hype = uniqueSince(10_000, HYPE);
    return {
      chatZ,
      hypeShare: hype.all ? hype.hit / hype.all : 0,
      clipRequests: uniqueSince(15_000, CLIP_ASK).hit,
      audioPeak: Math.min(1, Math.max(0, extra.audioPeak ?? 0)),
      audioMeasured: extra.audioPeak !== undefined,
      viewerClips: extra.viewerClips ?? 0,
    };
  }
}

/**
 * Momentscore 0..100. At MOMENT_THRESHOLD (60) or more, held for 5 seconds, the Stream Watcher cuts a clip.
 * Must stay between 0 and 100, rise when any signal rises, and stay well under 70 in a normal busy chat.
 */
export function momentScore(s: MomentSignals): number {
  // Filled in by Claude on 8 Dec 2026 while the owner was away (he asked to work on alone).
  // Chat 40, hype 25, audio 20, clip asks 8, viewer clips 7. Each signal is clamped, so one extreme signal alone
  // never reaches 70: a real moment needs the chat to explode AND people to laugh or ask for a clip.
  // Without an audio analyser (audioPeak 0) the maximum is 80, so chat-only streams can still fire.
  const clamp = (x: number) => Math.min(1, Math.max(0, Number.isFinite(x) ? x : 0));
  const chat = clamp((s.chatZ - 1) / 5) * 40;            // z 1 = normal busy, z 6 = explosion
  const hype = clamp((s.hypeShare - 0.2) / 0.5) * 25;    // 20% laughing is normal, 70% is a moment
  const audio = clamp(s.audioPeak) * 20;
  const asks = clamp(s.clipRequests / 6) * 8;
  const clips = clamp(s.viewerClips / 3) * 7;
  // A missing analyser is not a quiet stream: without audio the other 80 points are scaled to 100.
  if (s.audioMeasured === false) return Math.min(100, Math.round((chat + hype + asks + clips) * 1.25));
  return Math.round(chat + hype + audio + asks + clips);
}

/** 60, not 70: 30 min live on xQc, StableRonaldo and Jynxzi (8 Dec 2026) gave one real wave at 69 and a quiet 99.9th percentile of 32 to 66. Anonymous chat gives only two signals (chat, laughter). Recheck after 24 h of ticks. */
export const MOMENT_THRESHOLD = 60;

export type Moment = { peakAt: number; score: number; clipStart: number; clipEnd: number };

/** 45 s before the peak (the build-up is the joke) and 15 s after (the reaction). */
export const CLIP_BEFORE_MS = 45_000;
export const CLIP_AFTER_MS = 15_000;

/** Fires once per moment: score held at or above the threshold for `sustainMs`, then a cooldown per stream. */
export class MomentDetector {
  private runStart: number | null = null;
  private peak = { at: 0, score: 0 };
  private lastFire = -Infinity;

  constructor(private threshold = MOMENT_THRESHOLD, private sustainMs = 5_000, private cooldownMs = 90_000) {}

  update(now: number, score: number): Moment | null {
    if (now - this.lastFire < this.cooldownMs) return null;
    if (score < this.threshold) { this.runStart = null; this.peak = { at: 0, score: 0 }; return null; }
    if (this.runStart === null) this.runStart = now;
    if (score >= this.peak.score) this.peak = { at: now, score };
    if (now - this.runStart < this.sustainMs) return null;
    this.lastFire = now; this.runStart = null;
    const m = { peakAt: this.peak.at, score: this.peak.score, clipStart: this.peak.at - CLIP_BEFORE_MS, clipEnd: this.peak.at + CLIP_AFTER_MS };
    this.peak = { at: 0, score: 0 };
    return m;
  }
}
