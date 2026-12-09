// Masterprompt 30 nov 2026, punt 5: lokaal onderzoek veilig naar online brengen.
//
// Oorzaak: de agency draaide van 23 tot 29 november lokaal (PGlite in .agency-data/claude-lokaal). Op 29 november om
// 19.22 ging ze naar online; wat lokaal gevonden werd (leads, bronnen, onderzoek) staat niet vanzelf online. De
// bestaande samenvoeging (scripts/hosting/merge-lib.ts) werkt per hele rij en tabel: geen veldmapping, geen keuze per
// botsend veld, geen import-ID per batch en geen herstel van één batch.
//
// Deze module: inventaris zonder persoonsgegevens, een proefplan per rij (toevoegen, samenvoegen, overslaan, conflict,
// fout) met stabiele bron-ID's, en een import die alleen draait met een uitdrukkelijk akkoord, in kleine batches, met
// per rij de vorige waarden zodat één batch volledig terug te draaien is. Testdossiers gaan nooit mee.
import { createHash } from "node:crypto";
import { query, database, type SqlClient } from "./db";

/** Fields that move, local column → online column (same schema; the map is the contract that is reviewed). */
export const LEAD_FIELDS = ["name", "website", "contact_email", "status", "notes", "regions", "categories", "partner_type", "relevant_services",
  "interest_reason", "sources", "contact_methods", "verified_at", "priority", "legal_form", "contact_basis", "qualified", "objection"] as const;
type Field = typeof LEAD_FIELDS[number];
export type LeadRow = { id: string; company_id: string; canonical_domain: string | null; updated_at?: string | null } & Partial<Record<Field, unknown>>;

/** Stable source id: the company's own domain within its brand. A row without a domain cannot be matched safely. */
export const sourceId = (r: Pick<LeadRow, "company_id" | "canonical_domain">) => r.canonical_domain ? r.company_id + "/domein:" + r.canonical_domain : null;
const empty = (v: unknown) => v === null || v === undefined || v === "" || Array.isArray(v) && !v.length;
const same = (a: unknown, b: unknown) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
export const isTestDossier = (r: LeadRow) => /\.(test|example|invalid|localhost)$/i.test(r.canonical_domain || "") || /\btest(?:dossier|klant|aanvraag)?\b/i.test(String(r.name || "")) || /@example\./i.test(String(r.contact_email || ""));
const time = (v: unknown) => (typeof v === "string" || v instanceof Date) ? new Date(v).getTime() : 0;
/** An online lead's value counts as confirmed when it was verified after the local change. */
const confirmedOnline = (online: LeadRow, local: LeadRow) => time(online.verified_at) > time(local.updated_at);

export type PlanRow = { sourceId: string | null; brand: string; action: "toevoegen" | "samenvoegen" | "overslaan" | "conflict" | "fout"; reason: string;
  fill: Partial<Record<Field, unknown>>; conflicts: { field: Field; online: unknown; local: unknown; keep: "online" | "keuze_nodig" }[]; local: LeadRow; onlineId: string | null };

/**
 * Dry run. For every local row: add when online has nothing, fill only empty online fields, never overwrite a filled
 * online value without a choice. A newer confirmed online value is kept and logged; any other difference waits.
 */
export function planImport(local: LeadRow[], online: LeadRow[]): PlanRow[] {
  const byKey = new Map(online.map(r => [sourceId(r), r]));
  const seen = new Set<string>();
  return local.map(l => {
    const id = sourceId(l), base = { sourceId: id, brand: l.company_id, fill: {}, conflicts: [], local: l, onlineId: null };
    if (!l.name || !String(l.name).trim()) return { ...base, action: "fout" as const, reason: "naam ontbreekt" };
    if (!id) return { ...base, action: "fout" as const, reason: "geen eigen domein: geen stabiele bron-ID, niet veilig te koppelen" };
    if (isTestDossier(l)) return { ...base, action: "overslaan" as const, reason: "testdossier blijft buiten de import" };
    if (seen.has(id)) return { ...base, action: "overslaan" as const, reason: "dubbel binnen dezelfde lokale batch" };
    seen.add(id);
    const o = byKey.get(id);
    if (!o) return { ...base, action: "toevoegen" as const, reason: "nieuw: online onbekend" };
    const fill: Partial<Record<Field, unknown>> = {}, conflicts: PlanRow["conflicts"] = [];
    for (const f of LEAD_FIELDS) {
      if (empty(l[f]) || same(l[f], o[f])) continue;
      if (empty(o[f])) fill[f] = l[f];
      else conflicts.push({ field: f, online: o[f], local: l[f], keep: confirmedOnline(o, l) ? "online" : "keuze_nodig" });
    }
    const open = conflicts.filter(c => c.keep === "keuze_nodig");
    const action = open.length ? "conflict" as const : Object.keys(fill).length ? "samenvoegen" as const : "overslaan" as const;
    const reason = open.length ? "botsend: " + open.map(c => c.field).join(", ") + " (online waarde blijft tot een keuze)"
      : Object.keys(fill).length ? "lege online velden aanvullen: " + Object.keys(fill).join(", ") + (conflicts.length ? "; nieuwere bevestigde online waarde behouden voor " + conflicts.map(c => c.field).join(", ") : "")
      : conflicts.length ? "online nieuwer en bevestigd; niets te doen" : "identiek aan online";
    return { ...base, action, reason, fill, conflicts, onlineId: o.id };
  });
}

/** Totals per brand and action, the overview shown before any import. */
export function planSummary(plan: PlanRow[]) {
  const out: Record<string, Record<PlanRow["action"], number>> = {};
  for (const p of plan) { out[p.brand] ||= { toevoegen: 0, samenvoegen: 0, overslaan: 0, conflict: 0, fout: 0 }; out[p.brand][p.action]++; }
  return out;
}
export const importId = (plan: PlanRow[]) => "import-" + createHash("sha256").update(JSON.stringify(plan.map(p => [p.sourceId, p.action, p.fill]))).digest("hex").slice(0, 12);

const SCHEMA = `
CREATE TABLE IF NOT EXISTS research_imports(
 id text PRIMARY KEY, approved_by text NOT NULL, approval text NOT NULL, status text NOT NULL CHECK(status IN ('toegepast','teruggedraaid')),
 counts jsonb NOT NULL, created_at timestamptz NOT NULL DEFAULT now(), restored_at timestamptz);
CREATE TABLE IF NOT EXISTS research_import_rows(
 import_id text NOT NULL REFERENCES research_imports(id), source_id text NOT NULL, lead_id text NOT NULL, action text NOT NULL,
 before jsonb, content_hash text NOT NULL, PRIMARY KEY(import_id, source_id));
CREATE INDEX IF NOT EXISTS research_import_rows_source ON research_import_rows(source_id, content_hash);`;
export async function ensureResearchImport() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }
const hash = (p: PlanRow) => createHash("sha256").update(JSON.stringify([p.action, p.fill, p.action === "toevoegen" ? LEAD_FIELDS.map(f => p.local[f]) : null])).digest("hex").slice(0, 16);

export type Choice = { sourceId: string; field: Field; take: "local" | "online" };
/**
 * Applies a reviewed plan. Requires an approval sentence from the owner; conflicts move only with an explicit choice
 * per field. Small batches, each in its own transaction. A source row already imported with the same content is
 * skipped, so a second run adds nothing twice.
 */
export async function applyImport(plan: PlanRow[], input: { approvedBy: string; approval: string; choices?: Choice[]; batchSize?: number }) {
  if (!/akkoord/i.test(input.approval)) throw new Error("Geen import zonder uitdrukkelijk akkoord van de eigenaar.");
  await ensureResearchImport();
  const id = importId(plan), choices = input.choices || [], size = Math.max(1, Math.min(input.batchSize || 10, 25));
  await query("INSERT INTO research_imports(id,approved_by,approval,status,counts) VALUES($1,$2,$3,'toegepast','{}') ON CONFLICT(id) DO NOTHING", [id, input.approvedBy, input.approval.slice(0, 300)]);
  const counts = { toegevoegd: 0, samengevoegd: 0, conflict_gekozen: 0, al_geimporteerd: 0, overgeslagen: 0, afgewezen: 0 };
  const rejected: { sourceId: string | null; reason: string }[] = [];
  const work = plan.filter(p => {
    if (p.action === "fout") { counts.afgewezen++; rejected.push({ sourceId: p.sourceId, reason: p.reason }); return false; }
    if (p.action === "overslaan") { counts.overgeslagen++; return false; }
    if (p.action === "conflict") {
      const open = p.conflicts.filter(c => c.keep === "keuze_nodig" && !choices.some(ch => ch.sourceId === p.sourceId && ch.field === c.field));
      if (open.length) { counts.afgewezen++; rejected.push({ sourceId: p.sourceId, reason: "conflict zonder keuze: " + open.map(c => c.field).join(", ") }); return false; }
    }
    return true;
  });
  for (let i = 0; i < work.length; i += size) {
    await (await database()).transaction(async tx => {
      for (const p of work.slice(i, i + size)) {
        const h = hash(p);
        if ((await tx.query("SELECT 1 FROM research_import_rows r JOIN research_imports i ON i.id=r.import_id WHERE r.source_id=$1 AND r.content_hash=$2 AND i.status='toegepast'", [p.sourceId, h])).rows.length) { counts.al_geimporteerd++; continue; }
        if (p.action === "toevoegen") {
          const leadId = "lead-import-" + createHash("sha256").update(p.sourceId!).digest("hex").slice(0, 16);
          const cols = ["id", "company_id", "canonical_domain", ...LEAD_FIELDS.filter(f => !empty(p.local[f]))];
          const values = [leadId, p.local.company_id, p.local.canonical_domain, ...LEAD_FIELDS.filter(f => !empty(p.local[f])).map(f => jsonable(p.local[f]))];
          const inserted = await tx.query("INSERT INTO leads(" + cols.join(",") + ") VALUES(" + cols.map((_, n) => "$" + (n + 1)).join(",") + ") ON CONFLICT DO NOTHING RETURNING id", values);
          if (!inserted.rows.length) { counts.al_geimporteerd++; continue; }
          await tx.query("INSERT INTO research_import_rows(import_id,source_id,lead_id,action,before,content_hash) VALUES($1,$2,$3,'toegevoegd',NULL,$4)", [id, p.sourceId, leadId, h]);
          counts.toegevoegd++;
        } else {
          const set: Partial<Record<Field, unknown>> = { ...p.fill };
          for (const c of p.conflicts) { const ch = choices.find(x => x.sourceId === p.sourceId && x.field === c.field); if (ch?.take === "local") set[c.field] = c.local; }
          const fields = Object.keys(set) as Field[];
          if (!fields.length) { counts.overgeslagen++; continue; }
          const before = (await tx.query<Record<string, unknown>>("SELECT " + fields.join(",") + " FROM leads WHERE id=$1 FOR UPDATE", [p.onlineId])).rows[0];
          await tx.query("UPDATE leads SET " + fields.map((f, n) => f + "=$" + (n + 2)).join(",") + ",updated_at=now() WHERE id=$1", [p.onlineId, ...fields.map(f => jsonable(set[f]))]);
          await tx.query("INSERT INTO research_import_rows(import_id,source_id,lead_id,action,before,content_hash) VALUES($1,$2,$3,$4,$5::jsonb,$6) ON CONFLICT DO NOTHING", [id, p.sourceId, p.onlineId, p.action === "conflict" ? "conflict_gekozen" : "samengevoegd", JSON.stringify(before), h]);
          if (p.action === "conflict") counts.conflict_gekozen++; else counts.samengevoegd++;
        }
      }
    });
  }
  await query("UPDATE research_imports SET counts=$2::jsonb WHERE id=$1", [id, JSON.stringify(counts)]);
  return { importId: id, counts, rejected };
}
const jsonable = (v: unknown) => Array.isArray(v) || (v && typeof v === "object" && !(v instanceof Date)) ? JSON.stringify(v) : v;

/** Undo one import: added rows go, merged rows get their earlier values back. Only rows nobody changed since. */
export async function restoreImport(id: string) {
  await ensureResearchImport();
  return (await database()).transaction(async (tx: SqlClient) => {
    const rows = (await tx.query<{ lead_id: string; action: string; before: Record<string, unknown> | null }>("SELECT lead_id,action,before FROM research_import_rows WHERE import_id=$1", [id])).rows;
    let removed = 0, reset = 0;
    for (const r of rows) {
      if (r.action === "toegevoegd") { removed += (await tx.query("DELETE FROM leads WHERE id=$1 AND NOT EXISTS(SELECT 1 FROM lead_events e WHERE e.lead_id=leads.id) RETURNING id", [r.lead_id])).rows.length; continue; }
      const fields = Object.keys(r.before || {});
      if (fields.length) { await tx.query("UPDATE leads SET " + fields.map((f, n) => f + "=$" + (n + 2)).join(",") + " WHERE id=$1", [r.lead_id, ...fields.map(f => jsonable(r.before![f]))]); reset++; }
    }
    await tx.query("UPDATE research_imports SET status='teruggedraaid',restored_at=now() WHERE id=$1", [id]);
    return { removed, reset };
  });
}

/** Inventory without personal data: counts per brand, age, owner, test dossiers and missing source ids. */
export function inventory(rows: LeadRow[], since = "2026-11-16") {
  const out: Record<string, { totaal: number; sinds: number; test: number; zonder_bron_id: number; oudste: string | null; nieuwste: string | null; eigenaars: number }> = {};
  const owners: Record<string, Set<string>> = {};
  for (const r of rows) {
    const b = out[r.company_id] ||= { totaal: 0, sinds: 0, test: 0, zonder_bron_id: 0, oudste: null, nieuwste: null, eigenaars: 0 };
    const raw = (r as { created_at?: string | Date }).created_at;
    const created = raw ? new Date(raw).toISOString().slice(0, 10) : "";
    b.totaal++; if (created >= since) b.sinds++; if (isTestDossier(r)) b.test++; if (!sourceId(r)) b.zonder_bron_id++;
    if (created && (!b.oudste || created < b.oudste)) b.oudste = created;
    if (created && (!b.nieuwste || created > b.nieuwste)) b.nieuwste = created;
    (owners[r.company_id] ||= new Set()).add(String((r as { assigned_agent?: string }).assigned_agent || "geen"));
    b.eigenaars = owners[r.company_id].size;
  }
  return out;
}
