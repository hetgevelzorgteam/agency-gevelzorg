import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase, query } from "../src/lib/db";
import { ensureSeed } from "../src/lib/seed";
import { registerVideo, getVideo, listVideos } from "../src/lib/youtube/video-library";
import { runYoutubePublisher, setYoutubeAutopilot } from "../src/lib/youtube/autopilot";
import { publishYouTube, publishInstagram, publishFacebook, connectionStatus, PUBLISHERS } from "../src/lib/youtube/publishers";
import type { VideoJob } from "../src/lib/youtube/publish-rules";
import { saveScoutRound, SCOUT_ROUND_2026_12_08 } from "../src/lib/youtube/campaign-scout";
import { allCampaigns, activeCampaigns } from "../src/lib/youtube/clip-campaigns";

let media = "";
before(async () => {
  const root = await mkdtemp(path.join(tmpdir(), "agency-ytpub-"));
  process.env.AGENCY_DATA_DIR = path.join(root, "postgres"); process.env.DATABASE_URL = "";
  media = path.join(root, "youtube"); process.env.YOUTUBE_MEDIA_DIR = media;
  await mkdir(media, { recursive: true }); await writeFile(path.join(media, "a.mp4"), Buffer.from("fake mp4 bytes"));
  await ensureSeed();
});
after(async () => { await closeDatabase(); });

const story = (id: string, o: Partial<VideoJob> = {}): VideoJob => ({ id, line: "verhaal", channel: "algemeen", title: "The door that was never locked (Part 1/3)",
  description: "A short mystery.", tags: ["#mystery", "#shorts"], durationSeconds: 48, width: 1080, height: 1920, aiGenerated: true,
  edit: { hook: true, captions: true, context: true }, platforms: ["youtube", "tiktok", "instagram", "facebook"], ...o });

const env = { YOUTUBE_CLIENT_ID: "id", YOUTUBE_CLIENT_SECRET: "s", YOUTUBE_REFRESH_TOKEN: "r", YT_META_PAGE_TOKEN: "t", YT_META_PAGE_ID: "p", YT_INSTAGRAM_USER_ID: "ig" };

test("bibliotheek: alleen relatieve paden, poort beslist de status", async () => {
  await assert.rejects(registerVideo({ job: story("x1"), file: "../buiten.mp4", testData: true }), /relatief/);
  const ok = await registerVideo({ job: story("v-ok"), file: "a.mp4", costMicroUsd: 420000, testData: true });
  assert.equal(ok.status, "klaar");
  const bad = await registerVideo({ job: story("v-bad", { aiGenerated: false }), file: "a.mp4", testData: true });
  assert.equal(bad.status, "geblokkeerd");
});

test("koppelingen: zonder sleutels alles 'koppeling nodig', niets verzonnen", async () => {
  const c = connectionStatus({});
  assert.ok(Object.values(c).every(x => !x.ready));
  const r = await publishYouTube(story("v-ok"), path.join(media, "a.mp4"), {});
  assert.equal(r.state, "koppeling_nodig");
});

test("YouTube: resumable upload met Made for Kids, AI-label en betaalde promotie; privé telt niet als online", async () => {
  const calls: { url: string; body?: unknown; headers?: Record<string, string> }[] = [];
  const fake = (privacy: string) => (async (url: string | URL, init?: RequestInit) => {
    const u = String(url); calls.push({ url: u, body: init?.body, headers: init?.headers as Record<string, string> });
    if (u.includes("oauth2")) return new Response(JSON.stringify({ access_token: "tok" }));
    if (u.includes("uploadType=resumable")) return new Response(null, { status: 200, headers: { location: "https://upload.example/session" } });
    return new Response(JSON.stringify({ id: "abcdefghijk", status: { privacyStatus: privacy } }));
  }) as typeof fetch;
  const r = await publishYouTube(story("v-ok"), path.join(media, "a.mp4"), env, fake("public"));
  assert.deepEqual(r, { state: "geplaatst", ref: "abcdefghijk" });
  const meta = JSON.parse(String(calls.find(c => c.url.includes("uploadType=resumable"))!.body));
  assert.equal(meta.status.containsSyntheticMedia, true);
  assert.equal(meta.status.selfDeclaredMadeForKids, false);
  const priv = await publishYouTube(story("v-ok"), path.join(media, "a.mp4"), env, fake("private"));
  assert.equal(priv.state, "fout");
  assert.match((priv as { reason: string }).reason, /geauditeerd/);
  const kids = await publishYouTube({ ...story("k"), line: "kids", channel: "kids" }, path.join(media, "a.mp4"), env, fake("public"));
  assert.equal(kids.state, "koppeling_nodig", "kindervideo nooit op het algemene kanaal");
});

test("Instagram en Facebook: bytes via rupload, AI-label, en geen kindervideo's", async () => {
  const seen: string[] = [];
  const fake = (async (url: string | URL, init?: RequestInit) => {
    const u = String(url); seen.push(u + " " + (init?.body instanceof URLSearchParams ? init.body.toString() : ""));
    if (u.endsWith("/media")) return new Response(JSON.stringify({ id: "c1" }));
    if (u.includes("ig-api-upload")) return new Response(JSON.stringify({ success: true }));
    if (u.includes("fields=status_code")) return new Response(JSON.stringify({ status_code: "FINISHED" }));
    if (u.endsWith("/media_publish")) return new Response(JSON.stringify({ id: "ig-123" }));
    if (u.endsWith("/video_reels") && init?.body instanceof URLSearchParams && init.body.get("upload_phase") === "start") return new Response(JSON.stringify({ video_id: "fb-9" }));
    if (u.includes("video-upload")) return new Response(JSON.stringify({ success: true }));
    return new Response(JSON.stringify({ success: true }));
  }) as typeof fetch;
  assert.deepEqual(await publishInstagram(story("v-ok"), path.join(media, "a.mp4"), env, fake, async () => {}), { state: "geplaatst", ref: "ig-123" });
  assert.ok(seen.some(s => s.includes("is_ai_generated=true") && s.includes("media_type=REELS")));
  assert.deepEqual(await publishFacebook(story("v-ok"), path.join(media, "a.mp4"), env, fake), { state: "geplaatst", ref: "fb-9" });
  assert.equal((await publishFacebook({ ...story("k"), line: "kids", channel: "kids" }, path.join(media, "a.mp4"), env, fake)).state, "fout");
});

test("automaat: één post per platform per tik, noodstop stopt alles, geblokkeerd wordt nooit gepost", async () => {
  await query("UPDATE youtube_videos SET test_data=false");
  const posted: string[] = [];
  const publishers = { ...PUBLISHERS };
  for (const p of ["youtube", "tiktok", "instagram", "facebook"] as const) publishers[p] = async v => { posted.push(p + ":" + v.id); return { state: "geplaatst", ref: p + "-" + v.id }; };
  const allEnv = { ...env, TIKTOK_ACCESS_TOKEN: "t" };
  await setYoutubeAutopilot({ noodstop: true }, "test");
  assert.equal((await runYoutubePublisher(new Date(), { env: allEnv, publishers, mediaDir: media })).status, "noodstop");
  await setYoutubeAutopilot({ noodstop: false }, "test");
  const run = await runYoutubePublisher(new Date(), { env: allEnv, publishers, mediaDir: media });
  assert.equal(run.results.length, 4);
  assert.ok(posted.every(p => p.endsWith(":v-ok")), "geblokkeerde video nooit gepost");
  assert.equal((await getVideo("v-ok"))!.status, "gepubliceerd");
  const again = await runYoutubePublisher(new Date(), { env: allEnv, publishers, mediaDir: media });
  assert.equal(again.results.length, 0, "niets dubbel gepost");
});

test("automaat zonder sleutels: noteert 'koppeling nodig' per platform, één keer", async () => {
  await registerVideo({ job: story("v-two"), file: "a.mp4" });
  await runYoutubePublisher(new Date(), { env: {}, mediaDir: media });
  await runYoutubePublisher(new Date(), { env: {}, mediaDir: media });
  const v = (await getVideo("v-two"))!;
  assert.equal(v.posts.length, 4);
  assert.ok(v.posts.every(p => p.state === "koppeling_nodig"));
  assert.equal(v.status, "klaar");
  assert.ok((await listVideos()).length >= 2);
});

test("productieritme: 3 per kanaal per dag, reeks en losse verhalen om de dag; stopt bij voorraad, dagplafond of geen sleutel", async () => {
  const { nextJob, VOORRAAD, PER_DAY, brusselsDay } = await import("../src/lib/youtube/production-schedule");
  const base = { enabled: true, hasKey: true, storyStock: 0, kidsStock: 0, spentToday: 0, capToday: 4_000_000, storiesToday: 0, kidsToday: 0, kidsSoFar: 9, day: 20_000 };
  assert.equal(PER_DAY, 3);
  assert.equal(nextJob(base).kind, "reeks", "even dag: een reeks van 3 delen");
  assert.equal(nextJob({ ...base, day: 20_001 }).kind, "los", "oneven dag: losse verhalen");
  assert.equal(nextJob({ ...base, day: 20_001, storiesToday: 2 }).kind, "los");
  assert.equal(nextJob({ ...base, storiesToday: 1 }).kind, "los", "reeks viel kort: losse verhalen vullen de dag aan");
  const kids = nextJob({ ...base, storiesToday: 3 });
  assert.equal(kids.kind, "kids"); assert.equal(kids.themeId, "stad-en-spoor"); assert.equal(kids.themeIndex, 1);
  assert.equal(nextJob({ ...base, storiesToday: 3, kidsToday: 3 }).reason, "dagdoel gehaald");
  assert.equal(nextJob({ ...base, storyStock: VOORRAAD }).kind, "kids", "verhaalvoorraad vol: wel nog kindervideo's");
  assert.equal(nextJob({ ...base, storyStock: VOORRAAD, kidsStock: VOORRAAD }).kind, "niets");
  assert.equal(nextJob({ ...base, spentToday: 3_800_000 }).kind, "niets");
  assert.equal(nextJob({ ...base, hasKey: false }).kind, "niets");
  assert.equal(nextJob({ ...base, enabled: false }).kind, "niets");
  assert.equal(nextJob({ ...base, spentToday: 3_000_000 }).kind, "los", "te weinig over voor een reeks: dan een los verhaal");
  assert.equal(brusselsDay(new Date("2026-12-09T23:30:00Z")) - brusselsDay(new Date("2026-12-09T22:30:00Z")), 1, "Belgische middernacht");
});

test("premisses: alleen bruikbare, nieuwe, zonder merk of franchise", async () => {
  const { cleanPremises, premisePrompt } = await import("../src/lib/youtube/production/premises");
  const used = ["A hiker finds a trail camera in the woods whose photos are dated next week."];
  const out = cleanPremises([used[0], "short", "A night baker hears knocking from inside the walk-in freezer every night at exactly 3:17.",
    "A night baker hears knocking from inside the walk-in freezer every night at exactly 3:17.", "A boy finds Paw Patrol toys that move on their own at night in the attic."], used);
  assert.deepEqual(out, ["A night baker hears knocking from inside the walk-in freezer every night at exactly 3:17."]);
  assert.match(premisePrompt(used, 8).user, /Do not repeat/);
});

test("automaat: kinderkanaal en verhaalkanaal hebben elk hun eigen tussentijd op YouTube", async () => {
  const { lastPostAt, laneOf } = await import("../src/lib/youtube/autopilot");
  const at = "2026-12-09T10:00:00.000Z";
  const rec = (id: string, line: "verhaal" | "kids") => ({ id, line, posts: [{ platform: "youtube", state: "geplaatst", at }] }) as unknown as Parameters<typeof laneOf>[0];
  const videos = [rec("s", "verhaal")];
  assert.equal(laneOf(rec("k", "kids")), "kids");
  assert.equal(lastPostAt(videos, "youtube", "hoofd"), Date.parse(at));
  assert.equal(lastPostAt(videos, "youtube", "kids"), 0, "een post op het verhaalkanaal houdt het kinderkanaal niet tegen");
  assert.equal(lastPostAt(videos, "youtube"), Date.parse(at));
});

test("automaat: tussentijd per platform spreidt de posts", async () => {
  await registerVideo({ job: story("v-three"), file: "a.mp4" });
  const posted: string[] = [];
  const publishers = { ...PUBLISHERS };
  for (const p of ["youtube", "tiktok", "instagram", "facebook"] as const) publishers[p] = async v => { posted.push(p + ":" + v.id); return { state: "geplaatst", ref: "x" }; };
  const allEnv = { ...env, TIKTOK_ACCESS_TOKEN: "t" };
  await runYoutubePublisher(new Date(), { env: allEnv, publishers, mediaDir: media });
  assert.equal(posted.length, 0, "net gepost: nog geen nieuwe post");
  await runYoutubePublisher(new Date(Date.now() + 5 * 3_600_000), { env: allEnv, publishers, mediaDir: media });
  assert.ok(posted.length >= 4, "na de tussentijd wel: " + posted.join(","));
});

test("campagnescout: echte ronde als kandidaten, geen enkele krijgt clipwerk zonder brief", async () => {
  const saved = await saveScoutRound();
  assert.equal(saved.length, SCOUT_ROUND_2026_12_08.length);
  assert.ok(saved.every(s => s.blockers.some(b => /brief nog niet gelezen/.test(b))));
  assert.equal((await allCampaigns()).length, SCOUT_ROUND_2026_12_08.length);
  assert.deepEqual(await activeCampaigns(), []);
  assert.ok(!SCOUT_ROUND_2026_12_08.some(c => /casino|stake|roobet|gok/i.test(c.description + c.streamer)));
});
