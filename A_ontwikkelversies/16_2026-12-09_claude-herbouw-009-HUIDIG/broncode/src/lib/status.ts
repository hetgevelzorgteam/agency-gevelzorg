// Read-only status for monitoring (e.g. Claude) without an owner session or the cron secret.
// Public part: is the server up, can it reach its database, which version runs. No business data.
// Detail part: only with a separate read-only bearer token (AGENCY_STATUS_TOKEN, >= 32 characters):
// aggregated counts, costs and connection states. Never names, e-mail addresses, texts or secrets.
// Nothing here writes business data, starts work or contacts a provider other than the database.
import { timingSafeEqual } from "node:crypto";
import { one, query } from "./db";
import { MONTHLY_AI_CAP_MICRO_USD, HOURLY_AI_BRAKE_MICRO_USD } from "./ai-limits";
import { classifyDatabaseError, currentOutage, noteDatabaseFailure } from "./db-health";
import { getSettings } from "./store";
import { integrations } from "./integrations";
import { officeOverview } from "./overview";
import { companyPulse, punchsitePayments } from "./company-pulse";
import { VERIFIED_FOR_SENDING_SQL } from "./contact-verification";
import { FREE_IN_SHARED_POOL_SQL } from "./prospect-pool";

/** 9 Dec 2026: where each company's leads stop on the way to a first mail, plus the last sending pass. Counts only. */
async function outreachFunnel() {
  const [rows, last] = await Promise.all([
    query<{ company_id: string; leads: number; with_address: number; qualified: number; basis: number; checked: number; pool_blocked: number; draft: number; first_mail: number }>(
      `SELECT l.company_id,count(*)::int leads,count(*) FILTER (WHERE l.contact_email<>'')::int with_address,count(*) FILTER (WHERE l.qualified)::int qualified,
         count(*) FILTER (WHERE l.contact_basis IN ('legal_entity_generic','consent'))::int basis,
         count(*) FILTER (WHERE ${VERIFIED_FOR_SENDING_SQL})::int checked,
         count(*) FILTER (WHERE ${VERIFIED_FOR_SENDING_SQL} AND NOT (${FREE_IN_SHARED_POOL_SQL}))::int pool_blocked,
         count(*) FILTER (WHERE EXISTS(SELECT 1 FROM outreach_drafts d WHERE d.lead_id=l.id))::int draft,
         count(*) FILTER (WHERE EXISTS(SELECT 1 FROM communication_outbox o WHERE o.idempotency_key='first-outreach:'||l.id))::int first_mail
       FROM leads l GROUP BY 1 ORDER BY 1`),
    one<{ value: unknown }>("SELECT value FROM settings WHERE key='outreach_last_result'"),
  ]);
  return { lastPass: last?.value || null, perCompany: Object.fromEntries(rows.map(({ company_id, ...r }) => [company_id, r])) };
}

export type DatabaseState = "ok" | "quota" | "unavailable" | "error";
export type PublicStatus = { service: "agency-de-lille"; checkedAt: string; version: string; environment: "production" | "preview" | "local"; database: DatabaseState; retryAfter: string | null; detail: "none" | "included" };

const PING_CACHE_MS = 60_000;
const cache = globalThis as unknown as { agencyStatusPing?: { at: number; state: DatabaseState; retryAfter: string | null } };

export function statusTokenMatches(header: string | null, expected = process.env.AGENCY_STATUS_TOKEN): "none" | "valid" | "invalid" {
  if (!header) return "none";
  // A missing or short server token disables the detail tier entirely.
  if (!expected || expected.length < 32) return "invalid";
  const supplied = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(supplied), b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b) ? "valid" : "invalid";
}

/** One cheap query at most once per minute per server process; a known outage is answered without contacting the database. */
export async function databaseState(now = Date.now()): Promise<{ state: DatabaseState; retryAfter: string | null }> {
  const outage = currentOutage(now);
  if (outage) return { state: outage.kind === "quota" ? "quota" : "unavailable", retryAfter: outage.retryAfter };
  const cached = cache.agencyStatusPing;
  if (cached && now - cached.at < PING_CACHE_MS) return { state: cached.state, retryAfter: cached.retryAfter };
  let result: { state: DatabaseState; retryAfter: string | null };
  try { await one("SELECT 1 AS ok"); result = { state: "ok", retryAfter: null }; }
  catch (error) {
    const kind = classifyDatabaseError(error);
    if (kind) { noteDatabaseFailure(error); const known = currentOutage(); result = { state: kind === "quota" ? "quota" : "unavailable", retryAfter: known?.retryAfter || null }; }
    else result = { state: "error", retryAfter: null };
  }
  cache.agencyStatusPing = { at: now, ...result };
  return result;
}

export function clearStatusCache() { cache.agencyStatusPing = undefined; }

function environment(): PublicStatus["environment"] {
  if (process.env.VERCEL_ENV === "production") return "production";
  if (process.env.VERCEL) return "preview";
  return "local";
}

export async function publicStatus(detail: PublicStatus["detail"] = "none"): Promise<PublicStatus> {
  const db = await databaseState();
  return { service: "agency-de-lille", checkedAt: new Date().toISOString(), version: (process.env.VERCEL_GIT_COMMIT_SHA || "lokaal").slice(0, 7), environment: environment(), database: db.state, retryAfter: db.retryAfter, detail };
}

/** Aggregates only. Deliberately leaves out lead names, mailbox addresses, task texts and error bodies. */
export async function detailedStatus() {
  const settings = await getSettings();
  const o = await officeOverview(settings.paused);
  const [connections, roots, today, stuck, companies, payments, outreach] = await Promise.all([
    integrations(),
    query<{ status: string; count: number }>("SELECT status,count(*)::int count FROM assignments WHERE parent_id IS NULL GROUP BY status"),
    query<{ status: string; count: number }>("SELECT status,count(*)::int count FROM assignments WHERE parent_id IS NULL AND operational_day=$1 GROUP BY status", [o.today]),
    query<{ id: string; company_id: string; status: string; error_code: string | null; error_message: string | null; updated_at: string }>("SELECT id,company_id,status,error_code,left(error_message,240) error_message,updated_at::text FROM assignments WHERE parent_id IS NULL AND status IN ('waiting_budget','waiting_configuration','waiting_approval','failed','paused') ORDER BY updated_at DESC LIMIT 20"),
    companyPulse(),
    punchsitePayments(),
    outreachFunnel().catch(error => ({ error: error instanceof Error ? error.message.slice(0, 200) : "onbekend" })),
  ]);
  const byStatus = (rows: { status: string; count: number }[]) => Object.fromEntries(rows.map(r => [r.status, r.count]));
  const working = o.agents.filter(a => a.active > 0).length, blocked = o.agents.filter(a => a.blocked > 0).length;
  return {
    mode: o.mode,
    recoveryCopyOf: o.recovery?.backupCreatedAt || null,
    office: { paused: settings.paused, dailyWorkEnabled: o.office.enabled, communicationEnabled: o.office.communicationEnabled, b2bContinuous: o.office.b2bContinuous },
    localWork: o.localWork ? { available: o.localWork.available, enabled: o.localWork.mode?.enabled === true, aiKeyPresent: o.localWork.aiKeyPresent, lastClock: o.localWork.heartbeat ? { at: o.localWork.heartbeat.at, status: o.localWork.heartbeat.status } : null } : null,
    today: { day: o.today, tasksByStatus: byStatus(today) },
    tasksByStatus: byStatus(roots),
    employees: { total: o.agents.length, withActiveWork: working, withBlockedWork: blocked },
    openIssues: o.issues.length,
    // Why work stands still (30 Nov 2026): codes and short reasons only, behind the status token.
    stuck,
    issues: o.issues.slice(0, 20).map(i => ({ kind: i.kind, task: i.task_id, agent: i.agent_id, body: i.body.slice(0, 240), at: i.created_at })),
    lastSavedAt: o.lastSavedAt, lastServerCheckAt: o.lastServerCheckAt, nextRun: o.nextRun,
    costs: { todayUsd: o.costs.todayMicroUsd / 1e6, monthUsd: o.costs.monthMicroUsd / 1e6, reservedUsd: o.costs.reservedMicroUsd / 1e6, monthCapUsd: MONTHLY_AI_CAP_MICRO_USD / 1e6, hourBrakeUsd: HOURLY_AI_BRAKE_MICRO_USD / 1e6, grant: o.costs.grant ? { usd: o.costs.grant.grantMicroUsd / 1e6, validUntil: o.costs.grant.validUntil, checkedAt: o.costs.grant.checkedAt } : null },
    crm: { total: o.crm.total, qualified: o.crm.qualified, contactVerified: o.crm.contactVerified, byStatus: o.crm.byStatus },
    inbox: { mailboxes: o.inbox.mailboxes.length, mailboxesConnected: o.inbox.mailboxes.filter(m => m.status === "connected").length, openCases: o.inbox.openCases, outbox: o.inbox.outbox, whatsapp: o.inbox.whatsapp },
    connections: Object.fromEntries(connections.map(c => [c.id, c.status])),
    // Per company (8 Dec 2026): mail in and out, website requests, leads and the introduction switch; counts only.
    companies,
    punchsitePayments: payments,
    outreach,
  };
}
