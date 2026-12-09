import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, one, closeDatabase } from "../src/lib/db";
import { ensureGrowth, getMindset } from "../src/lib/team-growth";
import { applyLeanTeam, undoLeanTeam, LEAN_ROLES, PAUSED_PROFILES } from "../src/lib/lean-team";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-lean-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL;
});
after(async () => { await closeDatabase(); });

test("lean team: six core roles under two managers, others paused with history kept, reversible", async () => {
  const before = await query<{ id: string; title: string; role: string }>("SELECT id,title,role FROM employees WHERE company_id='gevelzorg' ORDER BY id");
  await ensureGrowth(); // applies the lean team once
  const people = Object.fromEntries((await query<{ id: string; title: string; role: string; instructions: string; name: string }>("SELECT id,title,role,instructions,name FROM employees WHERE company_id='gevelzorg'")).map(p => [p.id, p]));
  assert.equal(before.length, 0, "fresh database");
  assert.equal(Object.keys(people).length, 22, "company director, 2 managers and all 19 specialists are kept");
  assert.equal(people["marketing-google-ads"].title, "Google Ads-analist");
  assert.equal(people["b2b-sales-writer"].title, "Closer · mailt en haalt deals binnen");
  assert.equal(people["b2b-sales-writer"].name, "Victor Laurent", "names and history stay");
  assert.match(people["b2b-prospector"].instructions, /KBO-register/);
  for (const id of PAUSED_PROFILES) assert.equal(people[id].role, "reserve", id);
  assert.equal(people["b2b-follow-up"].role, "support");
  const team = (department: string) => Object.values(people).filter(p => p.id.startsWith(department + "-") && p.role === "specialist" && !p.title.startsWith("Hulpfunctie")).map(p => p.id).sort();
  assert.deepEqual(team("marketing"), ["marketing-analyst", "marketing-google-ads", "marketing-meta-ads"]);
  assert.deepEqual(team("b2b"), ["b2b-company-research", "b2b-prospector", "b2b-sales-writer"]);
  assert.match((await getMindset("b2b-prospector"))!.mindset, /regio per regio/);
  // Idempotent: a second call changes nothing.
  assert.deepEqual(await applyLeanTeam(), { applied: false });
  assert.ok(await one("SELECT id FROM activities WHERE kind='team_restructured'"));
  // Undo restores titles and roles exactly.
  const { restored } = await undoLeanTeam("test-owner");
  assert.equal(restored, LEAN_ROLES.length + PAUSED_PROFILES.length);
  const back = Object.fromEntries((await query<{ id: string; title: string; role: string }>("SELECT id,title,role FROM employees WHERE company_id='gevelzorg'")).map(p => [p.id, p]));
  assert.equal(back["marketing-google-ads"].title, "Google Ads-specialist");
  assert.equal(back["b2b-crm"].role, "specialist");
});
