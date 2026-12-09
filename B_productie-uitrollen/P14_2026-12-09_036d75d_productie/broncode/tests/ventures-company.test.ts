import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { query, one, closeDatabase } from "../src/lib/db";
import { VENTURES_COMPANY, VENTURES_MANAGERS, ensureVenturesCompany, applyVenturesDecisions, applyVenturesBrands, venturesAutonomy, venturesManagerForDay, planVenturesInitiative, setVenturesAutonomy } from "../src/lib/ventures-company";

before(async () => {
  process.env.AGENCY_DATA_DIR = path.join(await mkdtemp(path.join(tmpdir(), "agency-ventures-company-")), "postgres");
  delete process.env.DATABASE_URL; delete process.env.VERCEL;
});
after(async () => { await closeDatabase(); });

test("Ventures joins the agency once: director, controller, four teams, IronDeal and PunchSite, no dropshipping", async () => {
  const { snapshot } = await import("../src/lib/store");
  const snap = await snapshot({ id: "u", name: "t", email: "t@example.test", role: "owner" });
  // Owner 30 Nov 2026: De Lille Ventures is no company card any more; it stays in the database with its history.
  assert.ok(!snap.companies.some(c => c.id === VENTURES_COMPANY)); assert.ok(await one("SELECT id FROM companies WHERE id=$1", [VENTURES_COMPANY]));
  // Since 29 Nov 2026 PunchSite and IronDeal are companies of their own (split-companies.ts); the roster is the same people.
  const family = [VENTURES_COMPANY, "punchsite", "irondeal", "youtube", "gedeelde-diensten"];
  const team = snap.employees.filter(e => family.includes(e.company_id || ""));
  assert.equal(team.length, 14);
  assert.ok(!team.some(e => e.department_id === "ventures-market"), "dropshipping removed by the owner (28 Nov)");
  const dir = team.find(e => e.id === "ventures-director")!; assert.equal(dir.role, "reserve", "no team left after 30 Nov: paused, not deleted");
  assert.equal(dir.manager_id, "director");
  const managers = team.filter(e => e.role === "manager");
  assert.deepEqual(managers.map(e => e.id).sort(), [...VENTURES_MANAGERS].sort());
  assert.ok(managers.every(e => e.manager_id === "director"), "every former Ventures lead reports to the head director");
  const size = (dep: string) => team.filter(e => e.department_id === dep && e.role === "specialist").length;
  assert.deepEqual([size("ventures-trading"), size("ventures-online"), size("ventures-media"), size("ventures-sales")], [3, 3, 1, 1], "IronDeal and PunchSite get the extra roles");
  for (const name of ["Simon Bekaert", "Jules Bekaert", "Jules Goossens", "Noor Peeters"]) assert.ok(team.some(e => e.name === name), name);
  // Owner 28 Nov: public brands IronDeal and PunchSite; never 'De Lille' as public brand of a team.
  const departments = await query<{ id: string; name: string }>("SELECT id,name FROM departments WHERE company_id=ANY($1::text[])", [family]);
  assert.equal(departments.find(d => d.id === "ventures-trading")!.name, "IronDeal · Handel tussen landen");
  assert.equal(departments.find(d => d.id === "ventures-online")!.name, "PunchSite · Websites en teksten");
  assert.ok(team.every(e => !/De Lille (Online|International Trading)/.test(e.instructions)));
  assert.ok(team.every(e => e.instructions.includes("nooit 'De Lille'")));
  assert.deepEqual(await applyVenturesBrands(), { applied: false }, "brand update runs once");
  // Owner 28 Nov (late): IronDeal brokers any B2B surplus or demand; regulated goods are always flagged, never promised.
  const trader = team.find(e => e.id === "ventures-trading-manager")!;
  assert.ok(trader.instructions.includes("elke onderneming die iets zoekt of van iets af wil"));
  assert.ok(trader.instructions.includes("regelgeving controleren (FAVV/CE/invoer)"));
  assert.ok(trader.instructions.includes("beloof nooit dat iets legaal"));
  // Hard rules travel with every profile; trade never pays itself; YouTube never copies.
  assert.ok(team.every(e => e.instructions.includes("niets verzenden, publiceren, kopen, betalen")));
  assert.ok(team.find(e => e.id === "ventures-trading-manager")!.instructions.includes("bankapp"));
  assert.ok(team.find(e => e.id === "ventures-media-executor")!.instructions.includes("Nooit video's van anderen kopiëren"));
  const caps = await query<{ advertising_cap_cents: number }>("SELECT advertising_cap_cents FROM departments WHERE company_id=ANY($1::text[])", [family]);
  assert.equal(caps.length, 5); assert.ok(caps.every(c => c.advertising_cap_cents === 0), "no ad budget without owner decision");
  assert.equal(new Set(snap.employees.map(e => e.name)).size, snap.employees.length, "every AI employee has a distinct name");
  assert.deepEqual(await ensureVenturesCompany(), { created: false }, "created once");
  // The separate Ventures schema is untouched by this step.
  assert.equal((await one<{ count: number }>("SELECT count(*)::int count FROM activities WHERE kind='companies_created' AND company_id=$1", [VENTURES_COMPANY]))!.count, 1);
});

test("IronDeal and PunchSite go first: two rounds each per six days, YouTube and the radar one", () => {
  const days = ["2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03", "2026-12-04", "2026-12-05"];
  const count = (id: string) => days.map(venturesManagerForDay).filter(m => m === id).length;
  assert.deepEqual([count("ventures-trading-manager"), count("ventures-online-manager"), count("ventures-media-manager"), count("ventures-sales-manager")], [2, 2, 1, 1]);
  assert.equal(venturesManagerForDay("2026-11-30"), venturesManagerForDay("2026-12-06"));
});

test("a Ventures round is a bounded initiative of the Ventures company, once per day, and can be paused", async () => {
  const growth = await import("../src/lib/team-growth");
  const now = new Date("2026-11-30T10:00:00Z");
  const manager = venturesManagerForDay("2026-11-30");
  assert.equal((await venturesAutonomy()).enabled, true, "owner decision 28 Nov: on");
  const id = await planVenturesInitiative(now);
  assert.ok(id);
  const task = (await one<{ company_id: string; agent_id: string; run_limit_micro_usd: number; work_kind: string }>("SELECT company_id,agent_id,run_limit_micro_usd,work_kind FROM assignments WHERE id=$1", [id!]))!;
  assert.equal(task.company_id, (await one<{ company_id: string }>("SELECT company_id FROM employees WHERE id=$1", [manager]))!.company_id, "the round belongs to the manager's company"); assert.equal(task.agent_id, manager); assert.equal(task.work_kind, "office_initiative");
  assert.ok(task.run_limit_micro_usd <= 400000, "at most USD 0.40 per round");
  assert.equal(await planVenturesInitiative(now), null, "no second round while one is open");
  const context = await growth.initiativeContext(manager);
  const own = (await query<{ id: string }>("SELECT id FROM employees WHERE department_id=$1 AND role='specialist'", [manager.replace("-manager", "")])).map(r => r.id);
  assert.deepEqual(context.team.map(p => p.id).sort(), [...own, "ventures-controller"].sort(), "own team plus the shared controller");
  assert.ok(context.mindset, "Ventures managers get a starting mindset");
  assert.ok(growth.initiativePrompt(context, 2).includes("eerste betalende klant"));
  await query("UPDATE assignments SET status='completed' WHERE id=$1", [id!]);
  assert.equal(await planVenturesInitiative(now), null, "one automatic round per day");
  await setVenturesAutonomy(false, "eigenaar");
  assert.equal(await planVenturesInitiative(new Date("2026-12-01T10:00:00Z")), null, "paused by the owner");
  assert.deepEqual(await applyVenturesDecisions(), { applied: false }, "the decision is applied once and never overrides a later pause");
  assert.equal((await venturesAutonomy()).enabled, false);
  await setVenturesAutonomy(true, "eigenaar");
});

test("PunchSite-prijzen van de eigenaar (29 nov) staan in de opdracht van het PunchSite-team, eenmalig en alleen bij dat team", async () => {
  const { applyPunchSitePrices } = await import("../src/lib/ventures-company");
  // The snapshot hook already applied it once on this database; a second run changes nothing.
  assert.equal((await applyPunchSitePrices("test")).applied, false);
  const online = await query<{ id: string; instructions: string }>("SELECT id,instructions FROM employees WHERE department_id='ventures-online'");
  assert.ok(online.length >= 3);
  // Owner 29 Nov 2026 (evening): extras with film EUR 49 replace the first price sentence (applyPunchSitePricesV2).
  const { applyPunchSitePricesV2 } = await import("../src/lib/ventures-company");
  assert.equal((await applyPunchSitePricesV2("test")).applied, false, "de snapshot deed de tweede stap al eenmaal");
  for (const e of online.filter(e => !e.id.startsWith("ventures-online-build-"))) {
    assert.match(e.instructions, /Basic tot 4 pagina's EUR 175; Professional 7 tot 12 pagina's EUR 219; Ultra tot 35 pagina's EUR 299/, e.id);
    assert.match(e.instructions, /bewegende film EUR 49, .*spoed EUR 39 .*extra pagina EUR 19 .*Google Bedrijfsprofiel klaarzetten EUR 39, extra taal \(FR of EN\) EUR 49/, e.id);
    assert.ok(!e.instructions.includes("film +EUR 99"), e.id);
  }
  assert.ok(await one("SELECT key FROM settings WHERE key='ventures_punchsite_prices_v2'"));
  const trading = await query<{ instructions: string }>("SELECT instructions FROM employees WHERE department_id='ventures-trading'");
  assert.ok(trading.every(e => !e.instructions.includes("EUR 175")), "IronDeal krijgt geen PunchSite-prijzen");
  assert.ok(await one("SELECT key FROM settings WHERE key='ventures_punchsite_prices_v1'"));
});

test("Noor Peeters (sociale media PunchSite, eigenaar 29 nov): eenmalig, dagelijks per kanaal, budgetregel en geen publicatie zonder koppeling", async () => {
  const { applyPunchSiteSocial } = await import("../src/lib/ventures-company");
  assert.equal((await applyPunchSiteSocial("test")).applied, false, "de snapshot heeft de stap al eenmaal uitgevoerd");
  const noor = await one<{ department_id: string; manager_id: string; role: string; instructions: string }>("SELECT department_id,manager_id,role,instructions FROM employees WHERE id='ventures-online-social'");
  assert.ok(noor);
  assert.equal(noor!.department_id, "ventures-online"); assert.equal(noor!.manager_id, "ventures-online-manager"); assert.equal(noor!.role, "specialist");
  for (const kanaal of ["Facebook", "Instagram", "TikTok"]) assert.match(noor!.instructions, new RegExp(kanaal));
  assert.match(noor!.instructions, /komende 7 dagen/);
  assert.match(noor!.instructions, /EUR 0 tot de eerste betaalde PunchSite-bestelling/);
  assert.match(noor!.instructions, /nooit meer dan EUR 150 per maand/);
  assert.match(noor!.instructions, /Koppeling nodig/);
  assert.match(noor!.instructions, /niets verzenden, publiceren, kopen, betalen/, "de harde grenzen van Ventures blijven gelden");
  assert.ok(await one("SELECT key FROM settings WHERE key='ventures_punchsite_social_v1'"));
});
