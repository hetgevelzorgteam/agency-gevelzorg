// Validated, repeatable import of the dated operational history into an EMPTY, separate local database.
// Never used against an online/production database. Original IDs and timestamps are preserved;
// new schema defaults stay in place; every automatic outbound path is switched off.
import { createHash } from "node:crypto";
import { database, migrate, query, one } from "./db";
import { AppError } from "./security";

export type HistoryFile = { version: number; kind: string; historicalOnly: boolean; backupCreatedAt: string; exportedAt: string; productionReconciled: boolean; authenticationIncluded: boolean; connectionsEnabled: boolean; tables: Record<string, Record<string, unknown>[]> };
export type HistoryManifest = { sha256: string; backupCreatedAt: string; historicalOnly: boolean; productionReconciled: boolean; authenticationIncluded: boolean; counts: Record<string, number> };
export type RecoveryStatus = { source: string; backupCreatedAt: string; exportedAt: string; importedAt: string; sha256: string; counts: Record<string, number>; productionReconciled: false; outboundDisabled: true; adjustments: string[] };

// Dependency order: parents before children. Self-references are inserted in one statement.
export const historyTables = ["companies", "departments", "employees", "settings", "assignments", "task_checkpoints", "activities", "artifacts", "reservations", "usage_records", "messages", "approvals", "leads", "development_proposals", "credit_snapshots", "research_runs", "source_records", "lead_events", "suppression", "outreach_drafts", "finance_periods", "finance_entries", "provider_snapshots", "commercial_operations", "research_coverage", "agent_memories", "daily_runs", "office_days", "office_reports", "employee_protocols", "work_handoffs", "office_issues", "business_documents", "document_revisions", "commercial_opportunities", "agency_mailboxes", "communication_cases", "communication_outbox"];
const compositeKeys: Record<string, string> = { settings: "key", task_checkpoints: "task_id,phase", research_runs: "task_id", suppression: "company_id,address", provider_snapshots: "provider", research_coverage: "company_id,region,category", daily_runs: "day", office_days: "day", employee_protocols: "agent_id", document_revisions: "document_id,revision" };
// Never carried over: authentication, sessions and live execution state.
const forbiddenTables = new Set(["user", "account", "session", "verification", "roles", "pin_sessions", "pin_attempts", "agent_execution", "browser_sessions", "voice_sessions"]);
const skippedSettings = new Set(["owner_bootstrap_claim", "schema_fingerprint", "recovery_import"]);

export class RecoveryImportError extends Error {}

export function sha256(text: string | Buffer) { return createHash("sha256").update(text).digest("hex"); }

export function validateHistory(raw: string, manifest: HistoryManifest): HistoryFile {
  const digest = sha256(raw);
  if (digest !== manifest.sha256) throw new RecoveryImportError("De controlesom van het historiebestand komt niet overeen met DATA_MANIFEST.json. Import geweigerd.");
  const history = JSON.parse(raw) as HistoryFile;
  if (history.version !== 1 || !history.tables) throw new RecoveryImportError("Onbekend historieformaat.");
  if (history.historicalOnly !== true || history.productionReconciled !== false || manifest.historicalOnly !== true) throw new RecoveryImportError("Alleen een gemarkeerde historische herstelkopie mag lokaal worden ingelezen.");
  if (history.authenticationIncluded !== false || history.connectionsEnabled !== false) throw new RecoveryImportError("Het historiebestand bevat authenticatie of actieve verbindingen. Import geweigerd.");
  if (history.backupCreatedAt !== manifest.backupCreatedAt) throw new RecoveryImportError("De back-updatum wijkt af van het manifest.");
  for (const name of Object.keys(history.tables)) {
    if (forbiddenTables.has(name)) throw new RecoveryImportError("Tabel " + name + " mag niet worden hersteld.");
    if (!historyTables.includes(name)) throw new RecoveryImportError("Onverwachte tabel in historie: " + name);
  }
  for (const [name, expected] of Object.entries(manifest.counts)) {
    const actual = history.tables[name]?.length || 0;
    if (actual !== expected) throw new RecoveryImportError(`Aantal rijen voor ${name} wijkt af (${actual} in plaats van ${expected}).`);
  }
  return history;
}

function adjust(table: string, rows: Record<string, unknown>[], notes: string[]) {
  const value = (row: Record<string, unknown>) => (row.value && typeof row.value === "object" ? row.value : {}) as Record<string, unknown>;
  switch (table) {
    case "assignments": {
      const active = rows.filter(row => ["queued", "planning", "running"].includes(String(row.status))).length;
      if (active) notes.push(`${active} lopende opdracht(en) als gepauzeerd ingelezen; niets wordt automatisch hervat.`);
      return rows.map(row => ({ ...row, run_id: null, generation: Number(row.generation || 0) + 1, status: ["queued", "planning", "running"].includes(String(row.status)) ? "paused" : row.status }));
    }
    case "settings":
      return rows.filter(row => !skippedSettings.has(String(row.key))).map(row => {
        if (row.key === "paused" && row.value !== true) { notes.push("Agency-verwerking lokaal gepauzeerd."); return { ...row, value: true }; }
        if (row.key === "office_policy") { notes.push("Dagelijkse kantoorwerking lokaal uitgeschakeld (enabled=false); hostingbewijs behouden."); return { ...row, value: { ...value(row), enabled: false } }; }
        if (row.key === "communication_policy") { notes.push("Communicatie, doorlopende B2B en automatische overdracht lokaal uitgeschakeld."); return { ...row, value: { ...value(row), enabled: false, b2bContinuous: false, autoHandoff: false } }; }
        if (row.key === "commercial_daily_enabled" && row.value === true) { notes.push("Dagelijkse commerciële controle lokaal uitgeschakeld."); return { ...row, value: false }; }
        if (row.key === "voice_enabled" && row.value === true) return { ...row, value: false };
        return row;
      });
    case "office_days": return rows.map(row => ({ ...row, run_id: null, generation: Number(row.generation || 0) + 1 }));
    case "agency_mailboxes": return rows.map(row => ({ ...row, credentials: null, status: "planned" }));
    case "communication_outbox": return rows.map(row => ({ ...row, status: row.status === "sending" ? "uncertain" : row.status === "approved" ? "draft" : row.status, approved_by: null, approved_at: null }));
    default: return rows;
  }
}

async function count(table: string) { return Number((await one<{ count: string }>(`SELECT count(*)::text AS count FROM "${table}"`))?.count || 0); }

export async function recoveryStatus(): Promise<RecoveryStatus | null> {
  return (await one<{ value: RecoveryStatus }>("SELECT value FROM settings WHERE key='recovery_import'"))?.value || null;
}

/**
 * A local recovery copy never connects mailboxes or sends anything on stale data ("outbound").
 * Internal planning and research ("internal") are only allowed after the owner explicitly
 * started the local work mode (see local-work.ts).
 */
export type RecoveryOutboundDecision = { allowed: boolean; approvedAt: string; approvedBy: string; reason: string };
/** Explicit owner decision that this recovery copy may send (e.g. production never had a connected mailbox). */
export async function recoveryOutboundDecision(): Promise<RecoveryOutboundDecision | null> {
  return (await one<{ value: RecoveryOutboundDecision }>("SELECT value FROM settings WHERE key='recovery_outbound_allowed'"))?.value || null;
}
export async function setRecoveryOutbound(allowed: boolean, actor: string, reason: string) {
  if (process.env.DATABASE_URL || process.env.VERCEL) throw new AppError(409, "Dit besluit geldt alleen voor de lokale herstelkopie.", "RECOVERY_COPY");
  if (!await recoveryStatus()) throw new AppError(409, "Deze database is geen herstelkopie.", "RECOVERY_COPY");
  const value: RecoveryOutboundDecision = { allowed, approvedAt: new Date().toISOString(), approvedBy: actor, reason: reason.slice(0, 1000) };
  await query("INSERT INTO settings(key,value) VALUES('recovery_outbound_allowed',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb", [JSON.stringify(value)]);
  if (!allowed) await query("UPDATE settings SET value=value||'{\"enabled\":false}'::jsonb WHERE key='communication_policy'");
  await query("INSERT INTO activities(kind,message,detail) VALUES('recovery_outbound',$1,$2::jsonb)", [allowed ? "Eigenaar staat verzending vanaf deze lokale herstelkopie toe: " + value.reason : "Verzending vanaf de lokale herstelkopie weer uitgezet.", JSON.stringify({ actor })]);
  return value;
}

export async function assertAutomationAllowed(scope: "internal" | "outbound" = "outbound") {
  if (process.env.DATABASE_URL) return;
  const status = await recoveryStatus();
  if (!status) return;
  if (scope === "outbound" && (await recoveryOutboundDecision())?.allowed === true) return;
  if (scope === "internal" && (await one<{ value: { enabled?: boolean } }>("SELECT value FROM settings WHERE key='local_work_mode'"))?.value.enabled === true) return;
  throw new AppError(409, scope === "internal"
    ? `Dit is een lokale herstelkopie van ${status.backupCreatedAt.slice(0, 10)}. Start eerst bewust de lokale werkdag op de startpagina; die laat alleen intern werk toe.`
    : `Dit is een lokale herstelkopie van ${status.backupCreatedAt.slice(0, 10)}. Mailboxkoppeling, communicatie en verzending blijven uit tot de actuele productiegegevens zijn afgestemd.`, "RECOVERY_COPY");
}

export async function importHistory(raw: string, manifest: HistoryManifest, source = ".agency-data/migration/operationele-historie.json"): Promise<RecoveryStatus> {
  if (process.env.DATABASE_URL) throw new RecoveryImportError("Herstelimport is uitsluitend toegestaan in een afzonderlijke lokale database. DATABASE_URL moet leeg zijn.");
  const history = validateHistory(raw, manifest);
  await migrate();
  const db = await database();
  const notes: string[] = [];
  const status = await db.transaction(async tx => {
    // All checks run on the transaction client: the embedded database has a single connection.
    const txCount = async (table: string) => Number((await tx.query<{ count: string }>(`SELECT count(*)::text AS count FROM "${table}"`)).rows[0]?.count || 0);
    if ((await tx.query("SELECT key FROM settings WHERE key='recovery_import'")).rows.length) throw new RecoveryImportError("Deze lokale database bevat al een herstelimport. Gebruik een nieuwe lege map; bestaande gegevens worden niet overschreven.");
    for (const table of ["assignments", "activities", "employees", "artifacts", "leads"]) if (await txCount(table) > 0) throw new RecoveryImportError("De doeldatabase is niet leeg (" + table + "). Import afgebroken zonder iets te wijzigen.");
    const userTable = (await tx.query<{ exists: boolean }>("SELECT to_regclass('public.\"user\"') IS NOT NULL AS exists")).rows[0];
    if (userTable?.exists && await txCount("user") > 0) throw new RecoveryImportError("De doeldatabase heeft al een account. Import afgebroken.");
    const imported: Record<string, number> = {};
    for (const table of historyTables) {
      const rows = adjust(table, history.tables[table] || [], notes);
      imported[table] = rows.length;
      if (!rows.length) continue;
      const columns = (await tx.query<{ column_name: string }>("SELECT column_name FROM information_schema.columns WHERE table_schema='public' AND table_name=$1 ORDER BY ordinal_position", [table])).rows.map(r => r.column_name);
      if (!columns.length) throw new RecoveryImportError("Tabel ontbreekt in het lokale schema: " + table);
      const present = columns.filter(column => rows.some(row => Object.hasOwn(row, column)));
      const unknown = Object.keys(rows[0]).filter(column => !columns.includes(column));
      if (unknown.length) throw new RecoveryImportError(`Onbekende kolommen in ${table}: ${unknown.join(", ")}`);
      const keys = (compositeKeys[table] || "id").split(",");
      const projection = present.map(column => '"' + column + '"').join(",");
      // Imported values win over freshly created schema defaults; unknown new columns keep their defaults.
      // Settings objects are merged: imported keys win, keys that only exist as new schema defaults remain.
      const updates = present.filter(column => !keys.includes(column)).map(column => table === "settings" && column === "value"
        ? `"value"=CASE WHEN jsonb_typeof("settings"."value")='object' AND jsonb_typeof(excluded."value")='object' THEN "settings"."value"||excluded."value" ELSE excluded."value" END`
        : '"' + column + '"=excluded."' + column + '"').join(",");
      await tx.query(`INSERT INTO "${table}" (${projection}) ${table === "activities" ? "OVERRIDING SYSTEM VALUE " : ""}SELECT ${projection} FROM json_populate_recordset(NULL::"${table}",$1::json) ON CONFLICT(${keys.map(k => '"' + k + '"').join(",")}) ${updates ? "DO UPDATE SET " + updates : "DO NOTHING"}`, [JSON.stringify(rows)]);
    }
    await tx.query("SELECT setval(pg_get_serial_sequence('activities','id'),COALESCE((SELECT max(id) FROM activities),1),true)");
    const value: RecoveryStatus = { source, backupCreatedAt: history.backupCreatedAt, exportedAt: history.exportedAt, importedAt: new Date().toISOString(), sha256: manifest.sha256, counts: imported, productionReconciled: false, outboundDisabled: true, adjustments: [...new Set(notes)] };
    await tx.query("INSERT INTO settings(key,value) VALUES('recovery_import',$1::jsonb)", [JSON.stringify(value)]);
    await tx.query("INSERT INTO activities(kind,message,detail) VALUES('recovery_import',$1,$2::jsonb)", ["Gedateerde herstelkopie van " + history.backupCreatedAt.slice(0, 10) + " lokaal ingelezen. Dit is geen actuele productiedata; verbindingen en automatische uitvoering staan uit.", JSON.stringify({ sha256: manifest.sha256, backupCreatedAt: history.backupCreatedAt, productionReconciled: false })]);
    return value;
  });
  // Post-import verification against the manifest.
  for (const [table, expected] of Object.entries(manifest.counts)) {
    if (table === "settings") continue;
    const actual = await count(table);
    if (actual < expected) throw new RecoveryImportError(`Na import ontbreken rijen in ${table} (${actual}/${expected}).`);
  }
  const outbound = await query<{ key: string }>("SELECT key FROM settings WHERE (key='paused' AND value<>'true'::jsonb) OR (key='office_policy' AND value->>'enabled'='true') OR (key='communication_policy' AND value->>'enabled'='true')");
  if (outbound.length) throw new RecoveryImportError("Na import staat een automatische uitvoering nog aan: " + outbound.map(r => r.key).join(", "));
  return status;
}
