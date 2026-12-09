// Merges the LOCAL work into the online database, based on a reviewed comparison report (reconcile-lib.ts).
// Only rows classed "nieuw_lokaal", "gewijzigd_lokaal" or "botsend_nummer" are written. Everything marked
// "beoordelen" is left alone. The caller supplies ONE open transaction; any problem throws, so nothing is half-written.
import { canonical, columnPrints, fingerprint, type Report, type TableReport } from "./reconcile-lib";

export type Sql = { query<T = Record<string, unknown>>(text: string, params?: unknown[]): Promise<{ rows: T[] }> };
export type Row = Record<string, unknown>;
export type MergeResult = { tables: Record<string, { ingevoegd: number; bijgewerkt: number; nieuwNummer: number }>; rounds: number };
export class MergeDrift extends Error {}

const keyOf = (row: Row, key: string[]) => key.map(k => canonical(row[k])).join("|");
const qi = (name: string) => name.split(".").map(part => '"' + part.replace(/"/g, '""') + '"').join(".");

/**
 * Rows the report says to take from the local side, per table. `ownerSettings`: settings keys the owner named one by
 * one after reviewing the count; only those leave "beoordelen" (the local version is taken). A named key that does not
 * exist locally stops applyMerge before anything is written.
 */
export function mergePlan(report: Report, ownerSettings: string[] = []) {
  const plan: Record<string, { upsert: Set<string>; renumber: Set<string> }> = {};
  for (const [table, entry] of Object.entries(report.tables)) {
    const chosen = table === "settings" ? entry.review.filter(r => ownerSettings.includes(r.key)).map(r => r.key) : [];
    const upsert = new Set([...(entry.keys.nieuw_lokaal || []), ...(entry.keys.gewijzigd_lokaal || []), ...chosen]);
    const renumber = new Set(entry.keys.botsend_nummer || []);
    if (upsert.size || renumber.size) plan[table] = { upsert, renumber };
  }
  return plan;
}

async function columnTypes(tx: Sql, table: string) {
  const [schema, name] = table.includes(".") ? table.split(".") : ["public", table];
  const rows = (await tx.query<{ c: string; t: string; identity: string }>("SELECT column_name c, data_type t, is_identity identity FROM information_schema.columns WHERE table_schema=$1 AND table_name=$2", [schema, name])).rows;
  return new Map(rows.map(r => [r.c, { type: r.t, identity: r.identity === "YES" }]));
}

/** Throws MergeDrift when an online row moved after the count: the owner then counts again instead of overwriting. */
async function checkDrift(tx: Sql, table: string, entry: TableReport, keys: Set<string>) {
  if (!entry.key.length) throw new MergeDrift(`${table}: geen sleutel bekend; deze tabel kan niet veilig samengevoegd worden.`);
  const current = new Map((await tx.query<Row>(`SELECT * FROM ${qi(table)}`)).rows.map(row => [keyOf(row, entry.key), row] as const));
  for (const key of keys) {
    const now = current.get(key);
    const expected = entry.prodPrint[key] ?? null; // null: the row did not exist online when counting
    const actual = now ? fingerprint(columnPrints(now), entry.prodColumns) : null;
    if (actual !== expected) throw new MergeDrift(`${table}: een rij veranderde online na de telling. Er is niets geschreven; tel opnieuw.`);
  }
}

async function writeRow(tx: Sql, table: string, row: Row, entry: TableReport, types: Map<string, { type: string; identity: boolean }>, renumber: boolean) {
  const columns = Object.keys(row).filter(c => types.has(c) && !(renumber && types.get(c)!.identity));
  const values = columns.map(c => { const t = types.get(c)!.type; const v = row[c]; return (t === "jsonb" || t === "json") && v !== null && v !== undefined ? JSON.stringify(v) : v; });
  const placeholders = columns.map((c, i) => { const t = types.get(c)!.type; return t === "jsonb" || t === "json" ? `$${i + 1}::${t}` : `$${i + 1}`; });
  const overriding = !renumber && columns.some(c => types.get(c)!.identity) ? " OVERRIDING SYSTEM VALUE" : "";
  const updates = columns.filter(c => !entry.key.includes(c)).map(c => `${qi(c)}=EXCLUDED.${qi(c)}`);
  const conflict = renumber ? "" : ` ON CONFLICT (${entry.key.map(qi).join(",")}) DO ${updates.length ? "UPDATE SET " + updates.join(",") : "NOTHING"}`;
  await tx.query(`INSERT INTO ${qi(table)} (${columns.map(qi).join(",")})${overriding} VALUES (${placeholders.join(",")})${conflict}`, values);
}

/** Read-only pre-check: does every planned online row still look exactly as it did when counting? */
export async function checkMerge(tx: Sql, report: Report, ownerSettings: string[] = []) {
  const plan = mergePlan(report, ownerSettings);
  for (const [table, { upsert, renumber }] of Object.entries(plan)) await checkDrift(tx, table, report.tables[table], new Set([...upsert, ...renumber]));
  return Object.fromEntries(Object.entries(plan).map(([t, p]) => [t, { overnemen: p.upsert.size, nieuwNummer: p.renumber.size }]));
}

/**
 * Applies the plan inside the caller's transaction. Tables are tried in rounds with a savepoint each, so a table that
 * references another one simply waits for the next round; after a round without progress the merge stops with an error.
 */
export async function applyMerge(tx: Sql, report: Report, local: Record<string, Row[]>, ownerSettings: string[] = []): Promise<MergeResult> {
  const plan = mergePlan(report, ownerSettings);
  const result: MergeResult = { tables: {}, rounds: 0 };
  await checkMerge(tx, report, ownerSettings);
  let pending = Object.keys(plan);
  let lastError = "";
  while (pending.length) {
    result.rounds++;
    const failed: string[] = [];
    for (const table of pending) {
      const entry = report.tables[table], { upsert, renumber } = plan[table];
      const rows = new Map((local[table] || []).map(row => [keyOf(row, entry.key), row] as const));
      const missing = [...upsert, ...renumber].filter(k => !rows.has(k));
      if (missing.length) throw new Error(`${table}: ${missing.length} rij(en) uit de telling ontbreken in de lokale bron. Gebruik dezelfde lokale stand als bij de telling.`);
      const types = await columnTypes(tx, table);
      await tx.query("SAVEPOINT merge_table");
      try {
        for (const key of upsert) await writeRow(tx, table, rows.get(key)!, entry, types, false);
        // Move the online counter past every id that came over unchanged BEFORE handing out new numbers,
        // so renumbered rows (and later online rows) never collide with them.
        for (const [column, info] of types) if (info.identity && upsert.size)
          await tx.query(`SELECT setval(pg_get_serial_sequence($1,$2), GREATEST((SELECT COALESCE(MAX(${qi(column)}),1) FROM ${qi(table)}), 1))`, [table, column]);
        for (const key of renumber) await writeRow(tx, table, rows.get(key)!, entry, types, true);
        await tx.query("RELEASE SAVEPOINT merge_table");
        result.tables[table] = { ingevoegd: [...upsert].filter(k => entry.keys.nieuw_lokaal?.includes(k)).length, bijgewerkt: [...upsert].filter(k => entry.keys.gewijzigd_lokaal?.includes(k)).length, nieuwNummer: renumber.size };
      } catch (error) {
        await tx.query("ROLLBACK TO SAVEPOINT merge_table");
        failed.push(table); lastError = `${table}: ${(error as Error).message}`;
      }
    }
    if (failed.length === pending.length) throw new Error("Samenvoegen gestopt; er is niets geschreven. Laatste fout: " + lastError);
    pending = failed;
  }
  return result;
}
