// YouTube-afdeling, pijplijn A: rolbuffer. Een HLS-stream in, met ffmpeg in segmenten van ±6 s naar schijf, en
// alleen de laatste 180 s bewaren. Bij een moment worden de segmenten rond het moment samengevoegd tot één
// bronfragment voor de montage.
//
// Harde grenzen:
//  * Opnemen alleen voor een streamer met een actieve, goedgekeurde campagne (campaignBlockers leeg).
//  * De HLS-URL komt van een inplugbare resolver. Zonder officiële bron: status "Koppeling nodig", niets verzinnen.
//    Twitch en Kick geven geen officiële afspeel-URL via hun publieke API's; een campagne of streamer moet die bron
//    leveren (bv. een eigen restream of een VOD-link die de campagne toelaat).
import { spawn, type ChildProcess } from "node:child_process";
import { mkdir, readFile, rm, writeFile, stat } from "node:fs/promises";
import path from "node:path";
import { campaignBlockers, type ClipCampaign } from "../clip-campaigns";
import type { Moment } from "../moment-score";

export const SEGMENT_SECONDS = 6;
export const KEEP_MS = 180_000;

export type HlsResolution = { ok: true; url: string; source: string } | { ok: false; reason: string };
export type HlsResolver = (streamer: string, campaign: ClipCampaign) => Promise<HlsResolution>;

const noSourceReason = (streamer: string) =>
  `Geen officiële videobron voor ${streamer}: Twitch en Kick leveren geen afspeel-URL via hun officiële API. De campagne of de streamer moet een bron aanleveren.`;

/** Default: there is no official HLS source, so we say so instead of scraping a player. */
export const noOfficialSource: HlsResolver = async streamer => ({ ok: false, reason: noSourceReason(streamer) });

/** A resolver for sources the campaign or streamer delivered themselves (only https). */
export function staticResolver(sources: Record<string, string>, label = "aangeleverd door de campagne"): HlsResolver {
  return async streamer => {
    const url = sources[streamer.toLowerCase()];
    if (!url) return { ok: false, reason: noSourceReason(streamer) };
    if (!/^https:\/\//.test(url)) return { ok: false, reason: "Bron is geen https-URL." };
    return { ok: true, url, source: label };
  };
}

export type Segment = { file: string; startMs: number; endMs: number };
export type SourceFragment = { file: string; startSec: number; endSec: number; segments: number };

export type RecorderState =
  | { state: "geen_campagne"; label: "Geen campagne"; reasons: string[] }
  | { state: "koppeling_nodig"; label: "Koppeling nodig"; reasons: string[] }
  | { state: "opname"; label: "Neemt op"; source: string }
  | { state: "gestopt"; label: "Gestopt"; reasons: string[] }
  | { state: "fout"; label: "Fout"; reasons: string[] };

/** Keeps track of the segments on disk with wall-clock times, deletes old ones and cuts fragments. */
export class SegmentBuffer {
  segments: Segment[] = [];
  constructor(readonly dir: string, readonly keepMs = KEEP_MS) {}

  add(seg: Segment) {
    if (this.segments.some(s => s.file === seg.file)) return;
    this.segments.push(seg);
    this.segments.sort((a, b) => a.startMs - b.startMs);
  }

  /** Deletes every segment that ended more than keepMs before `now`, from the list and from disk. */
  async prune(now: number) {
    const old = this.segments.filter(s => s.endMs < now - this.keepMs);
    this.segments = this.segments.filter(s => s.endMs >= now - this.keepMs);
    await Promise.all(old.map(s => rm(path.join(this.dir, s.file), { force: true })));
    return old.length;
  }

  /**
   * True when cutting now makes sense: the end of the window (peak + reaction) is recorded and part of the window is
   * still in the buffer. A missing start (recording began recently) only shortens the build-up.
   */
  covers(fromMs: number, toMs: number) {
    if (!this.segments.length) return false;
    const first = this.segments[0], last = this.segments[this.segments.length - 1];
    return last.endMs >= toMs && first.startMs < toMs && last.endMs > fromMs;
  }

  /**
   * Joins the segments that overlap [fromMs, toMs] into one .ts file (stream copy, no quality loss).
   * Returns where the window starts and ends inside that file; the montage trims precisely when it re-encodes.
   */
  async extract(fromMs: number, toMs: number, outFile: string, ffmpeg = "ffmpeg"): Promise<SourceFragment | null> {
    const parts = this.segments.filter(s => s.endMs > fromMs && s.startMs < toMs);
    if (!parts.length) return null;
    const list = outFile + ".txt";
    await writeFile(list, parts.map(p => `file '${path.join(this.dir, p.file).replace(/\\/g, "/").replace(/'/g, "'\\''")}'`).join("\n"));
    await runFfmpeg(ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", list, "-c", "copy", outFile]);
    await rm(list, { force: true });
    const base = parts[0].startMs;
    const total = (parts[parts.length - 1].endMs - base) / 1000;
    return { file: outFile, startSec: Math.max(0, (fromMs - base) / 1000), endSec: Math.min(total, (toMs - base) / 1000), segments: parts.length };
  }
}

export function runFfmpeg(bin: string, args: string[], opts: { cwd?: string } = {}) {
  return new Promise<void>((resolve, reject) => {
    const p = spawn(bin, args, { cwd: opts.cwd, stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    let err = "";
    p.stderr.on("data", d => { err = (err + d).slice(-4000); });
    p.on("error", reject);
    p.on("close", code => code === 0 ? resolve() : reject(new Error(`${path.basename(bin)} stopte met code ${code}: ${err.trim().split("\n").slice(-3).join(" | ")}`)));
  });
}

/** ffmpeg's segment list (CSV): "file,start,end" per finished segment, in stream seconds. */
export function parseSegmentList(csv: string) {
  return csv.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => {
    const [file, start, end] = l.split(",");
    return { file, start: Number(start), end: Number(end) };
  }).filter(s => s.file && Number.isFinite(s.start) && Number.isFinite(s.end) && s.end > s.start);
}

export type RollingRecorderOptions = {
  dir: string;
  resolver?: HlsResolver;
  ffmpeg?: string;
  now?: () => number;
  /** How often the segment list is read and old segments are deleted. */
  pollMs?: number;
};

/** Records one campaign streamer into a SegmentBuffer. Refuses without an active campaign or an official source. */
export class RollingRecorder {
  readonly buffer: SegmentBuffer;
  status: RecorderState = { state: "gestopt", label: "Gestopt", reasons: [] };
  private proc: ChildProcess | null = null;
  /** Resolves with ffmpeg's exit code when the recording process ends (live: on stop(); VOD: at the end). */
  exited: Promise<number | null> = Promise.resolve(null);
  private timer: ReturnType<typeof setInterval> | null = null;
  private seen = new Set<string>();
  private readonly now: () => number;

  constructor(readonly streamer: string, readonly campaign: ClipCampaign | null, private opts: RollingRecorderOptions) {
    this.buffer = new SegmentBuffer(opts.dir);
    this.now = opts.now ?? Date.now;
  }

  async start(): Promise<RecorderState> {
    if (!this.campaign) return (this.status = { state: "geen_campagne", label: "Geen campagne", reasons: ["Geen clipcampagne voor deze streamer: niet opnemen."] });
    const blockers = campaignBlockers(this.campaign);
    if (blockers.length) return (this.status = { state: "geen_campagne", label: "Geen campagne", reasons: blockers });
    if (this.campaign.streamer.toLowerCase() !== this.streamer.toLowerCase()) return (this.status = { state: "geen_campagne", label: "Geen campagne", reasons: ["De campagne hoort bij een andere streamer."] });
    const res = await (this.opts.resolver ?? noOfficialSource)(this.streamer, this.campaign);
    if (!res.ok) return (this.status = { state: "koppeling_nodig", label: "Koppeling nodig", reasons: [res.reason] });

    await mkdir(this.opts.dir, { recursive: true });
    const list = path.join(this.opts.dir, "segments.csv");
    await writeFile(list, "");
    // -c copy: no re-encode, a few % CPU per stream. segment_list gives each finished segment with its length.
    // Reconnect options belong to the http protocol; for other inputs ffmpeg would refuse them.
    const reconnect = /^https?:/.test(res.url) ? ["-reconnect", "1", "-reconnect_streamed", "1", "-reconnect_delay_max", "10"] : [];
    this.proc = spawn(this.opts.ffmpeg ?? "ffmpeg", [
      "-hide_banner", "-loglevel", "error", ...reconnect,
      "-i", res.url, "-map", "0:v:0?", "-map", "0:a:0?", "-c", "copy",
      "-f", "segment", "-segment_time", String(SEGMENT_SECONDS), "-segment_format", "mpegts",
      "-segment_list", "segments.csv", "-segment_list_type", "csv", "-segment_list_size", "40", "-segment_wrap", "100", "seg-%03d.ts",
    ], { cwd: this.opts.dir, stdio: ["ignore", "ignore", "pipe"], windowsHide: true });
    let err = "";
    this.proc.stderr?.on("data", d => { err = (err + d).slice(-2000); });
    const proc = this.proc;
    this.exited = new Promise(resolve => proc.on("close", code => resolve(code)));
    proc.on("close", code => {
      if (this.status.state !== "opname") return;
      this.status = code === 0 ? { state: "gestopt", label: "Gestopt", reasons: ["bron is afgelopen"] }
        : { state: "fout", label: "Fout", reasons: [err.trim().split("\n").pop() || `ffmpeg stopte (code ${code})`] };
    });
    proc.on("close", () => this.stopTimer());
    this.timer = setInterval(() => { void this.poll(); }, this.opts.pollMs ?? 1000);
    return (this.status = { state: "opname", label: "Neemt op", source: res.source });
  }

  /** Reads newly finished segments. Wall time: the moment we see a segment finished is its end (live stream). */
  async poll() {
    const csv = await readFile(path.join(this.opts.dir, "segments.csv"), "utf8").catch(() => "");
    const now = this.now();
    for (const s of parseSegmentList(csv)) {
      // With segment_wrap the same file name comes back; the start time makes the key unique.
      const key = `${s.file}@${s.start}`;
      if (this.seen.has(key)) continue;
      this.seen.add(key);
      // A wrapped file name replaces the old entry for that name.
      this.buffer.segments = this.buffer.segments.filter(x => x.file !== s.file);
      this.buffer.add({ file: s.file, startMs: now - (s.end - s.start) * 1000, endMs: now });
    }
    if (this.seen.size > 1000) this.seen = new Set([...this.seen].slice(-200));
    await this.buffer.prune(now);
  }

  /** Cuts the moment once the buffer covers it; null while the reaction is still being recorded. */
  async fragmentFor(moment: Moment, outFile: string): Promise<SourceFragment | null> {
    if (!this.buffer.covers(moment.clipStart, moment.clipEnd)) return null;
    const f = await this.buffer.extract(moment.clipStart, moment.clipEnd, outFile, this.opts.ffmpeg);
    if (f) await stat(f.file);
    return f;
  }

  private stopTimer() { if (this.timer) clearInterval(this.timer); this.timer = null; }

  stop() {
    this.stopTimer();
    if (this.proc && this.proc.exitCode === null) this.proc.kill();
    this.proc = null;
    if (this.status.state === "opname") this.status = { state: "gestopt", label: "Gestopt", reasons: [] };
  }
}
