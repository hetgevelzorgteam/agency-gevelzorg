// Owner 30 Nov 2026: three marketing AIs for PunchSite (Facebook ads, Instagram ads, website analyst). Temporary database.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, one, closeDatabase } from "../src/lib/db";
import { ensureCommunications } from "../src/lib/communications";
import { ensureVenturesCompany } from "../src/lib/ventures-company";
import { applyCompanySplit } from "../src/lib/split-companies";
import { ensurePunchsiteMarketing, ensurePunchsiteTeam, ensureOwnerAdsDecision, auditLines, MARKETING_AI, FB_ADS, IG_ADS, ANALYST } from "../src/lib/punchsite-team";
import { punchsiteAdsBudget, setPunchsiteAdsBudget, budgetDecision } from "../src/lib/punchsite-ads-budget";
import { sectionOf } from "../src/lib/team-sections";
import { isSetupMarker } from "../scripts/hosting/reconcile-lib";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-punchsite-marketing-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
  process.env.AGENCY_COMMUNICATION_KEY = Buffer.alloc(32, 7).toString("base64");
  await ensureCommunications(); await ensureVenturesCompany("test-owner"); await applyCompanySplit("test-owner"); await ensureCommunications();
});
after(closeDatabase);

test("de drie marketing-AI's komen er eenmalig bij, onder Elias, met de harde regels in hun opdracht", async () => {
  await ensurePunchsiteTeam();
  const rows = await query<{ id: string; name: string; manager_id: string; department_id: string; instructions: string; company_id: string }>("SELECT id,name,manager_id,department_id,instructions,company_id FROM employees WHERE id = ANY($1) ORDER BY id", [[...MARKETING_AI]]);
  assert.deepEqual(rows.map(r => r.name).sort(), ["Jef Pauwels", "Mila Vermeersch", "Ward Dhondt"]);
  for (const r of rows) {
    assert.equal(r.manager_id, "ventures-online-manager"); assert.equal(r.department_id, "ventures-online");
    assert.equal(r.company_id, (await one<{ company_id: string }>("SELECT company_id FROM departments WHERE id='ventures-online'"))!.company_id);
    for (const rule of ["Koppeling nodig", "vraagt altijd eerst de eigenaar", "EUR 50", "Verzin nooit cijfers", "Geen telefoonnummer"]) assert.ok(r.instructions.includes(rule), r.id + ": " + rule);
  }
  assert.match(rows.find(r => r.id === IG_ADS)!.instructions, /Noor Peeters/);
  assert.match(rows.find(r => r.id === ANALYST)!.instructions, /zonder cookies/);
  assert.equal(await ensurePunchsiteMarketing(), false, "tweede keer verandert niets");
  assert.equal((await one<{ n: number }>("SELECT count(*)::int n FROM employees WHERE id = ANY($1)", [[...MARKETING_AI]]))!.n, 3);
  assert.ok(isSetupMarker("punchsite_marketing_v1"), "de vlag gaat mee bij het samenvoegen met online");
});

test("organigram en teamketen: sectie Marketing, geen gaten en niemand zonder werk", () => {
  for (const id of [FB_ADS, IG_ADS, ANALYST]) assert.equal(sectionOf(id), "Marketing");
  const audit = auditLines();
  assert.deepEqual(audit.gaps, []); assert.deepEqual(audit.broken, []);
  for (const name of ["Jef Pauwels", "Mila Vermeersch", "Ward Dhondt"]) assert.ok(!audit.idle.includes(name), name);
});

test("advertentiebudget (één bron, punchsite-ads-budget.ts): besluit eigenaar EUR 5 x 14 dagen, start pas bij goedkeuring, stopregel EUR 50", async () => {
  const start = await punchsiteAdsBudget();
  assert.deepEqual([start.dailyCents, start.days, start.startAt, start.stopWithoutOrderCents], [500, 14, null, 5000]);
  assert.match(start.setBy!, /eigenaar/);
  // Before startAt the automaton spends nothing, even with the decision recorded.
  assert.equal(budgetDecision({ budget: start, today: "2026-12-01", firstPaid: false, paidOrderSinceStart: false, previousMonthRevenueCents: 0, spentSinceStartCents: 0, spentThisMonthCents: 0, daysLeftInMonth: 30 }).dailyCents, 0);
  // A later change by the owner is never overwritten by the recorded decision.
  await setPunchsiteAdsBudget({ dailyCents: 200, days: 14, startAt: "2026-12-01" }, "test-owner");
  await ensurePunchsiteMarketing(); await ensureOwnerAdsDecision();
  const set = await punchsiteAdsBudget();
  assert.deepEqual([set.dailyCents, set.days, set.startAt, set.setBy], [200, 14, "2026-12-01", "test-owner"]);
  await query("UPDATE settings SET value=value||'{\"stopWithoutOrderCents\":999999}'::jsonb WHERE key='punchsite_ads_budget'");
  assert.equal((await punchsiteAdsBudget()).stopWithoutOrderCents, 5000, "de stopregel is niet via de instelling op te rekken");
});
