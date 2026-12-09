// Punt 11 (masterprompt 30 nov): dossier tot uploadklaar, ondertitels uit het script, en een privé-upload met een
// nep-uploader. Geen echte video, geen echte upload.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase } from "../src/lib/db";
import { toSrt, missingParts, createDossier, submitDossier, approveDossier, uploadPrivate, updateDossier, type DossierData } from "../src/lib/video-dossier";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-video-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
});
after(closeDatabase);

const complete = (): DossierData => ({
  sources: [{ url: "https://example.org/bron", note: "proefbron" }],
  script: [{ text: "Een gevel reinigen in drie stappen.", seconds: 3 }, { text: "Eerst nat maken.", seconds: 2.5 }],
  assets: [{ file: "beeld1.jpg", kind: "beeld", license: "cc-by", proof: "https://example.org/licentie", attribution: "Foto: Proef Fotograaf" }],
  voice: { engine: "piper", voice: "nl_BE-rdh-medium", license: "zie stemkaart", file: "stem.wav" },
  export: { file: "proef.mp4", durationSeconds: 5.5, width: 1920, height: 1080 },
  meta: { title: "Gevel reinigen in drie stappen", description: "Proefvideo. Foto: Proef Fotograaf", tags: ["gevel", "reinigen"], thumbnailIdea: "Voor en na, gesplitst beeld", language: "nl" },
});

test("ondertitels volgen het script exact", () => {
  assert.equal(toSrt(complete().script), "1\n00:00:00,000 --> 00:00:03,000\nEen gevel reinigen in drie stappen.\n\n2\n00:00:03,000 --> 00:00:05,500\nEerst nat maken.\n");
});

test("ontbrekende onderdelen worden bij naam genoemd", () => {
  const d = complete(); d.voice = null; d.export = null; d.meta.description = "zonder vermelding"; d.meta.title = "x".repeat(101);
  const m = missingParts(d);
  for (const part of ["voice-over", "MP4-export", "naamsvermelding voor beeld1.jpg in de beschrijving", "titel (max. 100 tekens)"]) assert.ok(m.includes(part), part);
  assert.deepEqual(missingParts(complete()), []);
});

test("van dossier tot privé-upload, één keer, alleen met vrijgave", async () => {
  const incomplete = complete(); incomplete.export = null;
  const d = await createDossier("gevelzorg", "Gevel reinigen", incomplete, true);
  await assert.rejects(submitDossier(d.id), /MP4-export/);
  const v2 = await updateDossier(d.id, complete());
  await submitDossier(d.id);
  await assert.rejects(approveDossier(d.id, 1, "eigenaar-test"), /huidige versie/);
  await approveDossier(d.id, v2.version, "eigenaar-test");
  let calls = 0; const uploader = async (_f: string, meta: { privacyStatus: string }) => { calls++; assert.equal(meta.privacyStatus, "private"); return { videoId: "abcdefghijk" }; };
  await assert.rejects(uploadPrivate(d.id, uploader, { authorized: false }), /niet vrijgegeven/);
  const up = await uploadPrivate(d.id, uploader, { authorized: true });
  const again = await uploadPrivate(d.id, uploader, { authorized: true });
  assert.deepEqual([up.videoId, again.repeated, calls], ["abcdefghijk", true, 1]);
  const bad = await createDossier("gevelzorg", "Fout", complete(), true);
  await submitDossier(bad.id); await approveDossier(bad.id, 1, "eigenaar-test");
  await assert.rejects(uploadPrivate(bad.id, async () => ({ videoId: "" }), { authorized: true }), /geen geldige video-ID/);
});
