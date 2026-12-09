// YouTube-afdeling, productie: alles wat ffmpeg en ffprobe doen. Geen AI hier: stem en beelden komen binnen als
// bestanden, de render en de metingen (duur, luidheid, scènewissels) gebeuren lokaal en zijn herhaalbaar.
//
// Een video = per zin één beeld met een langzame zoom of pan, zo lang als de gesproken zin plus een korte adempauze.
// Daarover: grote ASS-ondertitels in woordgroepen, de hook bovenaan in de eerste seconden, "Part X/Y" bij verhalen
// en een zelf gegenereerde synth-pad als muziek (geen licentie nodig). Daarna luidheid normaliseren en meten.
import { spawn } from "node:child_process";
import { writeFile } from "node:fs/promises";
import path from "node:path";

export const FPS = 30;
export type Dims = { width: number; height: number };
export const VERTICAL: Dims = { width: 1080, height: 1920 };
export const LANDSCAPE: Dims = { width: 1920, height: 1080 };

export function run(cmd: string, args: string[], opts: { cwd?: string; timeoutMs?: number } = {}) {
  return new Promise<{ stdout: string; stderr: string }>((resolve, reject) => {
    const p = spawn(cmd, args, { cwd: opts.cwd, windowsHide: true });
    let stdout = "", stderr = "";
    p.stdout.on("data", d => { stdout += d; });
    p.stderr.on("data", d => { stderr += d; if (stderr.length > 4_000_000) stderr = stderr.slice(-2_000_000); });
    const timer = setTimeout(() => p.kill("SIGKILL"), opts.timeoutMs ?? 15 * 60_000);
    p.on("error", e => { clearTimeout(timer); reject(e); });
    p.on("close", code => {
      clearTimeout(timer);
      if (code === 0) resolve({ stdout, stderr });
      else reject(new Error(`${cmd} stopte met code ${code}: ${stderr.split("\n").filter(Boolean).slice(-6).join(" | ").slice(0, 900)}`));
    });
  });
}

const ff = (args: string[], cwd?: string) => run("ffmpeg", ["-hide_banner", "-y", ...args], { cwd });

export type Probe = { width: number; height: number; duration: number; videoCodec: string | null; audioCodec: string | null };
export async function probe(file: string): Promise<Probe> {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "stream=codec_type,codec_name,width,height:format=duration", "-of", "json", file]);
  const j = JSON.parse(stdout) as { streams?: { codec_type: string; codec_name: string; width?: number; height?: number }[]; format?: { duration?: string } };
  const v = j.streams?.find(s => s.codec_type === "video"), a = j.streams?.find(s => s.codec_type === "audio");
  return { width: v?.width ?? 0, height: v?.height ?? 0, duration: Number(j.format?.duration ?? 0), videoCodec: v?.codec_name ?? null, audioCodec: a?.codec_name ?? null };
}

export async function duration(file: string) {
  const { stdout } = await run("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "default=nw=1:nk=1", file]);
  const d = Number(stdout.trim());
  if (!Number.isFinite(d) || d <= 0) throw new Error("Geen geldige duur gemeten: " + path.basename(file));
  return d;
}

/** Seconds rounded up to a whole frame, so audio and picture of a segment always end on the same frame. */
export const onFrame = (s: number) => Math.ceil(s * FPS) / FPS;

/** Pads one spoken sentence with silence to exactly `seconds`, as 48 kHz mono PCM. */
export async function padVoice(input: string, seconds: number, out: string) {
  await ff(["-i", input, "-af", `apad=whole_dur=${seconds.toFixed(3)}`, "-t", seconds.toFixed(3), "-ar", "48000", "-ac", "1", "-c:a", "pcm_s16le", out]);
}

/** Slow motion on a still: zoom in, zoom out, pan sideways or pan vertically, cycling per segment. */
export function motionFilter(dims: Dims, seconds: number, index: number, gentle: boolean) {
  const frames = Math.max(1, Math.round(seconds * FPS));
  const W = dims.width, H = dims.height;
  const amount = gentle ? 0.06 : 0.12;
  const big = `scale=${Math.round(W * 1.5 / 2) * 2}:${Math.round(H * 1.5 / 2) * 2}`;
  const crop = `crop='min(iw,ih*${W}/${H})':'min(ih,iw*${H}/${W})'`;
  const p = `on/${frames}`;
  const center = `x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;
  const moves = [
    `z='1+${amount}*${p}':${center}`,
    `z='${1 + amount}-${amount}*${p}':${center}`,
    `z='${1 + amount}':x='(iw-iw/zoom)*${p}':y='ih/2-(ih/zoom/2)'`,
    `z='${1 + amount}':x='iw/2-(iw/zoom/2)':y='(ih-ih/zoom)*(1-${p})'`,
  ];
  return `${crop},${big},setsar=1,zoompan=${moves[index % moves.length]}:d=1:s=${W}x${H}:fps=${FPS},format=yuv420p`;
}

export async function stillSegment(image: string, seconds: number, out: string, dims: Dims, index: number, gentle: boolean) {
  await ff(["-loop", "1", "-framerate", String(FPS), "-t", seconds.toFixed(3), "-i", image, "-vf", motionFilter(dims, seconds, index, gentle),
    "-r", String(FPS), "-c:v", "libx264", "-preset", "veryfast", "-crf", "17", "-pix_fmt", "yuv420p", "-an", out]);
}

/** Joins files with identical codec settings without re-encoding (concat demuxer). Paths relative to cwd. */
export async function concat(files: string[], out: string, cwd: string) {
  await writeFile(path.join(cwd, out + ".txt"), files.map(f => `file '${f.replace(/'/g, "'\\''")}'`).join("\n"));
  await ff(["-f", "concat", "-safe", "0", "-i", out + ".txt", "-c", "copy", out], cwd);
}

/** Calm self-made music: a low drone for stories, a soft major chord for kids. No licence involved. */
export async function synthPad(kind: "story" | "kids", seconds: number, out: string) {
  const story = "0.10*sin(2*PI*55*t)*(0.6+0.4*sin(2*PI*0.07*t))+0.06*sin(2*PI*110*t)+0.045*sin(2*PI*130.81*t)*(0.5+0.5*sin(2*PI*0.11*t))+0.03*sin(2*PI*164.81*t)*(0.5+0.5*sin(2*PI*0.05*t))";
  const kids = "0.07*sin(2*PI*261.63*t)*(0.7+0.3*sin(2*PI*0.25*t))+0.05*sin(2*PI*329.63*t)*(0.6+0.4*sin(2*PI*0.2*t+1))+0.05*sin(2*PI*392*t)*(0.6+0.4*sin(2*PI*0.15*t+2))+0.04*sin(2*PI*130.81*t)";
  const fadeOut = Math.max(0, seconds - 2.5).toFixed(2);
  await ff(["-f", "lavfi", "-i", `aevalsrc='${kind === "story" ? story : kids}':s=48000:c=mono:d=${seconds.toFixed(3)}`,
    "-af", `lowpass=f=${kind === "story" ? 900 : 1800},afade=t=in:d=2,afade=t=out:st=${fadeOut}:d=2.5`, "-c:a", "pcm_s16le", out]);
}

// ---------- ondertitels (ASS) ----------

const assTime = (s: number) => {
  const cs = Math.max(0, Math.round(s * 100));
  const h = Math.floor(cs / 360000), m = Math.floor(cs / 6000) % 60, sec = Math.floor(cs / 100) % 60, c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
};
export const assText = (s: string) => s.replace(/[{}]/g, "").replace(/\\/g, "/").replace(/\s+/g, " ").trim();

/** Word groups of at most 3 words / about 18 characters, the size people read in one glance. */
export function wordGroups(text: string) {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const groups: string[] = []; let cur: string[] = [];
  for (const w of words) {
    if (cur.length && (cur.length >= 3 || (cur.join(" ") + " " + w).length > 18)) { groups.push(cur.join(" ")); cur = []; }
    cur.push(w);
  }
  if (cur.length) groups.push(cur.join(" "));
  return groups;
}

export type Timed = { text: string; start: number; speech: number };

/** Caption cues: each sentence's spoken time split over its word groups by length. */
export function captionCues(sentences: Timed[]) {
  const cues: { start: number; end: number; text: string }[] = [];
  for (const s of sentences) {
    const groups = wordGroups(s.text);
    const total = groups.reduce((n, g) => n + g.length + 1, 0);
    let t = s.start;
    for (const g of groups) {
      const d = s.speech * (g.length + 1) / total;
      cues.push({ start: t, end: t + d, text: g });
      t += d;
    }
  }
  return cues;
}

export function buildAss(input: { dims: Dims; sentences: Timed[]; hook: string; hookSeconds: number; partLabel?: string; total: number; kids: boolean }) {
  const { width: W, height: H } = input.dims;
  const vertical = H > W;
  const cap = vertical ? 92 : 78, hook = vertical ? 96 : 84, tag = vertical ? 58 : 48;
  const capMargin = vertical ? Math.round(H * 0.27) : 70;
  const primary = input.kids ? "&H00FFFFFF" : "&H00FFFFFF";
  const hookColour = input.kids ? "&H0000E1FF" : "&H0000D7FF";
  const lines = [
    "[Script Info]", "ScriptType: v4.00+", `PlayResX: ${W}`, `PlayResY: ${H}`, "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Caption,Arial,${cap},${primary},&H000000FF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,7,2,2,80,80,${capMargin},1`,
    `Style: Hook,Arial,${hook},${hookColour},&H000000FF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,8,3,8,70,70,${vertical ? 250 : 80},1`,
    `Style: Part,Arial,${tag},&H00FFFFFF,&H000000FF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,3,10,0,9,60,60,${vertical ? 140 : 50},1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];
  lines.push(`Dialogue: 2,${assTime(0)},${assTime(input.hookSeconds)},Hook,,0,0,0,,{\\fad(0,250)}${assText(input.hook).toUpperCase()}`);
  if (input.partLabel) lines.push(`Dialogue: 1,${assTime(0)},${assTime(input.total)},Part,,0,0,0,,${assText(input.partLabel)}`);
  for (const c of captionCues(input.sentences))
    lines.push(`Dialogue: 0,${assTime(c.start)},${assTime(c.end)},Caption,,0,0,0,,${assText(input.kids ? c.text : c.text.toUpperCase())}`);
  return lines.join("\n") + "\n";
}

export function thumbnailAss(dims: Dims, title: string, label?: string) {
  const { width: W, height: H } = dims; const vertical = H > W;
  const size = vertical ? 118 : 96;
  return [
    "[Script Info]", "ScriptType: v4.00+", `PlayResX: ${W}`, `PlayResY: ${H}`, "WrapStyle: 0", "ScaledBorderAndShadow: yes", "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: T,Arial,${size},&H00FFFFFF,&H000000FF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,10,4,2,70,70,${vertical ? 380 : 90},1`,
    `Style: L,Arial,${Math.round(size * 0.55)},&H0000D7FF,&H000000FF,&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,7,2,8,60,60,${vertical ? 220 : 60},1`,
    "", "[Events]", "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
    `Dialogue: 0,0:00:00.00,0:01:00.00,T,,0,0,0,,${assText(title).toUpperCase()}`,
    ...(label ? [`Dialogue: 0,0:00:00.00,0:01:00.00,L,,0,0,0,,${assText(label).toUpperCase()}`] : []),
  ].join("\n") + "\n";
}

/** JPG thumbnail from a source image with the title burned in. image and assFile relative to cwd. */
export async function thumbnail(image: string, assFile: string, dims: Dims, out: string, cwd: string) {
  const { width: W, height: H } = dims;
  await ff(["-i", image, "-vf", `crop='min(iw,ih*${W}/${H})':'min(ih,iw*${H}/${W})',scale=${W}:${H},setsar=1,ass=${assFile}`, "-frames:v", "1", "-q:v", "3", out], cwd);
}

/** Final mix: picture + burned subtitles, voice + quiet music, loudness normalised. Inputs relative to cwd. */
export async function finalRender(input: { cwd: string; video: string; voice: string; music: string; ass: string; out: string; targetLufs: number; musicVolume: number }) {
  await ff(["-i", input.video, "-i", input.voice, "-i", input.music,
    "-filter_complex", `[0:v]ass=${input.ass},format=yuv420p[v];[2:a]volume=${input.musicVolume}[m];[1:a][m]amix=inputs=2:duration=first:normalize=0,loudnorm=I=${input.targetLufs}:TP=-2:LRA=11,aresample=48000[a]`,
    "-map", "[v]", "-map", "[a]", "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-r", String(FPS),
    "-c:a", "aac", "-b:a", "192k", "-ar", "48000", "-movflags", "+faststart", "-shortest", input.out], input.cwd);
}

// ---------- metingen ----------

export type Loudness = { integratedLufs: number; maxMomentaryLufs: number; truePeakDbfs: number | null };
/** EBU R128 on the rendered file: integrated loudness, loudest 400 ms and true peak. */
export async function measureLoudness(file: string): Promise<Loudness> {
  const { stderr } = await ff(["-nostats", "-i", file, "-filter_complex", "ebur128=peak=true", "-f", "null", "-"]);
  const summary = stderr.slice(stderr.lastIndexOf("Summary:"));
  const integrated = Number(summary.match(/I:\s+(-?[\d.]+) LUFS/)?.[1]);
  if (!Number.isFinite(integrated)) throw new Error("Luidheid niet gemeten.");
  const peak = summary.match(/Peak:\s+(-?[\d.]+|-inf) dBFS/)?.[1];
  let maxM = -Infinity;
  for (const m of stderr.matchAll(/ M:\s*(-?[\d.]+)/g)) maxM = Math.max(maxM, Number(m[1]));
  return { integratedLufs: integrated, maxMomentaryLufs: Number.isFinite(maxM) ? maxM : integrated, truePeakDbfs: peak && peak !== "-inf" ? Number(peak) : null };
}

/** Scene changes (score above 0.3) on the render, as an estimate of flashes per second for the kids gate. */
export async function measureCuts(file: string) {
  const { stderr } = await ff(["-nostats", "-i", file, "-vf", "select='gt(scene,0.3)',showinfo", "-an", "-f", "null", "-"]);
  const cuts = (stderr.match(/pts_time:/g) || []).length;
  const d = await duration(file);
  return { cuts, flashesPerSecond: Number((cuts / d).toFixed(3)), durationSeconds: d };
}

/** Brightest luma (0..255) in a crop of one frame; used to prove that captions are burned in. */
export async function frameYMax(file: string, t: number, crop: { x: number; y: number; w: number; h: number }) {
  const { stderr } = await ff(["-ss", t.toFixed(2), "-i", file, "-frames:v", "1", "-vf", `crop=${crop.w}:${crop.h}:${crop.x}:${crop.y},signalstats,metadata=print:key=lavfi.signalstats.YMAX`, "-f", "null", "-"]);
  return Number(stderr.match(/YMAX=(\d+)/)?.[1] ?? NaN);
}

export async function extractFrame(file: string, t: number, out: string) {
  await ff(["-ss", t.toFixed(2), "-i", file, "-frames:v", "1", out]);
}
