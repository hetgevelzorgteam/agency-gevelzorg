// Herstelproef (masterprompt punt 22, stroom C, 30 nov 2026).
// Opent een KOPIE van een lokale PGlite-datamap en meet tabellen, aantallen, structuur en relaties.
// Toont alleen aantallen en namen van tabellen, nooit rijen of klantgegevens. Raakt geen productie of .env.
// Gebruik: pnpm exec tsx scripts/herstel-proef.ts <pad-naar-kopie-van-postgres-map> [--json uitvoer.json]
import { PGlite } from "@electric-sql/pglite";
import { writeFile } from "node:fs/promises";
import path from "node:path";

const dir = process.argv[2];
if (!dir) throw new Error("Gebruik: herstel-proef.ts <kopie-van-datamap> [--json bestand]");
if (/AgencyBackup|\.agency-data/i.test(path.resolve(dir))) throw new Error("Werk alleen op een kopie, niet op de bron- of live-datamap.");
const jsonOut = process.argv.includes("--json") ? process.argv[process.argv.indexOf("--json") + 1] : null;

const t0 = Date.now();
const db = new PGlite(path.resolve(dir));
await db.waitReady;
const openMs = Date.now() - t0;

type Row = Record<string, unknown>;
const q = async <T = Row>(sql: string, params: unknown[] = []) => (await db.query<T>(sql, params)).rows;

const tables = await q<{ schema: string; name: string }>(
  `SELECT table_schema AS schema, table_name AS name FROM information_schema.tables
   WHERE table_type='BASE TABLE' AND table_schema NOT IN ('pg_catalog','information_schema') ORDER BY 1,2`);
const counts: Record<string, number> = {};
for (const t of tables) {
  const [r] = await q<{ n: string }>(`SELECT count(*)::text AS n FROM "${t.schema}"."${t.name}"`);
  counts[`${t.schema}.${t.name}`] = Number(r.n);
}

// Relaties: elke enkelvoudige foreign key nagaan op wezen (rijen die naar niets verwijzen).
const fks = await q<{ conname: string; child: string; ccol: string; parent: string; pcol: string }>(
  `SELECT c.conname,
          format('%I.%I', cn.nspname, cl.relname) AS child, a.attname AS ccol,
          format('%I.%I', pn.nspname, pl.relname) AS parent, pa.attname AS pcol
   FROM pg_constraint c
   JOIN pg_class cl ON cl.oid=c.conrelid JOIN pg_namespace cn ON cn.oid=cl.relnamespace
   JOIN pg_class pl ON pl.oid=c.confrelid JOIN pg_namespace pn ON pn.oid=pl.relnamespace
   JOIN pg_attribute a ON a.attrelid=c.conrelid AND a.attnum=c.conkey[1]
   JOIN pg_attribute pa ON pa.attrelid=c.confrelid AND pa.attnum=c.confkey[1]
   WHERE c.contype='f' AND array_length(c.conkey,1)=1`);
const orphans: { fk: string; rows: number }[] = [];
for (const f of fks) {
  const [r] = await q<{ n: string }>(
    `SELECT count(*)::text AS n FROM ${f.child} x WHERE x."${f.ccol}" IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM ${f.parent} p WHERE p."${f.pcol}"=x."${f.ccol}")`);
  if (Number(r.n) > 0) orphans.push({ fk: f.conname, rows: Number(r.n) });
}

// Vaste steekproef op bekende kernrelaties, alleen als de kolommen bestaan.
const has = async (table: string, column: string) =>
  (await q(`SELECT 1 FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 AND column_name=$2`, [table, column])).length > 0;
const samples: Record<string, number | string> = {};
if (await has("employees", "company_id")) samples["medewerkers zonder bestaande onderneming"] = Number((await q<{ n: string }>(`SELECT count(*)::text n FROM employees e WHERE NOT EXISTS (SELECT 1 FROM companies c WHERE c.id=e.company_id)`))[0].n);
if (await has("assignments", "agent_id")) samples["opdrachten zonder bestaande medewerker"] = Number((await q<{ n: string }>(`SELECT count(*)::text n FROM assignments a WHERE a.agent_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM employees e WHERE e.id=a.agent_id)`))[0].n);
if (await has("agency_migrations", "version")) samples["laatste schemaversie"] = String((await q<{ v: string }>(`SELECT max(version)::text v FROM agency_migrations`))[0].v);
if (await has("activities", "created_at")) samples["recentste activiteit (herstelpunt)"] = String((await q<{ t: string }>(`SELECT max(created_at)::text t FROM activities`))[0].t);

const result = {
  gemetenOp: new Date().toISOString(),
  openenMs: openMs,
  totaalMs: Date.now() - t0,
  tabellen: tables.length,
  rijenTotaal: Object.values(counts).reduce((a, b) => a + b, 0),
  foreignKeysGecontroleerd: fks.length,
  wezen: orphans,
  steekproef: samples,
  aantallen: counts,
};
await db.close();
console.log(JSON.stringify({ ...result, aantallen: `${Object.keys(counts).length} tabellen (zie --json)` }, null, 1));
if (jsonOut) await writeFile(jsonOut, JSON.stringify(result, null, 1));
