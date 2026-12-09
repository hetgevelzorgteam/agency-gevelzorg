// Owner overview: everything here is read from persisted records. No estimates are invented.
import { query, one } from "./db";
import { localOfficeTime, officeInstant, officeOpen, nextOfficeOpening, addOfficeDay } from "./office-clock";
import type { RecoveryStatus } from "./recovery-import";
import { localWorkState, type LocalWorkState } from "./local-work";
import type { AdvertisingBudget } from "./advertising-budget";

export type AgentWork = {
  id: string; active: number; blocked: number; completed: number; results: number;
  current_task: { id: string; title: string; status: string; phase: string; updated_at: string; error_message: string | null } | null;
  last_result: { id: string; title: string; kind: string; created_at: string } | null;
};
export type OfficeIssue = { id: string; task_id: string | null; agent_id: string | null; kind: string; body: string; created_at: string };
export type Overview = {
  generatedAt: string;
  mode: "recovery" | "local" | "online";
  recovery: RecoveryStatus | null;
  localWork: LocalWorkState | null;
  today: string;
  advertising: AdvertisingBudget | null;
  lastSavedAt: string | null;
  lastServerCheckAt: string | null;
  office: { enabled: boolean; infrastructureApproved: boolean; dailyAiLimitMicroUsd: number; infrastructureMonthlyCents: number; infrastructureEvidence: string; communicationEnabled: boolean; b2bContinuous: boolean };
  nextRun: { at: string | null; label: string };
  issues: OfficeIssue[];
  agents: AgentWork[];
  costs: { todayMicroUsd: number; monthMicroUsd: number; totalMicroUsd: number; reservedMicroUsd: number; measuredTokens: number; grant: { grantMicroUsd: number; validUntil: string; checkedAt: string; source: string } | null };
  crm: { total: number; qualified: number; contactVerified: number; byStatus: Record<string, number>; recent: { id: string; name: string; status: string; updated_at: string }[] };
  inbox: { mailboxes: { id: string; email: string; agent_id: string | null; status: string; last_checked_at: string | null; last_error: string | null }[]; openCases: number; outbox: Record<string, number>; ownerEmail: string; whatsappNumber: string; whatsapp: { configured: boolean; inboundVerified: boolean; repliesAuthorized: boolean } };
};

type Policy = { enabled?: boolean; infrastructureApproved?: boolean; dailyAiLimitMicroUsd?: number; infrastructureMonthlyCents?: number; infrastructureEvidence?: string };
type CommunicationPolicy = { enabled?: boolean; b2bContinuous?: boolean; ownerEmail?: string; whatsappNumber?: string };

export function nextScheduledRun(input: { enabled: boolean; infrastructureApproved: boolean; paused: boolean; recovery: boolean; b2bContinuous: boolean; localWork?: boolean }, now = new Date()): Overview["nextRun"] {
  if (input.recovery && !input.localWork) return { at: null, label: "Geen automatische uitvoering: dit is een lokale herstelkopie. Start de lokale werkdag om intern werk toe te laten." };
  if (input.localWork && !input.paused && input.enabled) {
    if (officeOpen(now)) return { at: new Date(now.getTime() + 10 * 60_000).toISOString(), label: "Lokale werkdag: de klok op deze pc controleert elke 10 minuten en vult de werkvoorraad aan (07.30–19.30, alleen zolang de app draait)." };
    return { at: nextOfficeOpening(now).toISOString(), label: "Lokale werkdag hervat om 07.30 uur, als deze pc en de lokale app dan aanstaan." };
  }
  if (input.paused) return { at: null, label: "Gepauzeerd door de eigenaar. Er start geen nieuwe taakstap." };
  if (!input.enabled) return { at: null, label: "Dagwerking staat uit. Activeer ze in de Directiekamer." };
  if (!input.infrastructureApproved) return { at: null, label: "Wacht op een gecontroleerde hostinglimiet." };
  const half = 30 * 60_000;
  const nextSlot = new Date(Math.ceil((now.getTime() + 1000) / half) * half);
  if (input.b2bContinuous) return { at: nextSlot.toISOString(), label: "Volgende begrensde B2B-servercontrole (24/7, elke 30 minuten)." };
  if (officeOpen(now) && officeOpen(nextSlot)) return { at: nextSlot.toISOString(), label: "Volgende servercontrole binnen de werkuren 07.30–19.30." };
  return { at: nextOfficeOpening(now).toISOString(), label: "Volgende werkdag opent om 07.30 uur (Europe/Brussels)." };
}

export async function officeOverview(paused: boolean): Promise<Overview> {
  const { day } = localOfficeTime();
  const dayStart = officeInstant(day, 0).toISOString(), dayEnd = officeInstant(addOfficeDay(day), 0).toISOString();
  const monthStart = officeInstant(day.slice(0, 8) + "01", 0).toISOString();
  const [settings, saved, check, issues, agents, cost, grant, leads, recentLeads, mailboxes, cases, outbox, whatsappCases] = await Promise.all([
    query<{ key: string; value: unknown }>("SELECT key,value FROM settings WHERE key IN ('recovery_import','office_policy','communication_policy','advertising_budget')"),
    one<{ at: string | null }>("SELECT max(created_at) AS at FROM activities"),
    one<{ at: string | null }>("SELECT max(heartbeat_at) AS at FROM office_days"),
    query<OfficeIssue>("SELECT id,task_id,agent_id,kind,body,created_at FROM office_issues WHERE status='open' ORDER BY created_at DESC LIMIT 20"),
    query<AgentWork>(`SELECT e.id,
      (SELECT count(*)::int FROM assignments a WHERE (a.agent_id=e.id OR a.agent_id IS NULL AND a.manager_id=e.id) AND a.status IN ('queued','planning','running')) active,
      (SELECT count(*)::int FROM assignments a WHERE (a.agent_id=e.id OR a.agent_id IS NULL AND a.manager_id=e.id) AND a.status IN ('paused','waiting_configuration','waiting_budget','waiting_approval','failed')) blocked,
      (SELECT count(*)::int FROM assignments a WHERE (a.agent_id=e.id OR a.agent_id IS NULL AND a.manager_id=e.id) AND a.status='completed') completed,
      (SELECT count(*)::int FROM artifacts r WHERE r.agent_id=e.id) results,
      (SELECT json_build_object('id',a.id,'title',a.title,'status',a.status,'phase',a.phase,'updated_at',a.updated_at,'error_message',a.error_message) FROM assignments a WHERE (a.agent_id=e.id OR a.agent_id IS NULL AND a.manager_id=e.id)
        ORDER BY CASE WHEN a.status IN ('queued','planning','running') THEN 0 WHEN a.status IN ('paused','waiting_configuration','waiting_budget','waiting_approval','failed') THEN 1 ELSE 2 END,a.updated_at DESC LIMIT 1) current_task,
      (SELECT json_build_object('id',r.id,'title',r.title,'kind',r.kind,'created_at',r.created_at) FROM artifacts r WHERE r.agent_id=e.id ORDER BY r.created_at DESC LIMIT 1) last_result
      FROM employees e`),
    one<{ today: string; month: string; total: string; tokens: string; reserved: string }>(`SELECT
      COALESCE(sum(cost_micro_usd) FILTER (WHERE created_at>=$1 AND created_at<$2),0)::text AS today,
      COALESCE(sum(cost_micro_usd) FILTER (WHERE created_at>=$3),0)::text AS month,
      COALESCE(sum(cost_micro_usd),0)::text AS total,
      COALESCE(sum(input_tokens+output_tokens),0)::text AS tokens,
      (SELECT COALESCE(sum(amount_micro_usd),0)::text FROM reservations WHERE status='reserved') AS reserved
      FROM usage_records`, [dayStart, dayEnd, monthStart]),
    one<{ grant_micro_usd: number; valid_until: string; checked_at: string; source: string }>("SELECT grant_micro_usd,valid_until,checked_at,source FROM credit_snapshots ORDER BY checked_at DESC LIMIT 1"),
    query<{ status: string; count: number; qualified: number; verified: number }>("SELECT status,count(*)::int count,count(*) FILTER (WHERE qualified)::int qualified,count(*) FILTER (WHERE contact_basis<>'not_verified')::int verified FROM leads GROUP BY status"),
    query<{ id: string; name: string; status: string; updated_at: string }>("SELECT id,name,status,updated_at FROM leads ORDER BY updated_at DESC LIMIT 5"),
    query<Overview["inbox"]["mailboxes"][number]>("SELECT id,email,agent_id,status,last_checked_at,last_error FROM agency_mailboxes ORDER BY email"),
    one<{ count: number }>("SELECT count(*)::int count FROM communication_cases WHERE human_owned=false"),
    query<{ status: string; count: number }>("SELECT status,count(*)::int count FROM communication_outbox GROUP BY status"),
    one<{ count: number }>("SELECT count(*)::int count FROM communication_cases WHERE channel='whatsapp'"),
  ]);
  const values = Object.fromEntries(settings.map(row => [row.key, row.value]));
  const recovery = (values.recovery_import as RecoveryStatus | undefined) || null;
  const policy = (values.office_policy || {}) as Policy, communication = (values.communication_policy || {}) as CommunicationPolicy;
  const office = { enabled: policy.enabled === true, infrastructureApproved: policy.infrastructureApproved === true, dailyAiLimitMicroUsd: Number(policy.dailyAiLimitMicroUsd || 0), infrastructureMonthlyCents: Number(policy.infrastructureMonthlyCents || 0), infrastructureEvidence: policy.infrastructureEvidence || "", communicationEnabled: communication.enabled === true, b2bContinuous: communication.b2bContinuous === true };
  const mode: Overview["mode"] = recovery && !process.env.DATABASE_URL ? "recovery" : process.env.DATABASE_URL ? "online" : "local";
  const localWork = mode === "online" ? null : await localWorkState();
  const lastServerCheckAt = [check?.at, localWork?.heartbeat?.at].filter(Boolean).sort().pop() || null;
  return {
    generatedAt: new Date().toISOString(), mode, recovery, localWork, today: day,
    advertising: (values.advertising_budget as AdvertisingBudget | undefined) || null,
    lastSavedAt: saved?.at || null, lastServerCheckAt, office,
    nextRun: nextScheduledRun({ enabled: office.enabled, infrastructureApproved: office.infrastructureApproved, paused, recovery: mode === "recovery", b2bContinuous: office.b2bContinuous, localWork: localWork?.mode?.enabled === true }),
    issues, agents,
    costs: { todayMicroUsd: Number(cost?.today || 0), monthMicroUsd: Number(cost?.month || 0), totalMicroUsd: Number(cost?.total || 0), reservedMicroUsd: Number(cost?.reserved || 0), measuredTokens: Number(cost?.tokens || 0), grant: grant ? { grantMicroUsd: grant.grant_micro_usd, validUntil: grant.valid_until, checkedAt: grant.checked_at, source: grant.source } : null },
    crm: { total: leads.reduce((sum, row) => sum + row.count, 0), qualified: leads.reduce((sum, row) => sum + row.qualified, 0), contactVerified: leads.reduce((sum, row) => sum + row.verified, 0), byStatus: Object.fromEntries(leads.map(row => [row.status, row.count])), recent: recentLeads },
    inbox: { mailboxes, openCases: cases?.count || 0, outbox: Object.fromEntries(outbox.map(row => [row.status, row.count])), ownerEmail: communication.ownerEmail || "info@gevelzorg.be", whatsappNumber: communication.whatsappNumber || "+32470987076",
      // Same rule as Postvak: all server settings present = configured; only a real inbound message confirms the connection.
      whatsapp: { configured: Boolean(process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID && process.env.WHATSAPP_APP_SECRET && process.env.WHATSAPP_VERIFY_TOKEN), inboundVerified: (whatsappCases?.count || 0) > 0, repliesAuthorized: process.env.WHATSAPP_SERVICE_REPLIES_AUTHORIZED === "true" } },
  };
}
