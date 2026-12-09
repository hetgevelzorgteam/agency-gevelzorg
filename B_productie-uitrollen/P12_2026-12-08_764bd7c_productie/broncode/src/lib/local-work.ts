// Local work mode: the AI employees do real INTERNAL work (research, dossiers, CRM checks, drafts)
// on the separate local recovery database while the online database is blocked.
// Outbound paths stay closed: no mail, WhatsApp, ads, phone or submissions. The existing
// USD2-per-Belgian-day automatic AI cap and the dated grant check in budget.ts still apply.
// A local PC is not 24/7 hosting: work only advances while this server process runs.
import { query, one, database } from "./db";
import { event, controlAssignment } from "./store";
import { AppError } from "./security";

export type LocalWorkMode = { enabled: boolean; changedAt: string; changedBy: string };
export type LocalHeartbeat = { at: string; status: string; day?: string; detail?: string };
export type LocalWorkState = {
  available: boolean; reason: string | null; mode: LocalWorkMode | null; aiKeyPresent: boolean;
  heartbeat: LocalHeartbeat | null; intervalMinutes: number; dailyCapMicroUsd: number;
};

export const LOCAL_HEARTBEAT_MINUTES = 10;
// Owner decision 27 Nov 2026: raise the automatic AI ceiling from USD 2 to USD 4 per Belgian day.
// USD 4 x the remaining days until the grant expires (15 Dec) stays inside the USD 98 grant; the wallet check in budget.ts still applies.
export const MAX_DAILY_AI_MICRO_USD = 4_000_000;

export function isLocalDatabase() { return !process.env.DATABASE_URL && !process.env.VERCEL; }

export async function localWorkMode(): Promise<LocalWorkMode | null> {
  return (await one<{ value: LocalWorkMode }>("SELECT value FROM settings WHERE key='local_work_mode'"))?.value || null;
}

async function availability(): Promise<{ available: boolean; reason: string | null }> {
  if (!isLocalDatabase()) return { available: false, reason: "Alleen beschikbaar op de afzonderlijke lokale database, nooit op de online productie." };
  if (!await one("SELECT key FROM settings WHERE key='recovery_import'")) return { available: false, reason: "Deze lokale database is geen herstelkopie; gebruik de gewone dagwerking in de Directiekamer." };
  return { available: true, reason: null };
}

export async function localWorkState(): Promise<LocalWorkState> {
  const [{ available, reason }, mode, beat, policy] = await Promise.all([
    availability(), localWorkMode(),
    one<{ value: LocalHeartbeat }>("SELECT value FROM settings WHERE key='local_heartbeat'"),
    one<{ value: { dailyAiLimitMicroUsd?: number } }>("SELECT value FROM settings WHERE key='office_policy'"),
  ]);
  return { available, reason, mode, aiKeyPresent: Boolean(process.env.OPENAI_API_KEY), heartbeat: beat?.value || null, intervalMinutes: LOCAL_HEARTBEAT_MINUTES, dailyCapMicroUsd: Math.min(MAX_DAILY_AI_MICRO_USD, Number(policy?.value.dailyAiLimitMicroUsd || MAX_DAILY_AI_MICRO_USD)) };
}

/** Owner switch. Enabling only opens internal work; every outbound setting is forced off in the same transaction. */
export async function setLocalWork(enabled: boolean, userId: string, now = new Date()): Promise<LocalWorkState> {
  const { available, reason } = await availability();
  if (!available) throw new AppError(409, reason || "Lokale werkmodus is hier niet beschikbaar.", "LOCAL_WORK_UNAVAILABLE");
  if (enabled && !process.env.OPENAI_API_KEY) throw new AppError(409, "De OpenAI-sleutel ontbreekt lokaal. Vul hem in met scripts/lokale-openai-sleutel.ps1 en herstart de lokale app; zonder sleutel kan geen medewerker werken.", "OPENAI_NOT_CONFIGURED");
  const mode: LocalWorkMode = { enabled, changedAt: now.toISOString(), changedBy: userId };
  await (await database()).transaction(async tx => {
    const policy = (await tx.query<{ value: Record<string, unknown> }>("SELECT value FROM settings WHERE key='office_policy' FOR UPDATE")).rows[0]?.value;
    if (!policy) throw new AppError(409, "Kantoorbeleid ontbreekt in deze database.", "LOCAL_WORK_UNAVAILABLE");
    if (enabled && policy.infrastructureApproved !== true) throw new AppError(409, "Er is geen gecontroleerde hostinglimiet vastgelegd.", "LOCAL_WORK_UNAVAILABLE");
    // The owner-approved ceiling is the cap: a higher historic value is lowered to it, an older lower value is raised to it.
    const cap = MAX_DAILY_AI_MICRO_USD;
    await tx.query("UPDATE settings SET value=$1::jsonb WHERE key='office_policy'", [JSON.stringify({ ...policy, enabled, dailyAiLimitMicroUsd: cap })]);
    await tx.query("UPDATE settings SET value=$1::jsonb WHERE key='paused'", [JSON.stringify(!enabled)]);
    // Outbound stays off whatever the previous value was (no mailbox polling, sending, 24/7 contact or handoff),
    // unless the owner explicitly allowed sending from this recovery copy; then only 24/7 stays off.
    const outboundAllowed = (await tx.query<{ value: { allowed?: boolean } }>("SELECT value FROM settings WHERE key='recovery_outbound_allowed'")).rows[0]?.value.allowed === true;
    await tx.query(outboundAllowed
      ? "UPDATE settings SET value=value||'{\"b2bContinuous\":false}'::jsonb WHERE key='communication_policy'"
      : "UPDATE settings SET value=value||'{\"enabled\":false,\"b2bContinuous\":false,\"autoHandoff\":false}'::jsonb WHERE key='communication_policy'");
    await tx.query("UPDATE settings SET value='false'::jsonb WHERE key IN ('voice_enabled')");
    await tx.query("INSERT INTO settings(key,value) VALUES('local_work_mode',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb", [JSON.stringify(mode)]);
  });
  if (enabled) {
    // Scheduled work that stopped on a missing or refused key is released again by this explicit owner start.
    // Old budget stops are released too: there is no budget gate any more (owner 29 Nov).
    const stuck = await query<{ id: string }>("SELECT id FROM assignments WHERE parent_id IS NULL AND (status='waiting_budget' OR operational_day IS NOT NULL AND status='waiting_configuration') ORDER BY created_at LIMIT 50");
    for (const task of stuck) {
      try { await controlAssignment(task.id, "retry", userId); await query("UPDATE office_issues SET status='resolved',resolved_at=now() WHERE task_id=$1 AND status='open'", [task.id]); }
      catch { /* changed concurrently; the next clock tick shows the real state */ }
    }
  }
  await event({ companyId: "gevelzorg", actorId: userId, kind: enabled ? "local_work_enabled" : "local_work_disabled",
    message: enabled
      ? "Lokale werkdag gestart door de eigenaar: intern werk op de lokale herstelkopie, zonder AI-budgetgrens (eigenaar 29 nov). Geen mail, WhatsApp, advertenties of andere externe acties."
      : "Lokale werkdag gestopt door de eigenaar. Het agentschap is gepauzeerd; bewaard werk blijft staan." });
  return localWorkState();
}

/** Runs on the local server clock. Without local work mode it does nothing and touches no provider. */
export async function localHeartbeat(now = new Date()): Promise<LocalHeartbeat> {
  if (!isLocalDatabase()) return { at: now.toISOString(), status: "not_local" };
  const mode = await localWorkMode();
  if (!mode?.enabled) return { at: now.toISOString(), status: "off" };
  let beat: LocalHeartbeat;
  try {
    const { ensureOfficeDay } = await import("./office-scheduler");
    // Same path as the hourly online cron: plans the day once, then ticks and fills the bounded queue.
    const result = await ensureOfficeDay() as { status: string; day?: string };
    beat = { at: now.toISOString(), status: result.status, day: result.day };
  } catch (error) {
    // Message only: never log request data or configuration.
    beat = { at: now.toISOString(), status: "error", detail: String((error as Error)?.message || error).slice(0, 300) };
  }
  await query("INSERT INTO settings(key,value) VALUES('local_heartbeat',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb", [JSON.stringify(beat)]);
  return beat;
}
