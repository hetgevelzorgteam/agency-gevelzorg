// Masterprompt 30 nov 2026, punt 11: één dossier per YouTube-video, van onderwerp tot uploadklaar.
//
// Oorzaak (30 nov, stroom C): er is geen keten. Op deze pc staan geen Piper en geen ffmpeg (nagekeken in PATH en het
// gebruikersprofiel), de agency heeft geen YouTube-kanaaltoegang, en bronnen, beeldrechten, script, stem, ondertitels
// en metadata worden nergens per video bijgehouden. Installeren of downloaden vraagt eerst akkoord.
//
// Deze module: het dossier met brononderzoek, versies, assetlicenties, script, voice-over, ondertitels (SRT uit het
// script), exportbestand, metadata en goedkeuring. "Uploadklaar" kan pas als alles aanwezig en goedgekeurd is. Upload
// alleen privé, alleen met vrijgave, en alleen een werkelijk teruggemelde video-ID telt als bewijs.
import { randomUUID } from "node:crypto";
import { query, one, database } from "./db";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS video_dossiers(
 id text PRIMARY KEY, company_id text NOT NULL, topic text NOT NULL, version integer NOT NULL DEFAULT 1,
 data jsonb NOT NULL, status text NOT NULL DEFAULT 'in_opbouw' CHECK(status IN ('in_opbouw','ter_controle','uploadklaar','privé_geüpload')),
 approved_version integer, approved_by text, youtube_video_id text, created_at timestamptz NOT NULL DEFAULT now(), test_data boolean NOT NULL DEFAULT false);`;
export async function ensureVideoDossiers() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

export type License = "eigen" | "cc0" | "cc-by" | "gelicentieerd";
export type Asset = { file: string; kind: "beeld" | "video" | "muziek" | "stem"; license: License; proof: string; attribution?: string };
export type ScriptLine = { text: string; seconds: number };
export type DossierData = {
  sources: { url: string; note: string }[];
  script: ScriptLine[];
  assets: Asset[];
  voice: { engine: string; voice: string; license: string; file?: string } | null;
  export: { file: string; durationSeconds: number; width: number; height: number } | null;
  meta: { title: string; description: string; tags: string[]; thumbnailIdea: string; language: string };
};

/** SRT straight from the script, so the subtitles always match the spoken text. */
export function toSrt(script: ScriptLine[]): string {
  let t = 0; const ts = (s: number) => { const ms = Math.round(s * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, sec = Math.floor(ms / 1000) % 60, r = ms % 1000; return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")},${String(r).padStart(3, "0")}`; };
  return script.map((l, i) => { const start = t; t += l.seconds; return `${i + 1}\n${ts(start)} --> ${ts(t)}\n${l.text}\n`; }).join("\n");
}

/**
 * Everything still missing, in plain words. YouTube limits (checked 30 Nov 2026): title at most 100 characters,
 * description at most 5,000, tags together at most 500 characters. CC-BY needs an attribution in the description.
 */
export function missingParts(d: DossierData): string[] {
  const m: string[] = [];
  if (!d.sources.length) m.push("brononderzoek");
  if (!d.script.length || d.script.some(l => !l.text.trim() || l.seconds <= 0)) m.push("script met duur per zin");
  if (d.assets.some(a => !a.proof.trim())) m.push("licentiebewijs voor elk beeld en geluid");
  for (const a of d.assets.filter(a => a.license === "cc-by")) if (!a.attribution || !d.meta.description.includes(a.attribution)) m.push(`naamsvermelding voor ${a.file} in de beschrijving`);
  if (!d.voice?.file) m.push("voice-over");
  if (!d.export?.file) m.push("MP4-export");
  if (d.export && Math.abs(d.export.durationSeconds - d.script.reduce((s, l) => s + l.seconds, 0)) > 3) m.push("export en script hebben een verschillende duur");
  if (!d.meta.title.trim() || d.meta.title.length > 100) m.push("titel (max. 100 tekens)");
  if (!d.meta.description.trim() || d.meta.description.length > 5000) m.push("beschrijving (max. 5000 tekens)");
  if (d.meta.tags.join(",").length > 500) m.push("tags (samen max. 500 tekens)");
  if (!d.meta.thumbnailIdea.trim()) m.push("thumbnailconcept");
  return m;
}

const get = async (id: string) => { const r = await one<{ id: string; version: number; data: DossierData; status: string; approved_version: number | null; youtube_video_id: string | null }>("SELECT * FROM video_dossiers WHERE id=$1", [id]); if (!r) throw new Error("Dossier niet gevonden."); return r; };
export async function createDossier(companyId: string, topic: string, data: DossierData, testData = false) {
  await ensureVideoDossiers(); const id = randomUUID();
  await query("INSERT INTO video_dossiers(id,company_id,topic,data,test_data) VALUES($1,$2,$3,$4,$5)", [id, companyId, topic, JSON.stringify(data), testData]); return get(id);
}
export async function updateDossier(id: string, data: DossierData) {
  const d = await get(id); if (d.status === "privé_geüpload") throw new Error("Al geüpload: maak een nieuwe versie als nieuw dossier.");
  await query("UPDATE video_dossiers SET data=$2,version=version+1,status='in_opbouw',approved_version=NULL,approved_by=NULL WHERE id=$1", [id, JSON.stringify(data)]); return get(id);
}
export async function submitDossier(id: string) {
  const d = await get(id); const missing = missingParts(d.data);
  if (missing.length) throw new Error("Nog niet compleet: " + missing.join(", ") + ".");
  await query("UPDATE video_dossiers SET status='ter_controle' WHERE id=$1", [id]); return get(id);
}
export async function approveDossier(id: string, version: number, actor: string) {
  const d = await get(id); if (d.status !== "ter_controle" || d.version !== version) throw new Error("Alleen de huidige versie ter controle kan worden goedgekeurd.");
  await query("UPDATE video_dossiers SET status='uploadklaar',approved_version=$2,approved_by=$3 WHERE id=$1", [id, version, actor]); return get(id);
}
export type Uploader = (file: string, meta: DossierData["meta"] & { privacyStatus: "private" }) => Promise<{ videoId: string }>;
/** Only a private upload, only after release, and only a returned video id counts as proof of the connection. */
export async function uploadPrivate(id: string, uploader: Uploader, release: { authorized: boolean }) {
  if (!release.authorized) throw new Error("Upload naar YouTube is niet vrijgegeven.");
  const d = await get(id);
  if (d.status === "privé_geüpload") return { videoId: d.youtube_video_id!, repeated: true };
  if (d.status !== "uploadklaar" || d.approved_version !== d.version) throw new Error("Alleen een goedgekeurd, ongewijzigd dossier kan worden geüpload.");
  const { videoId } = await uploader(d.data.export!.file, { ...d.data.meta, privacyStatus: "private" });
  if (!/^[A-Za-z0-9_-]{11}$/.test(videoId || "")) throw new Error("YouTube gaf geen geldige video-ID terug; de upload telt niet als bewezen.");
  await query("UPDATE video_dossiers SET status='privé_geüpload',youtube_video_id=$2 WHERE id=$1", [id, videoId]); return { videoId, repeated: false };
}
