import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, one, closeDatabase } from "../src/lib/db";
import { BRANDS, ensureBrandCompanies, applyBrandFocus, ensureLaterBrands, releaseBrands } from "../src/lib/brands";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-brands-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL;
});
after(async () => { await closeDatabase(); });

test("four Voordeel brands become companies with a lean team, no ad budget, created once", async () => {
  const { snapshot } = await import("../src/lib/store");
  const snap = await snapshot({ id: "u", name: "t", email: "t@example.test", role: "owner" });
  for (const b of BRANDS) {
    assert.ok(snap.companies.some(c => c.id === b.id && c.name === b.name), b.id);
    const team = snap.employees.filter(e => e.company_id === b.id);
    assert.equal(team.length, 9, b.id + ": all 9 profiles kept (history), active or paused");
    assert.ok(team.find(e => e.title.startsWith("Closer"))!.instructions.includes(b.domain));
    {
      // Owner 28 Nov: all brands in the agency, "net genoeg": 6 active, social/website/research paused (history kept).
      const active = team.filter(e => e.role !== "reserve");
      assert.equal(active.length, 6, b.id);
      assert.deepEqual(team.filter(e => e.role === "reserve").map(e => e.id).sort(), [b.id + "-b2b-research", b.id + "-marketing-social", b.id + "-marketing-website"]);
      assert.ok(active.every(e => e.role !== "reserve" && ["company_director", "manager", "specialist"].includes(e.role)), "roles restored");
      assert.equal(team.find(e => e.id === b.id + "-marketing-google-ads")!.title, "Marketeer · Google Ads, social media en website");
      const dir = team.find(e => e.role === "company_director")!;
      assert.equal(dir.manager_id, "director");
      assert.ok(team.filter(e => e.role === "manager").every(e => e.manager_id === dir.id));
      if (b.id !== "keukensvoordeel") assert.ok(team.find(e => e.title.startsWith("Closer"))!.instructions.includes("Vrijgegeven door de eigenaar op 28 november 2026"), b.id + " carries its release rules");
    }
  }
  const caps = await query<{ advertising_cap_cents: number }>("SELECT advertising_cap_cents FROM departments WHERE company_id = ANY($1::text[])", [BRANDS.map(b => b.id)]);
  assert.equal(caps.length, 8); assert.ok(caps.every(c => c.advertising_cap_cents === 0), "no ad budget without owner decision");
  assert.equal(new Set(snap.employees.map(e => e.name)).size, snap.employees.length, "every AI employee has a distinct name");
  // GevelZorg untouched and the step runs once.
  assert.ok(snap.employees.some(e => e.id === "b2b-sales-writer"));
  assert.deepEqual(await ensureBrandCompanies(), { created: 0 });
  assert.deepEqual(await applyBrandFocus(), { applied: false }, "focus applied once");
  // Ramen & Deuren: the real range only, no wood or full aluminium, no showroom; released once.
  const ramen = snap.employees.find(e => e.id === "ramen-en-deurenvoordeel-b2b-closer")!;
  assert.ok(ramen.instructions.includes("geen houten of volledig aluminium ramen en geen showroom"));
  assert.ok(!snap.companies.find(c => c.id === "ramen-en-deurenvoordeel")!.description.includes("hout"));
  assert.deepEqual(await releaseBrands(), { released: [] });
  assert.equal((await one<{ count: number }>("SELECT count(*)::int count FROM activities WHERE kind='companies_created' AND company_id IS NULL"))!.count, 1);
});

test("SteigerDirect joins later with six active roles, its own prices, created once", async () => {
  const { snapshot } = await import("../src/lib/store");
  const snap = await snapshot({ id: "u", name: "t", email: "t@example.test", role: "owner" });
  assert.ok(snap.companies.some(c => c.id === "steigerdirect" && c.name === "SteigerDirect"));
  const team = snap.employees.filter(e => e.company_id === "steigerdirect");
  assert.equal(team.length, 6); assert.ok(team.every(e => e.role !== "reserve"));
  assert.deepEqual(team.map(e => e.id).sort(), ["steigerdirect-b2b-closer", "steigerdirect-b2b-manager", "steigerdirect-b2b-prospector", "steigerdirect-director", "steigerdirect-marketing-google-ads", "steigerdirect-marketing-manager"]);
  const dir = team.find(e => e.role === "company_director")!;
  assert.equal(dir.manager_id, "director");
  assert.ok(team.filter(e => e.role === "manager").every(e => e.manager_id === dir.id));
  const closer = team.find(e => e.title.startsWith("Closer"))!;
  assert.ok(closer.instructions.includes("steigerdirect.be") && closer.instructions.includes("€2.400 per 100 m²"));
  assert.ok(!closer.instructions.includes("projectontwikkelaars, vastgoedbeheerders"), "steiger audience, not the renovation default");
  const caps = await query<{ advertising_cap_cents: number }>("SELECT advertising_cap_cents FROM departments WHERE company_id='steigerdirect'");
  assert.equal(caps.length, 2); assert.ok(caps.every(c => c.advertising_cap_cents === 0));
  assert.equal(new Set(snap.employees.map(e => e.name)).size, snap.employees.length, "names stay distinct");
  assert.ok(closer.instructions.includes("prijsvraag voor een pakket"), "steiger closer keeps its own ask");
  // Pleisterwerken: working name, six roles, no outward use of the unapproved name, coordinated with GevelZorg.
  const pleister = snap.employees.filter(e => e.company_id === "pleisterwerken");
  assert.equal(pleister.length, 6); assert.ok(pleister.every(e => e.role !== "reserve"));
  assert.ok(pleister.every(e => e.instructions.includes("stem elke gevelaanvraag af met GevelZorg")));
  assert.ok(!pleister.find(e => e.title.startsWith("Closer"))!.instructions.includes("prijsvraag voor een pakket"));
  assert.deepEqual(await ensureLaterBrands(), { created: [] });
  assert.equal((await one<{ count: number }>("SELECT count(*)::int count FROM activities WHERE kind='companies_created' AND company_id='steigerdirect'"))!.count, 1);
});
