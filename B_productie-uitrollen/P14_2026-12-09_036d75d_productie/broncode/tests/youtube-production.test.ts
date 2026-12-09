// YouTube-afdeling, productie (pijplijn B en C): nep-aanbieders voor OpenAI, maar een echte ffmpeg-render,
// een echte (tijdelijke) database en het echte agencybudget.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, readFile, stat } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase, query } from "../src/lib/db";
import { youtubeMediaDir } from "../src/lib/youtube/video-library";
import type { ProductionProviders } from "../src/lib/youtube/production/providers";
import { usableOpenverse } from "../src/lib/youtube/production/providers";
import { RunCap, imageBound, speechBound } from "../src/lib/youtube/production/costs";
import { produceStorySeries, produceKidsVideo, type ProductionContext } from "../src/lib/youtube/production/pipeline";
import { forbiddenNames, storyProblems, wordCount, partLabel, type StoryScript } from "../src/lib/youtube/production/writer";
import { wordGroups, captionCues, probe, frameYMax, run } from "../src/lib/youtube/production/media";

let scratch = "";
before(async () => {
  scratch = await mkdtemp(path.join(tmpdir(), "agency-ytprod-"));
  process.env.AGENCY_DATA_DIR = path.join(scratch, "postgres");
  process.env.DATABASE_URL = "";
  delete process.env.YOUTUBE_MEDIA_DIR;
});
after(async () => { await closeDatabase(); });

const sentence = (text: string, i: number) => ({ text, imagePrompt: `dark hallway scene ${i}, lamp light`, searchTerms: "old hallway lamp" });

/** Fake OpenAI: fixed JSON, a flat dark image (so burned captions are measurable) and a sine tone as "voice". */
function fakeProviders(opts: { kidsScript?: string[] } = {}) {
  const calls = { text: 0, image: 0, speech: 0 };
  let n = 0;
  const providers: ProductionProviders = {
    async writeJson<T>(input: { schemaName: string }) {
      calls.text++;
      const usage = { inputTokens: 1200, outputTokens: 600 };
      let data: unknown;
      if (input.schemaName === "series_plan") data = { seriesTitle: "The Signal Below", logline: "A keeper hears a sunken ship.", visualStyle: "moody cinematic painting, deep blue night, silhouettes", narratorTone: "low and calm", parts: [1, 2, 3].map(i => ({ partNumber: i, title: `Night ${i}`, beats: `beat ${i}` })) };
      else if (input.schemaName === "story_part") data = { partTitle: "The Call at Midnight", hook: "The radio woke at 3", description: "A keeper hears a ship that sank long ago.", tags: ["mystery", "lighthouse", "#story"],
        sentences: ["The radio crackled at exactly three in the morning.", "A voice asked for a lighthouse that went dark forty years ago.", "I checked the logbook with shaking hands tonight.", "Then the voice said my name, slowly, twice."].map(sentence) } satisfies StoryScript;
      else data = { title: "Count the Big Yellow Diggers", hook: "Let's count diggers", description: "Count to five with friendly diggers. Learning goal: counting.", tags: ["counting", "digger", "kids"],
        sentences: (opts.kidsScript ?? ["Look, here comes a big yellow digger.", "One digger, digging in the sand today.", "Two diggers, digging side by side now.", "Three diggers, scooping up the soft brown sand.", "Dig, dig, dig, the diggers sing along.", "Well done, we counted all the diggers together."]).map(sentence) };
      return { data: data as T, usage, responseId: `fake-${input.schemaName}-${++n}`, model: "gpt-6-sol" };
    },
    async image(input) {
      calls.image++;
      const out = path.join(scratch, `fake-img-${calls.image}.png`);
      await run("ffmpeg", ["-hide_banner", "-y", "-f", "lavfi", "-i", `color=c=0x203040:s=${input.size}`, "-frames:v", "1", out]);
      return { png: await readFile(out), usage: { inputTokens: 120, outputTokens: 1500 }, model: "fake-image" };
    },
    async speech(input) {
      calls.speech++;
      const out = path.join(scratch, `fake-voice-${calls.speech}.wav`);
      const seconds = Math.max(1, input.text.split(/\s+/).length * 0.35);
      await run("ffmpeg", ["-hide_banner", "-y", "-f", "lavfi", "-i", `sine=frequency=220:duration=${seconds}`, "-af", "volume=0.4", "-ar", "24000", out]);
      return { audio: await readFile(out), format: "wav", model: "fake-tts" };
    },
    openverse: null,
  };
  return { providers, calls };
}

const ctx = (providers: ProductionProviders, limitUsd = 5): ProductionContext => ({
  providers, cap: new RunCap(limitUsd * 1e6), lang: "en", imageQuality: "medium", openverseFallback: false, testData: true, observedImageOutput: 0, log: () => undefined,
});

test("schrijver: woordgroepen, woordlimiet, Part X/Y en verboden namen", () => {
  assert.deepEqual(wordGroups("The radio crackled at exactly three in the morning."), ["The radio crackled", "at exactly three", "in the morning."]);
  const cues = captionCues([{ text: "One two three four five six", start: 2, speech: 3 }]);
  assert.equal(cues[0].start, 2); assert.ok(Math.abs(cues.at(-1)!.end - 5) < 1e-9);
  const long: StoryScript = { partTitle: "x", hook: "x", description: "x", tags: [], sentences: Array.from({ length: 16 }, (_, i) => sentence("one two three four five six seven eight nine ten", i)) };
  assert.equal(wordCount(long.sentences), 160);
  assert.match(storyProblems(long).join(), /te lang/);
  assert.match(storyProblems({ ...long, sentences: long.sentences.slice(0, 5), hook: "Mario finds a door" }).join(), /mario/);
  assert.deepEqual(forbiddenNames("a red fire truck and a yellow digger"), []);
  assert.equal(partLabel("en", 2, 5), "Part 2/5"); assert.equal(partLabel("nl", 1, 3), "Deel 1/3");
});

test("openverse: alleen cc0 en publiek domein, met bron en licentie", () => {
  const hits = usableOpenverse([
    { url: "https://x/a.jpg", foreign_landing_url: "https://src/a", license: "cc0", license_url: "https://creativecommons.org/publicdomain/zero/1.0/" },
    { url: "https://x/b.jpg", foreign_landing_url: "https://src/b", license: "by" },
    { url: "https://x/c.jpg", foreign_landing_url: "https://src/c", license: "PDM" },
    { url: "https://x/d.jpg", license: "cc0" },
  ]);
  assert.deepEqual(hits.map(h => [h.landingUrl, h.license]), [["https://src/a", "cc0"], ["https://src/c", "pdm"]]);
});

test("kosten: voorzichtige bovengrenzen volgens de officiële prijzen", () => {
  // medium: 2.400 uitvoertokens x USD 30/1M = USD 0,072 plus de prompt.
  assert.ok(imageBound("a".repeat(300), "medium") >= 72_000 && imageBound("a".repeat(300), "medium") < 75_000);
  assert.ok(imageBound("x", "medium", 4000) >= 150_000, "een groter waargenomen verbruik trekt de bovengrens mee op");
  assert.ok(speechBound("ten words of text in one short spoken sentence here ok", "calm") >= 5_400);
});

test("pijplijn B: verhaal-short als echte MP4 1080x1920 met stem, ondertitels, Part 1/3, luidheid en kosten", async () => {
  const { providers, calls } = fakeProviders();
  const { plan, results } = await produceStorySeries(ctx(providers), { premise: "lighthouse radio", parts: 3, produce: 1 });
  assert.equal(plan?.parts.length, 3);
  const r = results[0];
  assert.equal(r.status, "klaar", r.blockers.join("; "));
  assert.equal(calls.image, 4); assert.equal(calls.speech, 4); assert.equal(calls.text, 2);
  assert.match(r.title, /\| Part 1\/3$/);

  const file = path.join(youtubeMediaDir(), r.file!);
  const p = await probe(file);
  assert.equal(p.width, 1080); assert.equal(p.height, 1920);
  assert.equal(p.videoCodec, "h264"); assert.equal(p.audioCodec, "aac", "stem en muziek zitten in de MP4");
  assert.ok(p.duration > 8 && p.duration < 20, `duur ${p.duration}`);
  assert.ok((await stat(path.join(youtubeMediaDir(), r.thumbnail!))).size > 5_000, "thumbnail als JPG");

  // Ondertitels ingebrand: in de ondertitelzone staat witte tekst tijdens een zin, niet in de pauze op het einde.
  const zone = { x: 0, y: 1180, w: 1080, h: 300 };
  assert.ok(await frameYMax(file, 0.6, zone) > 180, "ondertitel zichtbaar tijdens de eerste zin");
  assert.ok(await frameYMax(file, p.duration - 0.3, zone) < 120, "geen ondertitel in de stilte op het einde");
  assert.ok(await frameYMax(file, 0.5, { x: 0, y: 200, w: 1080, h: 260 }) > 180, "hook in beeld in de eerste 1,5 s");
  assert.ok(await frameYMax(file, p.duration - 0.3, { x: 700, y: 60, w: 380, h: 200 }) > 180, "Part 1/3 blijft in beeld");

  const job = r.record!.job as NonNullable<typeof r.record>["job"] & { production: { measurements: { integratedLufs: number; flashesPerSecond: number } } };
  assert.ok(job.production.measurements.integratedLufs < -12 && job.production.measurements.integratedLufs > -20, `LUFS ${job.production.measurements.integratedLufs}`);
  assert.equal(r.record!.test_data, true);
  assert.equal(job.aiGenerated, true);

  // Kosten via het agencybudget: tekst op gemeten tokens, beeld en stem op hun bovengrens.
  const usage = await query<{ n: string; total: string }>("SELECT count(*)::text n, sum(cost_micro_usd)::text total FROM usage_records WHERE task_id=$1", [r.taskId]);
  assert.equal(Number(usage[0].n), 10);
  assert.equal(Number(usage[0].total), r.costMicroUsd);
  assert.equal(r.record!.cost_micro_usd, r.costMicroUsd);
  const task = await query<{ company_id: string; department_id: string; agent_id: string; status: string }>("SELECT company_id,department_id,agent_id,status FROM assignments WHERE id=$1", [r.taskId]);
  assert.deepEqual(task[0], { company_id: "youtube", department_id: "ventures-media", agent_id: "ventures-media-executor", status: "completed" });
  const open = await query("SELECT id FROM reservations WHERE task_id=$1 AND status='reserved'", [r.taskId]);
  assert.equal(open.length, 0, "geen reservering blijft openstaan");
});

test("pijplijn C: kindervideo 1920x1080, rustig (onder -14 LUFS) en goedgekeurd door de kinderpoort", async () => {
  // A relative media folder (as in .env.local) must work too: ffmpeg runs some steps inside the work folder.
  process.env.YOUTUBE_MEDIA_DIR = path.relative(process.cwd(), path.join(scratch, "media-relatief"));
  const { providers, calls } = fakeProviders();
  const r = await produceKidsVideo(ctx(providers), { themeId: "werfvoertuigen", index: 1 }).finally(() => { delete process.env.YOUTUBE_MEDIA_DIR; });
  assert.equal(r.status, "klaar", r.blockers.join("; "));
  assert.equal(calls.image, 3, "kids: één beeld per twee zinnen");
  process.env.YOUTUBE_MEDIA_DIR = path.relative(process.cwd(), path.join(scratch, "media-relatief"));
  const p = await probe(path.join(youtubeMediaDir(), r.file!));
  assert.equal(p.width, 1920); assert.equal(p.height, 1080); assert.equal(p.audioCodec, "aac");
  const kids = r.record!.job.kids!;
  assert.ok(kids.render.maxLoudnessLufs <= -14, `LUFS ${kids.render.maxLoudnessLufs}`);
  assert.ok(kids.render.flashesPerSecond < 3);
  assert.equal(r.record!.channel, "kids");
  assert.deepEqual(r.record!.job.platforms, ["youtube"]);
  delete process.env.YOUTUBE_MEDIA_DIR;
});

test("pijplijn C: een franchisewoord blokkeert de kindervideo vóór er beeld of stem betaald wordt", async () => {
  const { providers, calls } = fakeProviders({ kidsScript: ["Look, Paw Patrol is here with a fire truck.", "One, two, three trucks.", "Count with me.", "Four trucks.", "Five trucks.", "Well done."] });
  const r = await produceKidsVideo(ctx(providers), { themeId: "hulpvoertuigen", index: 0 });
  assert.equal(r.status, "geblokkeerd");
  assert.match(r.blockers.join(), /paw patrol/);
  assert.equal(calls.image, 0); assert.equal(calls.speech, 0);
  const task = await query<{ status: string; error_code: string }>("SELECT status,error_code FROM assignments WHERE id=$1", [r.taskId]);
  assert.deepEqual(task[0], { status: "cancelled", error_code: "KINDERPOORT" });
});

test("runplafond: de productie stopt vóór een aanroep die het plafond zou overschrijden", async () => {
  const { providers, calls } = fakeProviders();
  const r = await produceKidsVideo(ctx(providers, 0.12), { themeId: "dieren", index: 0 });
  assert.equal(r.status, "gestopt");
  assert.match(r.blockers.join(), /Runplafond/);
  assert.ok(calls.image <= 2);
  const open = await query("SELECT id FROM reservations WHERE task_id=$1 AND status='reserved'", [r.taskId]);
  assert.equal(open.length, 0);
});
