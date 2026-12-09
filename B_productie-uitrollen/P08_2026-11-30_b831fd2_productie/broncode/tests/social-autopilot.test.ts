// Facebook- en advertentie-automaat PunchSite (eigenaar 30 nov 2026). Nagemaakte Meta, geen echte publicatie of uitgave.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { existsSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase } from "../src/lib/db";
import { PUNCHSITE_POSTS, contentProblems } from "../src/lib/punchsite-content";
import { brussels, openSlots, nextContent, runSocialAutopilot, setAutopilot } from "../src/lib/social-autopilot";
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
  const calls: string[] = [];
  const f = (async (url: string, init?: RequestInit) => {
    const u = new URL(url), p = init?.method === "POST" ? new URLSearchParams(String(init.body)) : u.searchParams;
    assert.ok(!url.includes("test-token") || init?.method !== "POST", "sleutel nooit in de URL van een POST");
    calls.push((init?.method || "GET") + " " + u.pathname);
    const json = (v: unknown) => new Response(JSON.stringify(v), { status: 200 });
    if (u.pathname.endsWith("/scheduled_posts")) return json({ data: posts.map(x => ({ id: x.id, message: x.message, scheduled_publish_time: x.at })) });
    if (u.pathname.endsWith("/videos") && init?.method !== "POST") return json({ data: videos.map(v => ({ id: v.id, description: v.description, scheduled_publish_time: v.at, published: false })) });
    if (u.pathname.endsWith("/videos")) { const id = "v" + videos.length; videos.push({ id, description: p.get("description")!, at: Number(p.get("scheduled_publish_time")) }); assert.match(p.get("file_url")!, /^https:\/\/media\.test\/punchsite-media\/.+\.mp4$/); return json({ id }); }
    if (u.pathname.endsWith("/feed")) { const id = "p" + posts.length; posts.push({ id, message: p.get("message")!, at: Number(p.get("scheduled_publish_time")) }); return json({ id }); }
    if (u.pathname.endsWith("/insights")) return json({ data: [{ spend: "0" }] });
    return json({ id: "x", success: true });
  }) as typeof fetch;
  return { f, posts, videos, calls };
}

test("bibliotheek: 29 berichten, geen telefoon, factuur, adres of ondernemingsnaam", () => {
  assert.equal(PUNCHSITE_POSTS.length, 29);
  for (const p of PUNCHSITE_POSTS) assert.deepEqual(contentProblems(p.text), [], p.key);
  assert.equal(new Set(PUNCHSITE_POSTS.map(p => p.key)).size, 29);
  assert.match(contentProblems("Bel +32 470 98 70 76").join(), /telefoon/);
  assert.match(contentProblems("Betalen na de factuur").join(), /factuur/);
  assert.match(contentProblems("Gevelzorg bv").join(), /ondernemingsnaam/);
  assert.match(contentProblems("Nu €150").join(), /prijs/);
  assert.match(contentProblems("Film voor €99").join(), /prijs/, "oude filmprijs");
  // Elke video uit de rij bestaat in public/punchsite-media.
  for (const p of PUNCHSITE_POSTS.filter(p => p.media)) assert.ok(existsSync(path.join("public", "punchsite-media", p.media!)), p.media!);
  assert.match(contentProblems("Pakketten:\n- Basic").join(), /streepje/);
});

test("Brusselse tijd en vrije momenten", () => {
  assert.equal(brussels("2026-12-01", 600).toISOString(), "2026-12-01T09:00:00.000Z");
  assert.equal(brussels("2026-07-01", 1170).toISOString(), "2026-07-01T17:30:00.000Z");
  const now = new Date("2026-11-30T20:00:00Z");
  const manual = [{ ref: "post:1", text: "handmatig", at: brussels("2026-12-01", 1170) }];
  const slots = openSlots(now, manual, new Set(["2026-12-02:1000"]));
  assert.ok(!slots.some(s => s.slot === "2026-11-30:1930"), "verleden moment overgeslagen");
  assert.ok(!slots.some(s => s.slot === "2026-12-01:1930"), "handmatig geplande post respecteerd");
  assert.ok(!slots.some(s => s.slot === "2026-12-02:1000"), "al gedaan");
  assert.ok(slots.some(s => s.slot === "2026-12-01:1000"));
  assert.equal(nextContent(0, "fb01")!.key, "fb02");
});

test("automaat doet niets zonder schakelaar of sleutel", async () => {
  assert.equal((await runSocialAutopilot(new Date(), { cfg, force: true })).status, "uit");
  await setAutopilot(true, "eigenaar-test");
  assert.equal((await runSocialAutopilot(new Date(), { cfg: null, force: true })).status, "koppeling_nodig");
});

test("plant 2 berichten per dag, 3 dagen vooruit, nooit dubbel", async () => {
  const now = new Date("2026-11-30T20:00:00Z");
  const meta = fakeMeta([{ at: brussels("2026-12-01", 1170), text: "handmatig gepland" }]);
  const r = await runSocialAutopilot(now, { cfg, fetcher: meta.f, mediaBase: "https://media.test", force: true });
  assert.equal(r.status, "klaar");
  const planned = (r as { results: { slot: string; ref?: string }[] }).results;
  assert.equal(planned.length, 5, "1 dec 10.00, 2 en 3 dec telkens 10.00 en 19.30 (1 dec 19.30 was al bezet)");
  assert.ok(planned.every(p => p.ref));
  assert.equal(meta.videos.length + meta.posts.length - 1, 5);
  for (const v of meta.videos) assert.match(v.description, /utm_source=facebook/);
  const again = await runSocialAutopilot(now, { cfg, fetcher: meta.f, mediaBase: "https://media.test", force: true });
  assert.equal((again as { results: unknown[] }).results.length, 0, "tweede ronde plant niets extra");
  const throttled = await runSocialAutopilot(new Date(now.getTime() + 10 * 60000), { cfg, fetcher: meta.f, mediaBase: "https://media.test" });
  assert.equal(throttled.status, "net_gedaan");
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
