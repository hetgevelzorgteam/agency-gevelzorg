// Facebook- en advertentie-automaat PunchSite (eigenaar 30 nov 2026). Nagemaakte Meta, geen echte publicatie of uitgave.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase } from "../src/lib/db";
import { PUNCHSITE_POSTS, contentProblems } from "../src/lib/punchsite-content";
import { brussels, openSlots, nextContent, instagramCaption, runSocialAutopilot, setAutopilot, autopilotSetting, mediaBase } from "../src/lib/social-autopilot";
import { allowedMonthlyCents, runAdsAutopilot, setAdsAutopilot } from "../src/lib/meta-ads-autopilot";
import { budgetDecision } from "../src/lib/punchsite-ads-budget";
import type { MetaConfig } from "../src/lib/meta-graph";
import { ensureVenturesCompany } from "../src/lib/ventures-company";
import { applyCompanySplit } from "../src/lib/split-companies";
import { ensureCommunications } from "../src/lib/communications";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-autopilot-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
  await ensureCommunications(); await ensureVenturesCompany("test-owner"); await applyCompanySplit("test-owner");
});
after(closeDatabase);
const cfg: MetaConfig = { pageId: "1560847593771207", token: "test-token", version: "v27.0" };

/** Nagemaakte Graph API: bewaart geplande berichten en video's, telt oproepen. */
function fakeMeta(existing: { at: Date; text: string }[] = []) {
  const posts: { id: string; message: string; at: number }[] = existing.map((e, i) => ({ id: "m" + i, message: e.text, at: e.at.getTime() / 1000 }));
  const videos: { id: string; description: string; at: number }[] = [];
  const photos: { id: string; caption: string; url: string }[] = [], ig: { container: string; params: Record<string, string> }[] = [], igPublished: string[] = [];
  const calls: string[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    const u = new URL(url), p = init?.method === "POST" ? new URLSearchParams(String(init.body)) : u.searchParams;
    assert.ok(!url.includes("test-token") || init?.method !== "POST", "sleutel nooit in de URL van een POST");
    calls.push((init?.method || "GET") + " " + u.pathname);
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200 });
    if (u.pathname.endsWith("/scheduled_posts")) return json({ data: posts.map(x => ({ id: x.id, message: x.message, scheduled_publish_time: x.at })) });
    if (u.pathname.endsWith("/videos") && init?.method !== "POST") return json({ data: videos.map(v => ({ id: v.id, description: v.description, scheduled_publish_time: v.at, published: false })) });
    if (u.pathname.endsWith("/videos")) { const id = "v" + videos.length; videos.push({ id, description: p.get("description")!, at: Number(p.get("scheduled_publish_time")) }); assert.match(p.get("file_url")!, /^https:\/\/media\.test\/[^/]+\.mp4$/); return json({ id }); }
    if (u.pathname.endsWith("/photos")) { const id = "f" + photos.length; photos.push({ id, caption: p.get("caption")!, url: p.get("url")! }); posts.push({ id, message: p.get("caption")!, at: Number(p.get("scheduled_publish_time")) }); return json({ id, post_id: "page_" + id }); }
    if (u.pathname.endsWith("/17841/media")) { const container = "c" + ig.length; ig.push({ container, params: Object.fromEntries(p) }); return json({ id: container }); }
    if (/\/c\d+$/.test(u.pathname)) return json({ status_code: "FINISHED", id: u.pathname.split("/").pop() });
    if (u.pathname.endsWith("/17841/media_publish")) { igPublished.push(p.get("creation_id")!); return json({ id: "igm" + igPublished.length }); }
    if (u.pathname.endsWith("/feed")) { const id = "p" + posts.length; posts.push({ id, message: p.get("message")!, at: Number(p.get("scheduled_publish_time")) }); return json({ id }); }
    if (u.pathname.endsWith("/insights")) return json({ data: [{ spend: "0" }] });
    return json({ id: "x", success: true });
  }) as typeof fetch;
  return { f, posts, videos, photos, ig, igPublished, calls };
}

test("bibliotheek: 134 berichten, geen telefoon, factuur, adres of ondernemingsnaam", () => {
  assert.equal(PUNCHSITE_POSTS.length, 134);
  for (const p of PUNCHSITE_POSTS) assert.deepEqual(contentProblems(p.text), [], p.key);
  for (const p of PUNCHSITE_POSTS.filter(p => p.media)) assert.deepEqual(contentProblems(instagramCaption(p)), [], "Instagram " + p.key);
  assert.equal(new Set(PUNCHSITE_POSTS.map(p => p.key)).size, 134);
  assert.deepEqual(PUNCHSITE_POSTS.filter(p => p.hold).map(p => p.key), [], "niets meer op hold (b53 tot b57 opnieuw gemaakt zonder prijs)");
  for (const k of ["b53", "b54", "b55", "b56", "b57"]) { const p = PUNCHSITE_POSTS.find(x => x.key === k)!; assert.ok(!/€|\d{3}/.test(p.text), k + ": maatwerk zonder prijs"); assert.ok(p.link.endsWith("/aanvraag"), k + ": naar /aanvraag"); }
  for (const p of PUNCHSITE_POSTS.filter(p => /eigen merk/i.test(p.text))) assert.match(p.text, /Voorbeeld: (eigen merk|twee eigen merken)/, p.key);
  assert.ok(PUNCHSITE_POSTS.filter(p => p.media && !p.media.endsWith(".mp4")).every(p => p.media!.endsWith(".jpg")), "Instagram neemt alleen JPEG");
  assert.match(contentProblems("Bel +32 470 98 70 76").join(), /telefoon/);
  assert.match(contentProblems("Betalen na de factuur").join(), /factuur/);
  assert.match(contentProblems("Gevelzorg bv").join(), /ondernemingsnaam/);
  assert.match(contentProblems("Nu €150").join(), /prijs/);
  assert.match(contentProblems("Film voor €99").join(), /prijs/, "oude filmprijs");
  assert.deepEqual(contentProblems("Spoed voor €39 excl. btw"), [], "spoed en Google Bedrijfsprofiel staan op de site");
  assert.match(contentProblems("Extra pagina €19").join(), /prijs/);
  // Elk beeld en elke video uit de rij bestaat in de map van het media-project (niet in git; op deze pc nagekeken).
  const mediaDir = process.env.PUNCHSITE_MEDIA_DIR || "C:/Users/delil/Documents/ChatGPT/punchsite-media";
  if (existsSync(mediaDir)) for (const p of PUNCHSITE_POSTS.filter(p => p.media)) assert.ok(existsSync(path.join(mediaDir, p.media!)), p.media!);
  assert.match(contentProblems("Pakketten:\n- Basic").join(), /streepje/);
});

test("Brusselse tijd en vrije momenten", () => {
  assert.equal(brussels("2026-12-01", 600).toISOString(), "2026-12-01T09:00:00.000Z");
  assert.equal(brussels("2026-07-01", 1170).toISOString(), "2026-07-01T17:30:00.000Z");
  const now = new Date("2026-11-30T20:00:00Z");
  const manual = [{ ref: "post:1", text: "handmatig", at: brussels("2026-12-01", 1170) }];
  const slots = openSlots(now, manual, new Set(["2026-12-02:0930"]));
  assert.ok(!slots.some(s => s.slot === "2026-11-30:1930"), "verleden moment overgeslagen");
  assert.ok(!slots.some(s => s.slot === "2026-12-01:1930"), "handmatig geplande post respecteerd");
  assert.ok(!slots.some(s => s.slot === "2026-12-02:0930"), "al gedaan");
  assert.ok(slots.some(s => s.slot === "2026-12-01:0930" && s.pool === "beeld"));
  assert.ok(slots.some(s => s.slot === "2026-12-01:1300" && s.pool === "video"));
  assert.equal(nextContent(0, "b01")!.key, "b14");
  assert.equal(nextContent(0, null, PUNCHSITE_POSTS, "beeld")!.key, "f-bouw-1");
  assert.equal(nextContent(0, null, PUNCHSITE_POSTS, "video")!.key, "b01", "reeks 4 vooraan");
  assert.ok(!PUNCHSITE_POSTS.map((_, i) => nextContent(i, null, PUNCHSITE_POSTS, "beeld")!).some(p => p.hold), "hold nooit in de rij");
  assert.match(instagramCaption(PUNCHSITE_POSTS.find(p => p.key === "fb01")!), /punchsite\.be\/bestellen[\s\S]*#zelfstandige/);
});

test("automaat doet niets zonder schakelaar of sleutel", async () => {
  assert.equal((await runSocialAutopilot(new Date(), { cfg, force: true })).status, "uit");
  assert.equal((await autopilotSetting({ PUNCHSITE_SOCIAL_AUTOPILOT: "aan" })).enabled, true, "serverinstelling van de eigenaar");
  assert.equal((await autopilotSetting({})).enabled, false);
  await setAutopilot(true, "eigenaar-test");
  assert.equal((await runSocialAutopilot(new Date(), { cfg: null, force: true })).status, "koppeling_nodig");
  delete process.env.PUNCHSITE_MEDIA_BASE;
  assert.equal((await runSocialAutopilot(new Date(), { cfg, force: true })).status, "media_nodig", "zonder media-project geen posts");
  assert.equal(mediaBase("https://punchsite-media.vercel.app/"), "https://punchsite-media.vercel.app");
  assert.equal(mediaBase("http://onveilig.test"), null);
});

test("plant 3 berichten per dag, 3 dagen vooruit, nooit dubbel; Instagram op het moment zelf", async () => {
  const now = new Date("2026-11-30T20:00:00Z");
  const meta = fakeMeta([{ at: brussels("2026-12-01", 1170), text: "handmatig gepland" }]);
  const deps = { cfg, fetcher: meta.f, mediaBase: "https://media.test", igUserId: "17841" };
  const r = await runSocialAutopilot(now, { ...deps, force: true });
  assert.equal(r.status, "klaar");
  const planned = (r as { results: { slot: string; key: string; ref?: string }[] }).results;
  assert.equal(planned.length, 8, "1 dec 09.30 en 13.00 (19.30 was al bezet), 2 en 3 dec telkens 09.30, 13.00 en 19.30");
  assert.ok(planned.every(p => p.ref));
  assert.equal(meta.videos.length, 5, "13.00 en 19.30: video");
  assert.equal(meta.posts.length - 1, 3, "09.30: beeld of link (foto's staan bij Meta ook als bericht)");
  for (const v of meta.videos) assert.match(v.description, /utm_source=facebook/);
  for (const p of meta.photos) assert.match(p.url, /^https:\/\/media\.test\/[^/]+\.jpg$/);
  const again = await runSocialAutopilot(now, { ...deps, force: true });
  assert.equal((again as { results: unknown[] }).results.length, 0, "tweede ronde plant niets extra");
  const throttled = await runSocialAutopilot(new Date(now.getTime() + 10 * 60000), deps);
  assert.equal(throttled.status, "net_gedaan");
  assert.equal(meta.ig.length, 0, "nog niets op Instagram vóór het moment");

  // 1 dec 12.20: de foto van 09.30 gaat op Instagram (eerste tik na het moment).
  type Ig = { instagram: { slot: string; state: string; ref?: string }[] };
  const at1310 = new Date(brussels("2026-12-01", 790));
  const noon = await runSocialAutopilot(new Date(at1310.getTime() - 50 * 60000), { ...deps, force: true });
  assert.equal(planned.find(p => p.slot === "2026-12-01:0930")!.key, "f-bouw-1", "beeldenrij start met een foto");
  assert.deepEqual((noon as Ig).instagram.map(x => x.slot + " " + x.state), ["2026-12-01:0930 geplaatst"]);
  // 13.10: de video van 13.00 gaat op Instagram, ook al remt de uurronde (net_gedaan).
  const due = await runSocialAutopilot(at1310, deps);
  assert.equal(due.status, "net_gedaan");
  assert.deepEqual((due as Ig).instagram.map(x => x.slot + " " + x.state), ["2026-12-01:1300 geplaatst"]);
  const photo = meta.ig.find(c => c.params.image_url)!;
  assert.match(photo.params.image_url, /sector-bouw-1\.jpg$/);
  const reel = meta.ig.find(c => c.params.media_type === "REELS")!;
  assert.match(reel.params.video_url, /\.mp4$/);
  assert.match(reel.params.caption, /punchsite\.be/);
  assert.equal(meta.igPublished.length, 2);
  const twice = await runSocialAutopilot(new Date(at1310.getTime() + 60000), deps);
  assert.equal((twice as { instagram: unknown[] }).instagram.length, 0, "nooit twee keer op Instagram");
});

test("advertentiebudget: Meta-test van de eigenaar, daarna de verdienregel", async () => {
  assert.equal(allowedMonthlyCents(false, 100_000), 0);
  assert.equal(allowedMonthlyCents(true, 17_500), 8_750);
  assert.equal(allowedMonthlyCents(true, 100_000), 15_000);
  const test5 = { dailyCents: 500, days: 14, startAt: "2026-12-01", stopWithoutOrderCents: 5_000 };
  const base = { budget: test5, today: "2026-12-03", firstPaid: false, paidOrderSinceStart: false, previousMonthRevenueCents: 0, spentSinceStartCents: 1_000, spentThisMonthCents: 1_000, daysLeftInMonth: 29 };
  assert.deepEqual(budgetDecision(base), { mode: "test", dailyCents: 500, capCents: 7_000, reason: "test loopt" }, "test loopt ook vóór de eerste bestelling");
  assert.equal(budgetDecision({ ...base, spentSinceStartCents: 5_000 }).dailyCents, 0, "€50 zonder bestelling: pauze");
  assert.match(budgetDecision({ ...base, spentSinceStartCents: 5_000 }).reason, /stopregel/);
  assert.equal(budgetDecision({ ...base, spentSinceStartCents: 5_000, paidOrderSinceStart: true }).dailyCents, 500, "met bestelling loopt de test door");
  assert.equal(budgetDecision({ ...base, spentSinceStartCents: 6_500, paidOrderSinceStart: true }).dailyCents, 285, "laatste euro's: rekening met 75% overschrijding");
  assert.equal(budgetDecision({ ...base, spentSinceStartCents: 6_900, paidOrderSinceStart: true }).dailyCents, 0, "maximum €70 bereikt");
  assert.equal(budgetDecision({ ...base, today: "2026-11-30" }).mode, "regel", "voor de start geldt de verdienregel");
  assert.equal(budgetDecision({ ...base, today: "2026-12-15" }).mode, "regel", "na 14 dagen geldt de verdienregel");
  assert.equal(budgetDecision({ ...base, today: "2026-12-15" }).dailyCents, 0, "zonder bestelling: €0");
  assert.equal(budgetDecision({ ...base, today: "2026-12-15", firstPaid: true, previousMonthRevenueCents: 100_000, spentThisMonthCents: 0, daysLeftInMonth: 17 }).dailyCents, 504);
  assert.equal(budgetDecision({ ...base, budget: { ...test5, dailyCents: 0 } }).mode, "regel", "zonder ja van de eigenaar geen test");
  assert.equal((await runAdsAutopilot(new Date(), { cfg, force: true })).status, "uit");
  await setAdsAutopilot(true, "eigenaar-test");
  const meta = fakeMeta();
  const r = await runAdsAutopilot(new Date(), { cfg, fetcher: meta.f, firstPaid: false, revenue: 0, force: true });
  assert.equal(r.status, "gepauzeerd_geen_budget");
  assert.ok(meta.calls.some(c => c.startsWith("POST") && c.endsWith("/120254328794050514")), "campagne op pauze gezet");
  assert.ok(!meta.calls.some(c => c.includes("/ads")), "geen advertenties zonder budget");
});
