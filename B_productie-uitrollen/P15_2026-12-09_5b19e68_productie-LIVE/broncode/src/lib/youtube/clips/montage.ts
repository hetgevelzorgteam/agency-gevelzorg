// YouTube-afdeling, pijplijn A: montage met ffmpeg. Bronfragment (meestal 16:9) -> 1080x1920:
// het beeld gecentreerd boven een vervaagde, iets donkerdere kopie van zichzelf, met ASS-ondertitels erop.
// Geluid genormaliseerd naar -14 LUFS (de norm van YouTube en TikTok), H.264 + AAC, faststart voor streaming.
import { spawn } from "node:child_process";
import { runFfmpeg } from "./rolling-buffer";
import { CANVAS } from "./captions";

export type ProbeResult = { width: number; height: number; durationSec: number; hasAudio: boolean; videoCodec: string | null };

export function ffprobe(file: string, bin = "ffprobe"): Promise<ProbeResult> {
  return new Promise((resolve, reject) => {
    const p = spawn(bin, ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height:format=duration", "-of", "json", file], { windowsHide: true });
    let out = "", err = "";
    p.stdout.on("data", d => { out += d; });
    p.stderr.on("data", d => { err += d; });
    p.on("error", reject);
    p.on("close", code => {
      if (code !== 0) return reject(new Error(`ffprobe stopte met code ${code}: ${err.trim().slice(-300)}`));
      const j = JSON.parse(out) as { streams?: { codec_type: string; codec_name?: string; width?: number; height?: number }[]; format?: { duration?: string } };
      const v = j.streams?.find(s => s.codec_type === "video");
      resolve({ width: v?.width ?? 0, height: v?.height ?? 0, durationSec: Number(j.format?.duration ?? 0), hasAudio: Boolean(j.streams?.some(s => s.codec_type === "audio")), videoCodec: v?.codec_name ?? null });
    });
  });
}

/**
 * Which part of the fragment becomes the clip. The window is 45 s before to 15 s after the peak; when the campaign
 * allows less, we keep the END (peak and reaction) and drop build-up from the start.
 */
export function chooseCut(window: { startSec: number; endSec: number }, campaign: { minSeconds: number; maxSeconds: number }):
  { ok: true; startSec: number; durationSec: number } | { ok: false; reason: string } {
  // A quarter second inside the limits: encoders add a few hundredths (AAC priming), and a 60.05 s file would fail a
  // 60 s campaign rule.
  const margin = 0.25;
  const available = window.endSec - window.startSec;
  if (!(available > 0)) return { ok: false, reason: "Leeg bronfragment." };
  if (available < campaign.minSeconds + margin) return { ok: false, reason: `Bronfragment (${available.toFixed(1)} s) is korter dan de campagne vraagt (${campaign.minSeconds} s).` };
  const durationSec = Math.min(available, campaign.maxSeconds - margin);
  return { ok: true, startSec: window.endSec - durationSec, durationSec };
}

export function verticalFilter(assFile: string | null) {
  // The background is blurred at quarter size and scaled up: looks the same and is ~10x cheaper than a big blur.
  const { width: W, height: H } = CANVAS;
  const bg = `[a]scale=${W / 4}:${H / 4}:force_original_aspect_ratio=increase,crop=${W / 4}:${H / 4},boxblur=12:2,scale=${W}:${H},eq=brightness=-0.08[bg]`;
  const fg = `[b]scale=${W}:${H}:force_original_aspect_ratio=decrease,setsar=1[fg]`;
  const subs = assFile ? `,ass=${assFile}` : "";
  return `[0:v]split=2[a][b];${bg};${fg};[bg][fg]overlay=(W-w)/2:(H-h)/2${subs},setsar=1,fps=30,format=yuv420p[v]`;
}

export type RenderInput = {
  source: string;
  startSec: number;
  durationSec: number;
  /** ASS file name relative to workDir: libass on Windows chokes on "C:" in filter arguments, so ffmpeg runs in workDir. */
  assFile: string | null;
  workDir: string;
  out: string;
  ffmpeg?: string;
  ffprobeBin?: string;
};

export async function renderVertical(input: RenderInput): Promise<ProbeResult> {
  const src = await ffprobe(input.source, input.ffprobeBin);
  if (!src.width || !src.height) throw new Error("Bronfragment heeft geen beeld.");
  const args = ["-y", "-hide_banner", "-loglevel", "error", "-ss", input.startSec.toFixed(3), "-i", input.source];
  if (!src.hasAudio) args.push("-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo");
  args.push(
    "-filter_complex", verticalFilter(input.assFile) + (src.hasAudio ? ";[0:a]loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000[au]" : ""),
    "-map", "[v]", "-map", src.hasAudio ? "[au]" : "1:a",
    "-t", input.durationSec.toFixed(3),
    "-c:v", "libx264", "-preset", "veryfast", "-crf", "21", "-profile:v", "high", "-pix_fmt", "yuv420p",
    "-c:a", "aac", "-b:a", "160k", "-ac", "2",
    "-movflags", "+faststart", input.out,
  );
  await runFfmpeg(input.ffmpeg ?? "ffmpeg", args, { cwd: input.workDir });
  return ffprobe(input.out, input.ffprobeBin);
}

/** Mono 16 kHz MP3 of exactly the clip window: small upload, all that speech recognition needs. */
export async function extractAudio(source: string, startSec: number, durationSec: number, out: string, ffmpeg = "ffmpeg") {
  await runFfmpeg(ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", "-ss", startSec.toFixed(3), "-i", source, "-t", durationSec.toFixed(3), "-vn", "-ac", "1", "-ar", "16000", "-c:a", "libmp3lame", "-b:a", "48k", out]);
}

export async function thumbnail(video: string, atSec: number, out: string, ffmpeg = "ffmpeg") {
  await runFfmpeg(ffmpeg, ["-y", "-hide_banner", "-loglevel", "error", "-ss", atSec.toFixed(2), "-i", video, "-frames:v", "1", "-q:v", "3", out]);
}
