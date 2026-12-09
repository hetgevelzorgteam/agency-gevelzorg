// Read-only data comparison before the online cutover. See docs/HOSTING-PLAN.md, section "Gegevens samenvoegen".
//
//   1. Basis (recovery copy of 16 Nov):
//      tsx scripts/hosting/reconcile.ts inventory --source=basis --from-file=.agency-data/migration/operationele-historie.json
//   2. Online (run by the owner; the connection string stays in an environment variable and is never printed):
//      tsx scripts/hosting/reconcile.ts inventory --source=productie --from-db=PROD_DATABASE_URL
//   3. Local (only after the local app on port 3100 is stopped; a copy of the data folder is opened, never the original):
//      tsx scripts/hosting/reconcile.ts inventory --source=lokaal --from-pglite=.agency-data/claude-lokaal/postgres
//      or from an owner export downloaded in Instellingen: --from-file=agency-de-lille-export.json
//   4. tsx scripts/hosting/reconcile.ts diff
//
// Output goes to .agency-data/reconcile (ignored by Git). Never paste the key lists into a chat.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { excludedTables, inventory, reconcile, reportMarkdown, tablesFromExport, type Inventory } from "./reconcile-lib";
import { connectionFromEnv, readPglite } from "./sources";

const args = Object.fromEntries(process.argv.slice(3).map(a => { const [k, ...v] = a.replace(/^--/, "").split("="); return [k, v.join("=") || "true"]; }));
const command = process.argv[2];
const outDir = path.resolve(args.out || ".agency-data/reconcile");
type Tables = Record<string, Record<string, unknown>[]>;
type Meta = Record<string, { key: string[]; identity: boolean }>;

async function fromPostgres(envName: string): Promise<{ tables: Tables; meta: Meta }> {
  const { url } = connectionFromEnv(envName);
  const { Client } = await import("pg");
  const client = new Client({ connectionString: url, connectionTimeoutMillis: 15000 });
  await client.connect();
  try {
    // One consistent, explicitly read-only snapshot: any write in this transaction is refused by PostgreSQL itself.
    await client.query("BEGIN TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY");
    const list = (await client.query<{ s: string; t: string }>("SELECT table_schema s, table_name t FROM information_schema.tables WHERE table_type='BASE TABLE' AND table_schema IN ('public','ventures') ORDER BY 1,2")).rows;
    const keys = (await client.query<{ s: string; t: string; c: string }>(`SELECT k.table_schema s, k.table_name t, k.column_name c FROM information_schema.table_constraints tc
      JOIN information_schema.key_column_usage k ON k.constraint_name=tc.constraint_name AND k.table_schema=tc.table_schema
      WHERE tc.constraint_type='PRIMARY KEY' AND tc.table_schema IN ('public','ventures') ORDER BY k.ordinal_position`)).rows;
    const identity = new Set((await client.query<{ s: string; t: string }>("SELECT table_schema s, table_name t FROM information_schema.columns WHERE is_identity='YES' AND table_schema IN ('public','ventures')")).rows.map(r => r.s + "." + r.t));
    const tables: Tables = {}, meta: Meta = {};
    for (const { s, t } of list) {
      const name = s === "public" ? t : s + "." + t;
      if (excludedTables.has(name)) continue;
      tables[name] = (await client.query(`SELECT * FROM "${s}"."${t}"`)).rows;
      meta[name] = { key: keys.filter(k => k.s === s && k.t === t).map(k => k.c), identity: identity.has(s + "." + t) };
    }
    await client.query("ROLLBACK");
    return { tables, meta };
  } finally { await client.end(); }
}

async function fromPglite(dir: string): Promise<{ tables: Tables; meta: Meta }> {
  return { tables: await readPglite(dir, Number(args.port || 3100)), meta: {} };
}

async function main() {
  await mkdir(outDir, { recursive: true });
  if (command === "inventory") {
    const source = args.source;
    if (!["basis", "productie", "lokaal"].includes(source)) throw new Error("Gebruik --source=basis, --source=productie of --source=lokaal.");
    const { tables, meta } = args["from-db"] ? await fromPostgres(args["from-db"])
      : args["from-pglite"] ? await fromPglite(args["from-pglite"])
      : args["from-file"] ? { tables: tablesFromExport(JSON.parse(await readFile(args["from-file"], "utf8"))), meta: {} }
      : (() => { throw new Error("Kies --from-db=<VARIABELE>, --from-pglite=<map> of --from-file=<bestand>."); })();
    const result = inventory(source, tables, meta, Boolean(args["from-db"] || args["from-pglite"]));
    const file = path.join(outDir, `inventaris-${source}.json`);
    await writeFile(file, JSON.stringify(result), { mode: 0o600 });
    console.log(`Inventaris ${source}: ${Object.keys(result.tables).length} tabellen, ${Object.values(result.tables).reduce((n, t) => n + Object.keys(t.rows).length, 0)} rijen → ${file}`);
    return;
  }
  if (command === "diff") {
    const load = async (name: string) => JSON.parse(await readFile(args[name] || path.join(outDir, `inventaris-${name}.json`), "utf8")) as Inventory;
    const report = reconcile(await load("basis"), await load("productie"), await load("lokaal"));
    const stamp = report.createdAt.replace(/[:.]/g, "-");
    await writeFile(path.join(outDir, `vergelijking-${stamp}.json`), JSON.stringify(report, null, 1), { mode: 0o600 });
    await writeFile(path.join(outDir, `vergelijking-${stamp}.md`), reportMarkdown(report));
    console.log(reportMarkdown(report));
    return;
  }
  throw new Error("Gebruik: reconcile.ts inventory|diff (zie de uitleg bovenaan dit bestand).");
}
main().catch(error => { console.error((error as Error).message); process.exitCode = 1; });
