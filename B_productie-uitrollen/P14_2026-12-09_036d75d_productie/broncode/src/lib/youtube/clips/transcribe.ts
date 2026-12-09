// YouTube-afdeling, pijplijn A: transcript met tijd per woord, voor woord-voor-woord-ondertitels.
//
// Inplugbaar: elke functie met de vorm Transcriber kan. Standaard de OpenAI-transcriptie.
// Modelkeuze (nagekeken 8 dec 2026 met GET /v1/models op de eigen sleutel): whisper-1, gpt-4o-transcribe,
// gpt-4o-mini-transcribe en gpt-transcribe zijn beschikbaar. Alleen whisper-1 geeft tijden per woord
// (response_format=verbose_json met timestamp_granularities[]=word); die hebben we nodig. Prijs: USD 0,006 per minuut,
// dus een clip van 60 s kost ongeveer USD 0,006.
//
// De sleutel komt uit de omgeving of uit .env.local, en wordt nooit getoond of gelogd. Foutmeldingen worden ontdaan
// van alles wat op een sleutel lijkt.
import { readFile } from "node:fs/promises";
import path from "node:path";

export type Word = { word: string; start: number; end: number };
export type Transcript = { text: string; words: Word[]; language?: string; model: string; costMicroUsd: number };
export type TranscriptResult = { ok: true; transcript: Transcript; costMicroUsd: number } | { ok: false; reason: string; costMicroUsd: number };

/** Gets an audio file (mono mp3 of the clip window) and returns words with seconds relative to that file. */
export type Transcriber = (audioFile: string, opts: { durationSec: number; language?: string }) => Promise<TranscriptResult>;

export const TRANSCRIBE_MODEL = "whisper-1";
export const WHISPER_MICRO_USD_PER_MINUTE = 6000;

/** Reads OPENAI_API_KEY from the environment, else from .env.local. Returns "" when absent. Never logs it. */
export async function openAiKey(env: Record<string, string | undefined> = process.env, cwd = process.cwd()) {
  if (env.OPENAI_API_KEY) return env.OPENAI_API_KEY;
  const text = await readFile(path.join(cwd, ".env.local"), "utf8").catch(() => "");
  const line = text.split(/\r?\n/).find(l => /^\s*OPENAI_API_KEY\s*=/.test(l));
  return line ? line.replace(/^\s*OPENAI_API_KEY\s*=\s*/, "").replace(/^["']|["']$/g, "").trim() : "";
}

/** Removes anything that looks like a key or bearer token from a message before it is shown or stored. */
export function scrub(message: string) {
  return message.replace(/sk-[A-Za-z0-9_\-]{8,}/g, "sk-…").replace(/Bearer\s+\S+/gi, "Bearer …").slice(0, 300);
}

const modelChecks = new WeakMap<typeof fetch, Map<string, Promise<boolean>>>();
/** GET /v1/models/whisper-1 once per key and process: is the model really available for this key? */
async function modelAvailable(key: string, fetchImpl: typeof fetch) {
  let perKey = modelChecks.get(fetchImpl);
  if (!perKey) modelChecks.set(fetchImpl, perKey = new Map());
  let check = perKey.get(key);
  if (!check) {
    check = fetchImpl("https://api.openai.com/v1/models/" + TRANSCRIBE_MODEL, { headers: { Authorization: "Bearer " + key } })
      .then(r => r.ok).catch(() => { perKey.delete(key); return false; });
    perKey.set(key, check);
  }
  return check;
}

/** Cleans Whisper's word list: drops empty words, keeps times inside the clip and strictly increasing. */
export function cleanWords(words: Word[], durationSec: number): Word[] {
  const out: Word[] = [];
  for (const w of words) {
    const word = String(w.word ?? "").trim();
    if (!word || !Number.isFinite(w.start) || !Number.isFinite(w.end)) continue;
    const start = Math.max(0, Math.min(durationSec, w.start, w.end));
    const end = Math.max(start + 0.05, Math.min(durationSec, Math.max(w.start, w.end)));
    if (start >= durationSec) break;
    if (out.length && start < out[out.length - 1].start) continue;
    out.push({ word, start, end });
  }
  return out;
}

export type WhisperSegment = { start: number; end: number; no_speech_prob?: number; avg_logprob?: number };

/**
 * Whisper invents words on music, tones or crowd noise. Measured 8 Dec 2026 on a 3 s tone with whisper-1: "you",
 * "the bell." and "Beeeeeeep" (no_speech_prob 0.49, avg_logprob -1.29). Same rule as Whisper's own decoder: a
 * segment is no speech when no_speech_prob > 0.6, or when the model is unsure (avg_logprob < -1) and no_speech_prob
 * is raised (> 0.3). Clear speech scores avg_logprob around -0.2 to -0.6 with a low no_speech_prob, so it stays.
 */
export function dropNonSpeech(words: Word[], segments: WhisperSegment[] | undefined): Word[] {
  if (!segments?.length) return words;
  const bad = segments.filter(s => { const ns = s.no_speech_prob ?? 0, lp = s.avg_logprob ?? 0; return ns > 0.6 || (lp < -1 && ns > 0.3); });
  return words.filter(w => { const mid = (w.start + w.end) / 2; return !bad.some(s => mid >= s.start && mid <= s.end); });
}

export function openAiTranscriber(opts: { key?: string; fetchImpl?: typeof fetch } = {}): Transcriber {
  return async (audioFile, { durationSec, language }) => {
    const key = opts.key ?? await openAiKey();
    if (!key) return { ok: false, reason: "Koppeling nodig: geen OPENAI_API_KEY ingesteld.", costMicroUsd: 0 };
    const f = opts.fetchImpl ?? fetch;
    if (!(await modelAvailable(key, f))) return { ok: false, reason: `Transcriptiemodel ${TRANSCRIBE_MODEL} is niet beschikbaar voor deze sleutel.`, costMicroUsd: 0 };
    const form = new FormData();
    form.append("file", new Blob([await readFile(audioFile)], { type: "audio/mpeg" }), path.basename(audioFile));
    form.append("model", TRANSCRIBE_MODEL);
    form.append("response_format", "verbose_json");
    form.append("timestamp_granularities[]", "word");
    form.append("timestamp_granularities[]", "segment");
    if (language) form.append("language", language);
    const cost = Math.ceil((durationSec / 60) * WHISPER_MICRO_USD_PER_MINUTE);
    try {
      const r = await f("https://api.openai.com/v1/audio/transcriptions", { method: "POST", headers: { Authorization: "Bearer " + key }, body: form, signal: AbortSignal.timeout(120_000) });
      if (!r.ok) return { ok: false, reason: scrub(`OpenAI-transcriptie gaf ${r.status}: ${(await r.text()).slice(0, 200)}`), costMicroUsd: 0 };
      const j = await r.json() as { text?: string; language?: string; words?: Word[]; segments?: WhisperSegment[] };
      const words = dropNonSpeech(cleanWords(j.words ?? [], durationSec), j.segments);
      return { ok: true, costMicroUsd: cost, transcript: { text: words.length ? (j.text ?? "").trim() : "", words, language: j.language, model: TRANSCRIBE_MODEL, costMicroUsd: cost } };
    } catch (e) {
      return { ok: false, reason: scrub(`OpenAI-transcriptie mislukt: ${e instanceof Error ? e.message : String(e)}`), costMicroUsd: 0 };
    }
  };
}
