// YouTube-afdeling, pijplijn A: ondertitels als ASS-bestand voor ffmpeg/libass, op een 1080x1920-canvas.
//  * Hook: groot bovenaan in de eerste 1,5 s.
//  * Woord-voor-woord: groepjes van hoogstens 3 woorden, het woord dat nu gezegd wordt in geel en iets groter.
//  * Verplichte vermelding van de campagne: de hele clip zichtbaar, klein onderaan.
import type { Word } from "./transcribe";

export const CANVAS = { width: 1080, height: 1920 } as const;
export const HOOK_SECONDS = 1.5;

/** ASS time: H:MM:SS.cc */
export function assTime(sec: number) {
  const cs = Math.max(0, Math.round(sec * 100));
  const h = Math.floor(cs / 360000), m = Math.floor((cs % 360000) / 6000), s = Math.floor((cs % 6000) / 100), c = cs % 100;
  return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(c).padStart(2, "0")}`;
}

/** Text as literal ASS: no override blocks, no line-break codes from the transcript. */
export function assEscape(text: string) {
  return text.replace(/\\/g, "⧵").replace(/[{}]/g, m => (m === "{" ? "(" : ")")).replace(/\r?\n/g, " ").trim();
}

/** Splits words into short groups: at most `max` words, a new group after a pause or a sentence end. */
export function groupWords(words: Word[], max = 3, pauseSec = 0.6): Word[][] {
  const groups: Word[][] = [];
  let cur: Word[] = [];
  for (const w of words) {
    const prev = cur[cur.length - 1];
    if (cur.length && (cur.length >= max || w.start - prev.end > pauseSec || /[.!?]$/.test(prev.word))) { groups.push(cur); cur = []; }
    cur.push(w);
  }
  if (cur.length) groups.push(cur);
  return groups;
}

const HEADER = (styles: string[]) => `[Script Info]
ScriptType: v4.00+
PlayResX: ${CANVAS.width}
PlayResY: ${CANVAS.height}
WrapStyle: 0
ScaledBorderAndShadow: yes

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
${styles.join("\n")}

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

// Colours are &HAABBGGRR. Alignment 8 = top centre, 2 = bottom centre.
const STYLES = [
  "Style: Hook,Arial,92,&H00FFFFFF,&H00FFFFFF,&H00000000,&H96000000,-1,0,0,0,100,100,0,0,3,18,0,8,70,70,230,1",
  "Style: Word,Arial,96,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,7,3,2,60,60,470,1",
  "Style: Mention,Arial,46,&H00FFFFFF,&H00FFFFFF,&H00000000,&H80000000,-1,0,0,0,100,100,0,0,1,4,1,2,60,60,150,1",
];

export type CaptionInput = { durationSec: number; hook: string; mention: string; words: Word[] };

export function buildAss(input: CaptionInput) {
  const lines: string[] = [];
  const ev = (layer: number, start: number, end: number, style: string, text: string) => {
    const s = Math.max(0, Math.min(start, input.durationSec)), e = Math.max(s + 0.01, Math.min(end, input.durationSec));
    lines.push(`Dialogue: ${layer},${assTime(s)},${assTime(e)},${style},,0,0,0,,${text}`);
  };
  if (input.hook.trim()) ev(2, 0, HOOK_SECONDS, "Hook", `{\\fad(0,150)}${assEscape(input.hook).toUpperCase()}`);
  if (input.mention.trim()) ev(1, 0, input.durationSec, "Mention", assEscape(input.mention));

  const groups = groupWords(input.words);
  for (let gi = 0; gi < groups.length; gi++) {
    const group = groups[gi];
    const nextGroupStart = groups[gi + 1]?.[0].start ?? Infinity;
    for (let i = 0; i < group.length; i++) {
      const w = group[i];
      // The word stays lit until the next word starts (no flicker in between), the last word until it ends + 0,3 s,
      // but never over the next group: two caption lines on top of each other are unreadable.
      const end = i + 1 < group.length ? group[i + 1].start : Math.min(w.end + 0.3, nextGroupStart);
      const text = group.map((g, j) => j === i ? `{\\c&H00F0FF&\\fscx112\\fscy112}${assEscape(g.word)}{\\r}` : assEscape(g.word)).join(" ");
      ev(0, w.start, end, "Word", text);
    }
  }
  return HEADER(STYLES) + lines.join("\n") + "\n";
}
