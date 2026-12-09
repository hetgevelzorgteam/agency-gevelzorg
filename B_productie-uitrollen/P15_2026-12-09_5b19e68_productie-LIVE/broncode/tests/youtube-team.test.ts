import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { closeDatabase, query } from "../src/lib/db";
import { ensureSeed } from "../src/lib/seed";
import { ensureVenturesCompany } from "../src/lib/ventures-company";
import { applyCompanySplit, applyVenturesRetirement } from "../src/lib/split-companies";
import { ensureYoutubeStaff, YOUTUBE_STAFF } from "../src/lib/youtube/team";
import { CORE_TEAMS, auditTeam, inRounds, type Person } from "../src/lib/team-roles";

before(async () => {
  const root = await mkdtemp(path.join(tmpdir(), "agency-ytteam-"));
  process.env.AGENCY_DATA_DIR = path.join(root, "postgres"); process.env.DATABASE_URL = "";
  await ensureSeed();
  await ensureVenturesCompany("test"); await applyCompanySplit("test"); await applyVenturesRetirement("test");
});
after(async () => { await closeDatabase(); });

test("YouTube-team: drie zichtbare medewerkers, eenmalig, zonder AI-rondes, keten zonder gaten", async () => {
  assert.equal(await ensureYoutubeStaff("test"), true);
  assert.equal(await ensureYoutubeStaff("test"), false, "eenmalig");
  const staff = await query<{ id: string; company_id: string; department_id: string; role: string }>("SELECT id,company_id,department_id,role FROM employees WHERE id LIKE 'youtube-%' ORDER BY id");
  assert.deepEqual(staff.map(s => s.id), YOUTUBE_STAFF.map(s => s.id).sort());
  assert.ok(staff.every(s => s.company_id === "youtube" && s.department_id === "ventures-media" && s.role === "specialist"));
  assert.ok(YOUTUBE_STAFF.every(s => !inRounds(s.id)), "vaste taak: geen extra AI-werk uit managerrondes");
  const people = await query<Person>("SELECT id,role,department_id FROM employees");
  const map = CORE_TEAMS.find(t => t.team === "YouTube")!;
  const audit = auditTeam(map, people);
  assert.deepEqual([audit.gaps, audit.doubles, audit.orderErrors, audit.brokenHandoffs], [[], [], [], []]);
  assert.equal(audit.chain.length, 6);
});
