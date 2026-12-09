import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, one, closeDatabase } from "../src/lib/db";
import { ROUND_BRANDS, BRAND_ROUND_LIMIT_MICRO_USD, brandsForDay, planBrandInitiatives, setBrandAutonomy } from "../src/lib/brand-rounds";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-brand-rounds-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL;
});
after(async () => { await closeDatabase(); });

test("two brands a day in a fixed cycle: every brand twice in five days", () => {
  const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04"];
  const all = days.flatMap(brandsForDay);
  for (const brand of ROUND_BRANDS) assert.equal(all.filter(b => b === brand).length, 2, brand);
  assert.ok(days.every(d => new Set(brandsForDay(d)).size === 2), "two different brands per day");
});

test("brand B2B rounds: all day, round after round (owner 9 Dec), own team and CRM, B2B goal, can be paused", async () => {
  const { snapshot } = await import("../src/lib/store");
  await snapshot({ id: "u", name: "t", email: "t@example.test", role: "owner" });
  const growth = await import("../src/lib/team-growth");
  const now = new Date("2026-11-30T10:00:00Z");
  const ids = await planBrandInitiatives(now);
  assert.equal(ids.length, ROUND_BRANDS.length, "eigenaar 8 dec: elk merk zonder genoeg leads zoekt elke dag");
  const tasks = await query<{ company_id: string; agent_id: string; run_limit_micro_usd: number; title: string }>("SELECT company_id,agent_id,run_limit_micro_usd,title FROM assignments WHERE id = ANY($1::text[])", [ids]);
  assert.deepEqual(tasks.map(t => t.company_id).sort(), [...ROUND_BRANDS].sort());
  assert.ok(tasks.every(t => t.agent_id === t.company_id + "-b2b-manager" && t.run_limit_micro_usd === BRAND_ROUND_LIMIT_MICRO_USD));
  assert.ok(tasks.every(t => t.title.startsWith("Eigen initiatief B2B ")), tasks.map(t => t.title).join(" | "));
  assert.deepEqual(await planBrandInitiatives(now), [], "no second round while open");
  const manager = tasks[0].agent_id;
  const context = await growth.initiativeContext(manager);
  assert.deepEqual(context.team.map(p => p.id).sort(), [tasks[0].company_id + "-b2b-closer", tasks[0].company_id + "-b2b-prospector"]);
  assert.ok(growth.initiativePrompt(context, 2).includes("B2B eerst"));
  assert.ok(growth.initiativePrompt(context, 2).includes("niets verzenden"));
  // No ad budget for any brand (golden rule).
  assert.equal((await one<{ count: number }>("SELECT count(*)::int count FROM departments WHERE company_id = ANY($1::text[]) AND advertising_cap_cents<>0", [ROUND_BRANDS]))!.count, 0);
  await query("UPDATE assignments SET status='completed' WHERE id = ANY($1::text[])", [ids]);
  const again = await planBrandInitiatives(now);
  assert.equal(again.length, ROUND_BRANDS.length, "eigenaar 9 dec: na afloop meteen de volgende ronde, ook dezelfde dag");
  await query("UPDATE assignments SET status='completed' WHERE id = ANY($1::text[])", [again]);
  await setBrandAutonomy(false, "eigenaar");
  assert.deepEqual(await planBrandInitiatives(new Date("2026-12-01T10:00:00Z")), [], "paused by the owner");
});
