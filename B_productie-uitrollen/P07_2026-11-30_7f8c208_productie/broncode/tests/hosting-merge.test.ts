import { test, afterEach } from "node:test";
import assert from "node:assert/strict";
import { PGlite } from "@electric-sql/pglite";
import { inventory, reconcile } from "../scripts/hosting/reconcile-lib";
import { applyMerge, checkMerge, MergeDrift, type Sql } from "../scripts/hosting/merge-lib";

// Fixture schema and rows only; two in-memory databases stand in for "online" and "lokaal".
const schema = `
CREATE TABLE items (id text PRIMARY KEY, status text NOT NULL, data jsonb, updated_at timestamptz NOT NULL);
CREATE TABLE details (id text PRIMARY KEY, item_id text NOT NULL REFERENCES items(id), note text);
CREATE TABLE notes (id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY, message text NOT NULL);`;
const base = {
  items: [{ id: "a1", status: "open", data: { n: 1 }, updated_at: "2026-11-16T10:00:00.000Z" }, { id: "a2", status: "open", data: null, updated_at: "2026-11-16T10:00:00.000Z" }],
  details: [] as Record<string, unknown>[],
  notes: [{ id: 1, message: "basis" }],
};

const open: PGlite[] = [];
afterEach(async () => { while (open.length) await open.pop()!.close(); });
async function db(seed: (d: PGlite) => Promise<void>) { const d = new PGlite(); open.push(d); await d.waitReady; await d.exec(schema); await seed(d); return d; }
async function rows(d: PGlite) { const out: Record<string, Record<string, unknown>[]> = {}; for (const t of ["items", "details", "notes"]) out[t] = (await d.query<Record<string, unknown>>(`SELECT * FROM ${t} ORDER BY 1`)).rows; return out; }
const sql = (d: { query: PGlite["query"] }): Sql => ({ query: (text, params) => d.query(text, params) as never });

async function setup() {
  const online = await db(async d => {
    await d.exec(`INSERT INTO items VALUES ('a1','open','{"n":1}','2026-11-16T10:00:00Z'),('a2','klaar',NULL,'2026-11-20T09:00:00Z');
      INSERT INTO notes OVERRIDING SYSTEM VALUE VALUES (1,'basis'),(2,'online werk'); SELECT setval(pg_get_serial_sequence('notes','id'),2);`);
  });
  const local = await db(async d => {
    await d.exec(`INSERT INTO items VALUES ('a1','klaar','{"n":2,"lijst":[1,2]}','2026-11-25T09:00:00Z'),('a2','open',NULL,'2026-11-16T10:00:00Z'),('a3','nieuw','{"x":true}','2026-11-26T09:00:00Z');
      INSERT INTO details VALUES ('d1','a3','hoort bij nieuw lokaal item');
      INSERT INTO notes OVERRIDING SYSTEM VALUE VALUES (1,'basis'),(2,'lokaal werk'),(3,'meer lokaal werk');`);
  });
  const report = reconcile(inventory("basis", base), inventory("productie", await rows(online), { notes: { key: ["id"], identity: true } }, true), inventory("lokaal", await rows(local), { notes: { key: ["id"], identity: true } }, true));
  return { online, local, report };
}

test("samenvoegen: lokaal werk erbij, online werk blijft, volgnummers botsen niet en volgorde lost zichzelf op", async () => {
  const { online, local, report } = await setup();
  assert.deepEqual(report.tables.items.keys.gewijzigd_lokaal, ["a1"]);
  assert.deepEqual(report.tables.items.keys.gewijzigd_productie, ["a2"]);
  assert.deepEqual(report.tables.notes.keys.botsend_nummer, ["2"]);
  const localRows = await rows(local);
  const result = await online.transaction(tx => applyMerge(sql(tx), report, localRows));
  assert.ok(result.rounds >= 2, "details wacht een ronde op items");
  const after = await rows(online);
  const items = Object.fromEntries(after.items.map(r => [r.id, r]));
  assert.equal(items.a1.status, "klaar", "lokaal gewijzigd overgenomen");
  assert.deepEqual(items.a1.data, { n: 2, lijst: [1, 2] }, "jsonb ongeschonden");
  assert.equal(items.a2.status, "klaar", "online wijziging blijft staan");
  assert.equal(items.a3.status, "nieuw");
  assert.equal(after.details.length, 1);
  const messages = after.notes.map(r => r.message).sort();
  assert.deepEqual(messages, ["basis", "lokaal werk", "meer lokaal werk", "online werk"], "beide versies van volgnummer 2 bestaan");
  const fresh = (await online.query<{ id: number }>("INSERT INTO notes(message) VALUES('na de overstap') RETURNING id")).rows[0];
  assert.ok(Number(fresh.id) > 4, "de teller staat voorbij alle overgenomen nummers");
});

test("samenvoegen stopt zonder te schrijven als online iets veranderde na de telling", async () => {
  const { online, local, report } = await setup();
  await online.exec("UPDATE items SET status='gewijzigd na telling', updated_at=now() WHERE id='a1'");
  const localRows = await rows(local);
  await assert.rejects(online.transaction(tx => applyMerge(sql(tx), report, localRows)), MergeDrift);
  await assert.rejects(online.transaction(tx => checkMerge(sql(tx), report)), MergeDrift);
  assert.equal((await online.query<{ n: number }>("SELECT count(*)::int n FROM items")).rows[0].n, 2, "a3 is niet geschreven");
});

test("instellingen: alleen vlaggen en de bij naam goedgekeurde besluiten worden geschreven", async () => {
  const settingsSchema = "CREATE TABLE settings (key text PRIMARY KEY, value jsonb NOT NULL);";
  const online = new PGlite(); open.push(online); await online.waitReady; await online.exec(settingsSchema + `INSERT INTO settings VALUES ('paused','false'),('manager_autonomy','{"enabled":false}');`);
  const local = new PGlite(); open.push(local); await local.waitReady;
  await local.exec(settingsSchema + `INSERT INTO settings VALUES ('paused','true'),('manager_autonomy','{"enabled":true}'),('ventures_autonomy','{"enabled":true}'),('brand_focus_v2','{"at":"28-11"}');`);
  const read = async (d: PGlite) => ({ settings: (await d.query<Record<string, unknown>>("SELECT * FROM settings ORDER BY key")).rows });
  const base = { settings: [{ key: "paused", value: false }, { key: "manager_autonomy", value: { enabled: false } }] };
  const report = reconcile(inventory("basis", base), inventory("productie", await read(online), {}, true), inventory("lokaal", await read(local), {}, true));
  const localRows = await read(local);
  await online.transaction(tx => applyMerge(sql(tx), report, localRows, ["ventures_autonomy", "manager_autonomy"]));
  const after = Object.fromEntries((await read(online)).settings.map(r => [r.key, r.value]));
  assert.deepEqual(after.brand_focus_v2, { at: "28-11" }, "vlag automatisch mee");
  assert.deepEqual(after.ventures_autonomy, { enabled: true }, "goedgekeurd besluit mee");
  assert.deepEqual(after.manager_autonomy, { enabled: true }, "goedgekeurd gewijzigd besluit mee");
  assert.equal(after.paused, false, "niet genoemd besluit blijft zoals online");
});

test("een rij die online pas na de telling verscheen, blokkeert ook", async () => {
  const { online, local, report } = await setup();
  await online.exec("INSERT INTO items VALUES ('a3','online intussen',NULL,now())");
  const localRows = await rows(local);
  await assert.rejects(online.transaction(tx => applyMerge(sql(tx), report, localRows)), MergeDrift);
});
