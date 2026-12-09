import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase } from "../src/lib/db";
import { campaignBlockers, usableCampaigns, saveCampaign, activeCampaigns, type ClipCampaign } from "../src/lib/youtube/clip-campaigns";
import { kidsGate, type KidsVideo } from "../src/lib/youtube/kids-themes";
import { complianceGate, publishSettings, remainingToday, type VideoJob } from "../src/lib/youtube/publish-rules";
import { ChatMeter, MomentDetector, momentScore, CLIP_BEFORE_MS, CLIP_AFTER_MS } from "../src/lib/youtube/moment-score";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-youtube-")), "postgres");
  process.env.DATABASE_URL = "";
});
after(async () => { await closeDatabase(); });

const campaign = (o: Partial<ClipCampaign> = {}): ClipCampaign => ({
  id: "c1", source: "content-rewards", streamer: "TestStreamer", url: "https://contentrewards.com/c/test",
  ratePer1kUsd: 1, maxPerClipUsd: 150, budgetLeftUsd: 5000, platforms: ["youtube", "tiktok", "instagram"],
  minSeconds: 10, maxSeconds: 60, requiredMention: "@TestStreamer", requiredTags: ["#teststreamer"],
  description: "Clip the funniest moments from the Just Chatting streams", status: "actief", ...o,
});

test("campagnes: gokken, te laag tarief en gepauzeerd worden geweigerd", () => {
  assert.deepEqual(campaignBlockers(campaign()), []);
  assert.match(campaignBlockers(campaign({ description: "Clip my Stake casino slots stream" })).join(), /gokken/);
  assert.match(campaignBlockers(campaign({ ratePer1kUsd: 0.4 })).join(), /tarief/);
  assert.match(campaignBlockers(campaign({ status: "gepauzeerd" })).join(), /gepauzeerd/);
  assert.match(campaignBlockers(campaign({ budgetLeftUsd: 0 })).join(), /budget/);
});

test("campagnes: rangorde op betaalde dollars, met plafond per clip", () => {
  const cheapCapped = campaign({ id: "a", ratePer1kUsd: 4, maxPerClipUsd: 20 });
  const steady = campaign({ id: "b", ratePer1kUsd: 2, maxPerClipUsd: 150 });
  assert.deepEqual(usableCampaigns([cheapCapped, steady]).map(c => c.id), ["b", "a"]);
});

test("campagnes: bewaard met het oordeel van de server, alleen bruikbare komen terug", async () => {
  await saveCampaign(campaign({ id: "ok" }), true);
  const blockers = await saveCampaign(campaign({ id: "casino", description: "roulette and blackjack" }), true);
  assert.ok(blockers.length > 0);
  assert.deepEqual((await activeCampaigns()).map(c => c.id), ["ok"]);
});

const kids = (o: Partial<KidsVideo> = {}): KidsVideo => ({
  themeId: "hulpvoertuigen", title: "De rode brandweerwagen leert kleuren", description: "Tel en leer kleuren met de brandweerwagen.",
  tags: ["brandweerwagen", "kleuren"], script: "Kijk, een rode brandweerwagen. Tuut tuut! Welke kleur is de ladder? Geel!",
  visualPrompts: ["vriendelijke rode brandweerwagen in een zonnige stad, zachte kleuren"],
  render: { maxLoudnessLufs: -18, flashesPerSecond: 0, durationSeconds: 120 }, ...o,
});

test("kinderpoort: generiek thema mag, franchises en lookalikes niet", () => {
  assert.deepEqual(kidsGate(kids()), []);
  assert.match(kidsGate(kids({ title: "Paw Patrol brandweerwagen" })).join(), /franchise/);
  assert.match(kidsGate(kids({ script: "Marshall rijdt met zijn brandweerwagen" })).join(), /marshall/);
  assert.match(kidsGate(kids({ visualPrompts: ["een team reddingshondjes met eigen voertuigen"] })).join(), /lijkt op/);
  assert.deepEqual(kidsGate(kids({ tags: ["cars", "trucks"] })), [], "het gewone woord 'cars' blokkeert de voertuiglijn niet");
});

test("kinderpoort: eng, verkoop, luid en flitsen worden geblokkeerd", () => {
  assert.match(kidsGate(kids({ script: "Een enge zombie komt eraan" })).join(), /eng/);
  assert.match(kidsGate(kids({ description: "Koop de speelgoedwagen, link in bio" })).join(), /verkoop/);
  assert.match(kidsGate(kids({ render: { maxLoudnessLufs: -8, flashesPerSecond: 4, durationSeconds: 120 } })).join(), /luid.*flitsen/);
});

const clipJob = (o: Partial<VideoJob> = {}): VideoJob => ({
  id: "v1", line: "clip", channel: "algemeen", title: "Hij had dit echt niet zien aankomen",
  description: "Volledige stream bij @TestStreamer", tags: ["#teststreamer", "#shorts"], durationSeconds: 38,
  width: 1080, height: 1920, aiGenerated: false, edit: { hook: true, captions: true, context: true },
  platforms: ["youtube", "tiktok"], campaign: campaign(), ...o,
});

test("compliance-poort: clip volgens de campagneregels gaat door, anders blokkeren", () => {
  assert.deepEqual(complianceGate(clipJob()), []);
  assert.match(complianceGate(clipJob({ campaign: undefined })).join(), /zonder campagne/);
  assert.match(complianceGate(clipJob({ description: "zonder vermelding" })).join(), /vermelding/);
  assert.match(complianceGate(clipJob({ platforms: ["facebook"] })).join(), /facebook niet toe/);
  assert.match(complianceGate(clipJob({ durationSeconds: 90 })).join(), /lengte/);
  assert.match(complianceGate(clipJob({ edit: { hook: false, captions: true, context: true } })).join(), /eigen inbreng/);
  assert.match(complianceGate(clipJob({ channel: "kids" })).join(), /kinderkanaal/);
});

test("compliance-poort: kindervideo krijgt Made for Kids en AI-label van de server", () => {
  const job: VideoJob = { ...clipJob(), line: "kids", channel: "kids", campaign: undefined, aiGenerated: true, width: 1920, height: 1080,
    title: kids().title, description: kids().description, tags: kids().tags, kids: kids(), platforms: ["youtube"] };
  assert.deepEqual(complianceGate(job), []);
  assert.match(complianceGate({ ...job, platforms: ["youtube", "tiktok"] }).join(), /niet op tiktok/);
  assert.deepEqual(publishSettings(job, "youtube"), { privacyStatus: "public", selfDeclaredMadeForKids: true, containsSyntheticMedia: true, hasPaidProductPlacement: false });
  assert.deepEqual(publishSettings(job, "instagram"), { media_type: "REELS", is_ai_generated: true });
  assert.equal(publishSettings(clipJob(), "youtube").hasPaidProductPlacement, true, "betaalde clipcampagne = betaalde promotie melden");
  assert.equal(remainingToday("facebook", 31), 0);
  assert.equal(remainingToday("youtube", 2), 4);
});

test("chatmeter: één spammer maakt geen moment, een echte golf wel", () => {
  const m = new ChatMeter();
  const t0 = 1_000_000_000_000;
  for (let s = 0; s < 120; s++) for (let u = 0; u < 3; u++) m.add({ at: t0 + s * 1000 + u, user: "kijker" + ((s * 3 + u) % 40), text: "gg" });
  for (let i = 0; i < 200; i++) m.add({ at: t0 + 118_000 + i * 10, user: "spammer", text: "KEKW KEKW" });
  assert.ok(m.signals(t0 + 119_999).chatZ < 1, "spammer telt één keer per seconde");
  for (let s = 120; s < 125; s++) for (let u = 0; u < 30; u++) m.add({ at: t0 + s * 1000 + u, user: "fan" + u, text: u % 3 ? "KEKW" : "clip it" });
  const sig = m.signals(t0 + 124_999, { audioPeak: 0.8, viewerClips: 3 });
  assert.ok(sig.chatZ > 3, `chatZ ${sig.chatZ}`);
  assert.ok(sig.hypeShare > 0.4, `hypeShare ${sig.hypeShare}`);
  assert.equal(sig.clipRequests, 10);
});

test("detector: vuurt één keer na 5 s boven de drempel, knipt 45 s voor tot 15 s na de piek, daarna afkoelen", () => {
  const d = new MomentDetector();
  assert.equal(d.update(0, 80), null);
  assert.equal(d.update(2000, 95), null);
  const m = d.update(5000, 75);
  assert.ok(m);
  assert.equal(m.peakAt, 2000);
  assert.equal(m.clipStart, 2000 - CLIP_BEFORE_MS);
  assert.equal(m.clipEnd, 2000 + CLIP_AFTER_MS);
  assert.equal(d.update(10_000, 99), null, "afkoeltijd");
});

test("momentscore: 0 tot 100, stil chatten blijft onder 70, een echte golf haalt 70", () => {
  const quiet = { chatZ: 0.5, hypeShare: 0.1, clipRequests: 0, audioPeak: 0.1, viewerClips: 0 };
  const busy = { chatZ: 1.5, hypeShare: 0.3, clipRequests: 1, audioPeak: 0.3, viewerClips: 0 };
  const wave = { chatZ: 6, hypeShare: 0.7, clipRequests: 8, audioPeak: 0.8, viewerClips: 3 };
  const extreme = { chatZ: 50, hypeShare: 1, clipRequests: 500, audioPeak: 1, viewerClips: 100 };
  for (const s of [quiet, busy, wave, extreme, { chatZ: -3, hypeShare: 0, clipRequests: 0, audioPeak: 0, viewerClips: 0 }]) {
    const v = momentScore(s); assert.ok(v >= 0 && v <= 100, `buiten 0..100: ${v}`);
  }
  assert.ok(momentScore(quiet) < 70);
  assert.ok(momentScore(busy) < 70);
  assert.ok(momentScore(wave) >= 70, `golf scoort ${momentScore(wave)}`);
  assert.ok(momentScore({ ...busy, chatZ: 4 }) > momentScore(busy), "meer chat = hogere score");
});
