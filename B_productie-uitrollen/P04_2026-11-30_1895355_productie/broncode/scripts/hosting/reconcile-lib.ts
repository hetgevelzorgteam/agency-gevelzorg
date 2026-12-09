// Three-way reconciliation of the agency data before the online cutover. READ-ONLY by design:
// it fingerprints rows (key, timestamp, one short hash per column) and compares
//   basis    = the dated recovery copy of 16 Nov 2026 (where both sides started),
//   productie = the online Neon database (may hold work from 16–23 Nov),
//   lokaal   = the local PGlite database (all work since 23 Nov).
// No row content leaves the machine and nothing is ever written to any database. The merge itself
// is a later, separately approved step based on the report this produces.
import { createHash } from "node:crypto";

export type RowPrint = { t: string | null; c: Record<string, string> };
export type TablePrint = { key: string[]; identity: boolean; rows: Record<string, RowPrint> };
// complete: read from a whole database (a missing table is really empty there); false for a partial file export.
export type Inventory = { version: 1; kind: "agency-inventory"; source: string; createdAt: string; complete: boolean; tables: Record<string, TablePrint> };

// Same keys as src/lib/recovery-import.ts; every other table uses "id".
export const compositeKeys: Record<string, string[]> = {
  settings: ["key"], task_checkpoints: ["task_id", "phase"], research_runs: ["task_id"], suppression: ["company_id", "address"],
  provider_snapshots: ["provider"], research_coverage: ["company_id", "region", "category"], daily_runs: ["day"], office_days: ["day"],
  employee_protocols: ["agent_id"], document_revisions: ["document_id", "revision"], agency_migrations: ["version"],
};
// Tables whose id comes from a database sequence: both sides hand out the same next numbers after 16 Nov.
export const identityTables = new Set(["activities"]);
// Authentication, sessions and live execution state are never reconciled (same rule as the recovery import).
// agency_migrations is schema bookkeeping: the schema step fills it online, so it is never "work" to merge.
export const excludedTables = new Set(["user", "account", "session", "verification", "roles", "pin_sessions", "pin_attempts", "agent_execution", "browser_sessions", "voice_sessions", "agency_migrations"]);
// Settings that only mean something on the machine that wrote them. recovery_import in particular would make
// production believe it is a recovery copy and refuse outbound work.
export const localOnlySettings = new Set(["recovery_import", "schema_fingerprint", "local_work_mode", "local_heartbeat", "owner_bootstrap_claim"]);
// Configuration, not work: a difference is always shown to the owner, never taken over automatically.
export const reviewOnlyTables = new Set(["settings"]);
// Exception: "already done" markers of the one-time setup steps (brands.ts, lean-team.ts, ventures-company.ts).
// The rows those steps created come over as normal work; without their marker the step runs AGAIN online and,
// for example, appends the brand instructions a second time to every prompt. Only taken over when the marker
// is missing online; any other difference stays "beoordelen".
const setupMarkers = new Set(["seed_complete", "lean_team", "lean_team_previous", "brand_companies_v1", "brand_focus_v2", "ventures_company_v1",
  "ventures_decisions_v1", "ventures_brands_v2", "ventures_irondeal_v3", "ventures_punchsite_prices_v1", "ventures_punchsite_social_v1", "punchsite_studio_team_v1", "ventures_punchsite_prices_v2"]);
export const isSetupMarker = (key: string) => setupMarkers.has(key) || /^brand_(added|released)_[a-z0-9-]+$/.test(key);
// Columns rewritten by the local recovery import itself (run ids, generations); they say nothing about real work.
const ignoredColumns: Record<string, Set<string>> = { assignments: new Set(["run_id", "generation"]), office_days: new Set(["run_id", "generation"]) };

const isoLike = /^\d{4}-\d{2}-\d{2}[T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}(:?\d{2})?)?$/;
/** Canonical text for one value, so pg, PGlite and a JSON export of the same data hash the same. */
export function canonical(value: unknown): string {
  if (value === null || value === undefined) return "∅";
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? "∅" : value.toISOString();
  if (typeof value === "bigint" || typeof value === "number" || typeof value === "boolean") return String(value);
  if (typeof value === "string") { if (isoLike.test(value)) { const d = new Date(value.replace(" ", "T")); if (!Number.isNaN(d.getTime())) return d.toISOString(); } return value; }
  if (Array.isArray(value)) return "[" + value.map(canonical).join(",") + "]";
  if (typeof value === "object") return "{" + Object.keys(value as object).sort().map(k => JSON.stringify(k) + ":" + canonical((value as Record<string, unknown>)[k])).join(",") + "}";
  return String(value);
}
const shortHash = (text: string) => createHash("sha256").update(text).digest("hex").slice(0, 16);

export function keyColumns(table: string, sample?: Record<string, unknown>): string[] {
  const bare = table.replace(/^ventures\./, "");
  if (!table.startsWith("ventures.") && compositeKeys[bare]) return compositeKeys[bare];
  return sample && !("id" in sample) ? [] : ["id"];
}

export function columnPrints(row: Record<string, unknown>) {
  const c: Record<string, string> = {};
  for (const [column, value] of Object.entries(row)) c[column] = shortHash(canonical(value));
  return c;
}
/** One hash for a whole row, optionally limited to the given columns (the ones that existed when counting). */
export function fingerprint(c: Record<string, string>, columns = Object.keys(c)) {
  return shortHash([...columns].sort().map(k => k + "=" + (c[k] ?? "∅")).join("|"));
}

/** Fingerprints the rows of one table. A table without a usable key is keyed by the row hash itself. */
export function printTable(table: string, rows: Record<string, unknown>[], key = keyColumns(table, rows[0]), identity = identityTables.has(table)): TablePrint {
  const out: TablePrint = { key, identity, rows: {} };
  for (const row of rows) {
    const c = columnPrints(row);
    const id = key.length ? key.map(k => canonical(row[k])).join("|") : "#" + fingerprint(c);
    const stamp = row.updated_at ?? row.completed_at ?? row.created_at ?? row.applied_at ?? null;
    out.rows[id] = { t: stamp === null ? null : canonical(stamp), c };
  }
  return out;
}

export function inventory(source: string, tables: Record<string, Record<string, unknown>[]>, meta: Record<string, { key: string[]; identity: boolean }> = {}, complete = false, now = new Date()): Inventory {
  const result: Inventory = { version: 1, kind: "agency-inventory", source, createdAt: now.toISOString(), complete, tables: {} };
  for (let [table, rows] of Object.entries(tables)) {
    if (excludedTables.has(table) || !Array.isArray(rows)) continue;
    if (table === "settings") rows = rows.filter(row => !localOnlySettings.has(String(row.key)));
    result.tables[table] = printTable(table, rows, meta[table]?.key ?? keyColumns(table, rows[0]), meta[table]?.identity ?? identityTables.has(table));
  }
  return result;
}

/** Accepts the recovery history ({tables}), the owner export from Instellingen ({archive}) or a plain {table: rows[]} object. */
export function tablesFromExport(json: unknown): Record<string, Record<string, unknown>[]> {
  const value = json as { tables?: unknown; archive?: unknown };
  const source = (value.tables && typeof value.tables === "object" ? value.tables : value.archive && typeof value.archive === "object" ? value.archive : value) as Record<string, unknown>;
  return Object.fromEntries(Object.entries(source).filter(([, rows]) => Array.isArray(rows))) as Record<string, Record<string, unknown>[]>;
}

export type RowClass =
  | "gelijk" | "nieuw_productie" | "nieuw_lokaal" | "gewijzigd_productie" | "gewijzigd_lokaal"
  | "conflict" | "botsend_nummer" | "verwijderd_productie" | "verwijderd_lokaal" | "verschil_zonder_basis" | "niet_in_bron" | "instelling";
export type Action = "geen" | "neem_productie" | "neem_lokaal" | "nieuw_nummer_lokaal" | "beoordelen";
export const actionFor: Record<RowClass, Action> = {
  gelijk: "geen", nieuw_productie: "neem_productie", nieuw_lokaal: "neem_lokaal", gewijzigd_productie: "neem_productie", gewijzigd_lokaal: "neem_lokaal",
  conflict: "beoordelen", botsend_nummer: "nieuw_nummer_lokaal", verwijderd_productie: "beoordelen", verwijderd_lokaal: "beoordelen", verschil_zonder_basis: "beoordelen", niet_in_bron: "beoordelen", instelling: "beoordelen",
};

/**
 * Decides what happened to one row. `undefined` means the row is absent on that side.
 * `hasBase` is false when the table did not exist in the recovery copy (for example the Ventures schema).
 */
export function classify(base: string | undefined, prod: string | undefined, local: string | undefined, hasBase: boolean, identity: boolean): RowClass {
  if (prod === local) return "gelijk"; // also: removed on both sides
  if (!hasBase) return prod === undefined ? "nieuw_lokaal" : local === undefined ? "nieuw_productie" : "verschil_zonder_basis";
  if (base === undefined) {
    if (prod === undefined) return "nieuw_lokaal";
    if (local === undefined) return "nieuw_productie";
    return identity ? "botsend_nummer" : "conflict";
  }
  if (prod === undefined || local === undefined) {
    // TODO(human): beleid voor een rij die aan één kant verdwenen is.
    return prod === undefined ? "verwijderd_productie" : "verwijderd_lokaal";
  }
  if (prod === base) return "gewijzigd_lokaal";
  if (local === base) return "gewijzigd_productie";
  return "conflict";
}

// prodPrint: per key the fingerprint of the online row at counting time (null = absent), over prodColumns only.
// The merge re-checks it inside its transaction, so a change online after the count aborts instead of being overwritten.
export type TableReport = { key: string[]; identity: boolean; counts: Partial<Record<RowClass, number>>; keys: Partial<Record<RowClass, string[]>>; prodColumns: string[]; prodPrint: Record<string, string | null>; review: { key: string; productie: string | null; lokaal: string | null }[] };
export type Report = { createdAt: string; sources: Record<"basis" | "productie" | "lokaal", string>; totals: Partial<Record<RowClass, number>>; actions: Partial<Record<Action, number>>; tables: Record<string, TableReport> };

/** Hash over the columns all present sides share, so a new schema column with a default is not a "change". */
function rowHashes(table: string, sides: (TablePrint | undefined)[]) {
  const columnSets = sides.filter((s): s is TablePrint => !!s && Object.keys(s.rows).length > 0).map(s => new Set(Object.values(s.rows).flatMap(r => Object.keys(r.c))));
  const common = columnSets.length ? [...columnSets[0]].filter(c => columnSets.every(set => set.has(c)) && !ignoredColumns[table]?.has(c)).sort() : [];
  return sides.map(side => {
    const map = new Map<string, string>();
    for (const [key, row] of Object.entries(side?.rows || {})) map.set(key, shortHash(common.map(c => c + "=" + (row.c[c] ?? "∅")).join("|")));
    return map;
  });
}

export function reconcile(base: Inventory, prod: Inventory, local: Inventory, now = new Date()): Report {
  const report: Report = { createdAt: now.toISOString(), sources: { basis: base.createdAt, productie: prod.createdAt, lokaal: local.createdAt }, totals: {}, actions: {}, tables: {} };
  const names = [...new Set([...Object.keys(base.tables), ...Object.keys(prod.tables), ...Object.keys(local.tables)])].sort();
  for (const table of names) {
    const [b, p, l] = [base.tables[table], prod.tables[table], local.tables[table]];
    const [hb, hp, hl] = rowHashes(table, [b, p, l]);
    const identity = (p?.identity || l?.identity || b?.identity) ?? false;
    const prodColumns = [...new Set(Object.values(p?.rows || {}).flatMap(r => Object.keys(r.c)))].sort();
    const entry: TableReport = { key: (l || p || b)?.key ?? ["id"], identity, counts: {}, keys: {}, prodColumns, prodPrint: {}, review: [] };
    for (const key of [...new Set([...hb.keys(), ...hp.keys(), ...hl.keys()])].sort()) {
      // A table missing on one side was not exported there (e.g. settings in the owner export): never read that as "deleted".
      const found: RowClass = (!p && !prod.complete) || (!l && !local.complete) ? "niet_in_bron" : classify(hb.get(key), hp.get(key), hl.get(key), !!b, identity);
      const marker = table === "settings" && isSetupMarker(key) && !hp.has(key) && hl.has(key);
      const kind: RowClass = reviewOnlyTables.has(table) && found !== "gelijk" ? (marker ? "nieuw_lokaal" : "instelling") : found;
      entry.counts[kind] = (entry.counts[kind] || 0) + 1;
      report.totals[kind] = (report.totals[kind] || 0) + 1;
      report.actions[actionFor[kind]] = (report.actions[actionFor[kind]] || 0) + 1;
      if (kind !== "gelijk") { (entry.keys[kind] ||= []).push(key); const row = p?.rows[key]; entry.prodPrint[key] = row ? fingerprint(row.c, prodColumns) : null; }
      if (actionFor[kind] === "beoordelen") entry.review.push({ key, productie: p?.rows[key]?.t ?? null, lokaal: l?.rows[key]?.t ?? null });
    }
    report.tables[table] = entry;
  }
  return report;
}

const label: Record<RowClass, string> = {
  gelijk: "gelijk", nieuw_productie: "alleen online nieuw", nieuw_lokaal: "alleen lokaal nieuw", gewijzigd_productie: "online gewijzigd", gewijzigd_lokaal: "lokaal gewijzigd",
  conflict: "aan beide kanten anders", botsend_nummer: "zelfde volgnummer, ander werk", verwijderd_productie: "online weg", verwijderd_lokaal: "lokaal weg", verschil_zonder_basis: "verschil (geen basis)", niet_in_bron: "tabel ontbreekt in een bron", instelling: "instelling (u beslist)",
};
/** Owner-readable summary with counts only (no keys, no content). */
export function reportMarkdown(report: Report): string {
  const order = Object.keys(label) as RowClass[];
  const lines = ["# Gegevensvergelijking voor de overstap", "", `Gemaakt ${report.createdAt}. Basis ${report.sources.basis}, online ${report.sources.productie}, lokaal ${report.sources.lokaal}.`, "",
    "Niets is samengevoegd of overschreven. Dit is alleen de telling.", "", "| Tabel | " + order.map(k => label[k]).join(" | ") + " |", "|---|" + order.map(() => "---:").join("|") + "|"];
  for (const [table, entry] of Object.entries(report.tables)) if (Object.keys(entry.counts).length) lines.push("| " + table + " | " + order.map(k => entry.counts[k] || 0).join(" | ") + " |");
  lines.push("| **totaal** | " + order.map(k => report.totals[k] || 0).join(" | ") + " |", "", "## Voorgestelde handeling", "");
  for (const [action, count] of Object.entries(report.actions)) lines.push(`- ${action}: ${count}`);
  return lines.join("\n") + "\n";
}
