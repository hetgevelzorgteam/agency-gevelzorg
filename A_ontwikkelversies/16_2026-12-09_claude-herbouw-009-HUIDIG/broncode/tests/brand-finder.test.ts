// Owner brief 8 Dec 2026 ("leads eerst"): a brand with too few usable leads keeps its daily round, and its own prospector
// is the one who searches. Fixture data only (.test domains); no AI call, nothing sent.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { query, closeDatabase } from "../src/lib/db";
import { BRAND_LEAD_FLOOR, isBrandFinder, brandNeedsLeads } from "../src/lib/brand-rounds";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-brand-finder-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL; delete process.env.OPENAI_API_KEY;
  const { snapshot } = await import("../src/lib/store");
  await snapshot({ id: "u", name: "t", email: "t@example.test", role: "owner" });
});
after(closeDatabase);

test("alleen de eigen opspoorder van een merk in een initiatiefronde zoekt leads", () => {
  assert.equal(isBrandFinder("keukensvoordeel", "keukensvoordeel-b2b-prospector", "office_initiative"), true);
  assert.equal(isBrandFinder("keukensvoordeel", "keukensvoordeel-b2b-closer", "office_initiative"), false);
  assert.equal(isBrandFinder("keukensvoordeel", "badkamervoordeel-b2b-prospector", "office_initiative"), false, "niet voor een ander merk");
  assert.equal(isBrandFinder("keukensvoordeel", "keukensvoordeel-b2b-prospector", "commercial_department"), false);
  assert.equal(isBrandFinder("gevelzorg", "b2b-prospector", "office_initiative"), false, "GevelZorg heeft zijn eigen keten");
  assert.equal(isBrandFinder("punchsite", "punchsite-b2b-prospector", "office_initiative"), false, "PunchSite zoekt via OSM");
});

test("merk met te weinig bruikbare leads heeft altijd werk; daarboven telt de gewone inputcontrole", async () => {
  assert.equal(await brandNeedsLeads("keukensvoordeel-b2b-manager", "keukensvoordeel"), true, "leeg CRM");
  assert.equal(await brandNeedsLeads("keukensvoordeel-marketing-manager", "keukensvoordeel"), false, "alleen de B2B-manager");
  assert.equal(await brandNeedsLeads("b2b-manager", "gevelzorg"), false);
  for (let i = 0; i < BRAND_LEAD_FLOOR; i++)
    await query("INSERT INTO leads(id,company_id,name,website,canonical_domain,contact_email,status) VALUES($1,'keukensvoordeel',$2,$3,$4,$5,'researched')",
      [randomUUID(), "Fixture " + i, "https://f" + i + ".test", "f" + i + ".test", "info@f" + i + ".test"]);
  assert.equal(await brandNeedsLeads("keukensvoordeel-b2b-manager", "keukensvoordeel"), false, "genoeg leads met adres");
});

test("ronde zonder nieuwe input wordt niet overgeslagen zolang het merk leads mist", async () => {
  const growth = await import("../src/lib/team-growth");
  const day1 = new Date("2026-12-07T10:00:00Z"), day2 = new Date("2026-12-08T10:00:00Z"), day3 = new Date("2026-12-09T10:00:00Z");
  const manager = "badkamervoordeel-b2b-manager";
  const first = await growth.createInitiative(manager, "automatisch", "test", day1, 300_000);
  assert.ok(first, "eerste ronde");
  await query("UPDATE assignments SET status='completed' WHERE id=$1 OR parent_id=$1", [first]);
  const second = await growth.createInitiative(manager, "automatisch", "test", day2, 300_000);
  assert.ok(second, "geen nieuwe input, maar 0 leads: toch een ronde");
  await query("UPDATE assignments SET status='completed' WHERE id=$1 OR parent_id=$1", [second]);
  for (let i = 0; i < BRAND_LEAD_FLOOR; i++)
    await query("INSERT INTO leads(id,company_id,name,website,canonical_domain,contact_email,status) VALUES($1,'badkamervoordeel',$2,$3,$4,$5,'researched')",
      [randomUUID(), "Bad " + i, "https://b" + i + ".test", "b" + i + ".test", "info@b" + i + ".test"]);
  await growth.createInitiative(manager, "automatisch", "test", day3, 300_000);
  const day4 = await growth.createInitiative(manager, "automatisch", "test", new Date("2026-12-10T10:00:00Z"), 300_000).catch(() => "fout");
  assert.notEqual(day4, "fout", "met genoeg leads geldt weer de gewone regel, zonder fout");
});
