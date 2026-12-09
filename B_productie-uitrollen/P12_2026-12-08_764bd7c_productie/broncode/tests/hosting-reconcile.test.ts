import { test } from "node:test";
import assert from "node:assert/strict";
import { canonical, classify, inventory, reconcile, reportMarkdown, tablesFromExport } from "../scripts/hosting/reconcile-lib";

// Fixture rows only; no real business data.
const at = (d: string) => new Date(d);
const base = inventory("basis", {
  assignments: [{ id: "a1", status: "done", updated_at: "2026-11-16T10:00:00.000Z", run_id: "r1" }, { id: "a2", status: "queued", updated_at: "2026-11-16T10:00:00.000Z", run_id: "r2" }, { id: "a3", status: "queued", updated_at: "2026-11-16T10:00:00.000Z" }, { id: "a4", status: "done", updated_at: "2026-11-16T10:00:00.000Z" }],
  activities: [{ id: 1, message: "basis" }],
  user: [{ id: "u1", email: "nooit@fixture.example" }],
});
const prod = inventory("productie", {
  // a1 unchanged, a2 changed online, a3 changed on both sides, a4 removed online, p1 new online
  assignments: [{ id: "a1", status: "done", updated_at: at("2026-11-16T10:00:00Z"), run_id: "r1" }, { id: "a2", status: "done", updated_at: at("2026-11-20T09:00:00Z"), run_id: "r2" }, { id: "a3", status: "failed", updated_at: at("2026-11-21T09:00:00Z") }, { id: "p1", status: "done", updated_at: at("2026-11-19T09:00:00Z") }],
  activities: [{ id: "1", message: "basis" }, { id: "2", message: "online werk" }],
}, { activities: { key: ["id"], identity: true } }, true);
const local = inventory("lokaal", {
  // the recovery import rewrote run_id and added a new column with a default: neither counts as a change
  assignments: [{ id: "a1", status: "done", updated_at: "2026-11-16T10:00:00.000Z", run_id: null, brand: "gevelzorg" }, { id: "a2", status: "queued", updated_at: "2026-11-16T10:00:00.000Z", run_id: null, brand: "gevelzorg" }, { id: "a3", status: "done", updated_at: "2026-11-25T09:00:00.000Z", brand: "gevelzorg" }, { id: "a4", status: "done", updated_at: "2026-11-16T10:00:00.000Z", brand: "gevelzorg" }, { id: "l1", status: "done", updated_at: "2026-11-26T09:00:00.000Z", brand: "gevelzorg" }],
  activities: [{ id: 1, message: "basis" }, { id: 2, message: "lokaal werk" }],
  "ventures.tasks": [{ id: "v1", status: "done" }],
});

test("canonical: Date, ISO-tekst, getal en tekstgetal geven dezelfde waarde", () => {
  assert.equal(canonical(at("2026-11-16T10:00:00Z")), canonical("2026-11-16T10:00:00.000Z"));
  assert.equal(canonical(2), canonical("2"));
  assert.equal(canonical({ b: 1, a: [1, null] }), canonical({ a: [1, null], b: 1 }));
});

test("authenticatietabellen worden nooit geïnventariseerd", () => {
  assert.equal(base.tables.user, undefined);
});

test("drieweg: elke rij krijgt de juiste klasse en niets wordt stil overschreven", () => {
  const report = reconcile(base, prod, local, at("2026-11-28T12:00:00Z"));
  const a = report.tables.assignments.keys;
  assert.deepEqual(a.gewijzigd_productie, ["a2"]);
  assert.deepEqual(a.conflict, ["a3"]);
  assert.deepEqual(a.verwijderd_productie, ["a4"]);
  assert.deepEqual(a.nieuw_productie, ["p1"]);
  assert.deepEqual(a.nieuw_lokaal, ["l1"]);
  assert.equal(report.tables.assignments.counts.gelijk, 1, "a1 blijft gelijk ondanks run_id en nieuwe kolom");
  assert.deepEqual(report.tables.activities.keys.botsend_nummer, ["2"], "zelfde volgnummer aan beide kanten is geen conflict maar een nieuw nummer voor de lokale rij");
  assert.deepEqual(report.tables["ventures.tasks"].keys.nieuw_lokaal, ["v1"]);
  assert.deepEqual(report.tables.assignments.review.map(r => r.key).sort(), ["a3", "a4"]);
  const md = reportMarkdown(report);
  assert.match(md, /Niets is samengevoegd/);
  assert.doesNotMatch(md, /online werk|lokaal werk|a3/, "het eigenaarsoverzicht bevat alleen tellingen");
});

test("een tabel die in een gedeeltelijke export ontbreekt, telt niet als verwijderd", () => {
  const partial = inventory("lokaal", { assignments: [] });
  const report = reconcile(base, prod, partial, at("2026-11-28T12:00:00Z"));
  assert.equal(report.tables.activities.counts.niet_in_bron, 2);
  assert.equal(report.totals.verwijderd_lokaal ?? 0, 3, "alleen rijen uit de wel geleverde, lege assignments-tabel tellen als weg");
});

test("instellingen: lokale herstelmarkering gaat nooit mee, een verschil is altijd een keuze van de eigenaar", () => {
  const settings = (paused: boolean) => [{ key: "paused", value: paused }, { key: "office_policy", value: { enabled: false } }];
  const report = reconcile(
    inventory("basis", { settings: settings(false) }),
    inventory("productie", { settings: settings(false), agency_migrations: [{ version: 1 }] }, {}, true),
    inventory("lokaal", { settings: [...settings(true), { key: "recovery_import", value: { source: "x" } }, { key: "local_heartbeat", value: {} }], agency_migrations: [{ version: 1 }, { version: 101 }] }, {}, true),
    at("2026-11-29T12:00:00Z"));
  assert.deepEqual(report.tables.settings.keys.instelling, ["paused"], "lokaal gewijzigd, maar toch ter beoordeling");
  assert.equal(report.tables.settings.counts.gelijk, 1);
  assert.equal(JSON.stringify(report).includes("recovery_import"), false, "lokale herstelmarkering komt niet in het verslag");
  assert.equal(report.tables.agency_migrations, undefined, "schemaboekhouding wordt niet samengevoegd");
});

test("instellingen: 'al gedaan'-vlaggen van eenmalige stappen gaan mee als ze online ontbreken, besluiten niet", () => {
  const report = reconcile(
    inventory("basis", { settings: [{ key: "paused", value: false }] }),
    inventory("productie", { settings: [{ key: "paused", value: false }, { key: "lean_team", value: { at: "online" } }] }, {}, true),
    inventory("lokaal", { settings: [{ key: "paused", value: false }, { key: "lean_team", value: { at: "lokaal" } }, { key: "brand_released_keukensvoordeel", value: {} },
      { key: "ventures_punchsite_prices_v1", value: {} }, { key: "ventures_autonomy", value: { enabled: true } }, { key: "brand_released_x; drop", value: {} }] }, {}, true),
    at("2026-11-29T12:00:00Z"));
  assert.deepEqual(report.tables.settings.keys.nieuw_lokaal, ["brand_released_keukensvoordeel", "ventures_punchsite_prices_v1"], "ontbrekende vlaggen gaan mee");
  assert.deepEqual(report.tables.settings.keys.instelling, ["brand_released_x; drop", "lean_team", "ventures_autonomy"], "bestaande vlag, besluit en vreemde sleutel: de eigenaar beslist");
});

test("classify: zonder basistabel is een verschil altijd beoordelen", () => {
  assert.equal(classify(undefined, "x", "y", false, false), "verschil_zonder_basis");
  assert.equal(classify("x", undefined, undefined, true, false), "gelijk");
});

test("exportformaten: historie {tables}, eigenaarsexport {archive} en los object", () => {
  assert.deepEqual(Object.keys(tablesFromExport({ tables: { leads: [] } })), ["leads"]);
  assert.deepEqual(Object.keys(tablesFromExport({ archive: { leads: [] }, notice: "x" })), ["leads"]);
  assert.deepEqual(Object.keys(tablesFromExport({ leads: [], exportedAt: "x" })), ["leads"]);
});
