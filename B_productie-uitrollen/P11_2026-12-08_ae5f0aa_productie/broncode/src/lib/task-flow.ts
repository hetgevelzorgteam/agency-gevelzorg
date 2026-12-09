// Doorloop van aangestuurde opdrachten (29 november 2026): elke opdracht eindigt in een resultaat
// of in een blokkade met de concrete eigenaarshandeling. Alleen lezen en tekst; geen AI-kosten.
import { query } from "./db";

const OPEN = ["queued", "planning", "running"];
const BLOCKED = ["failed", "waiting_configuration", "waiting_budget", "waiting_approval", "paused"];

/** Concrete handeling voor de eigenaar bij een gestopte opdracht. Nooit leeg. */
export function ownerAction(status: string, code: string | null | undefined): string {
  const c = code || "";
  if (status === "waiting_budget") return "Budgetstop (maandlimiet USD 200 of noodrem USD 5 per uur); de reden met bedragen staat in het beslislog. Bij de noodrem vertrekt de opdracht vanzelf zodra het uur voorbij is; bij de maandlimiet na verhoging of volgende maand.";
  if (status === "waiting_configuration") return c === "OPENAI_NOT_CONFIGURED"
    ? "OpenAI-sleutel ontbreekt op deze server. Vul hem in (lokaal: scripts/lokale-openai-sleutel.ps1, online: Vercel-omgeving) en kies daarna 'Opnieuw'."
    : "OpenAI weigert de aanvraag (sleutel of tegoed). Controleer sleutel en tegoed bij OpenAI en kies daarna 'Opnieuw'.";
  if (status === "waiting_approval") return "Wacht op jouw besluit: open de opdracht en keur goed of stop.";
  if (status === "paused") return "Door jou gepauzeerd. Kies 'Hervatten' of 'Stoppen'.";
  if (c === "PLAN_INVALID" || c === "PLAN_INCOMPLETE") return "De manager maakte geen bruikbare taakverdeling. Kies 'Opnieuw' (het team wordt dan automatisch ingedeeld) of stop de opdracht.";
  if (c === "NO_SPECIALISTS") return "Deze afdeling heeft geen actieve medewerker. Wijs de opdracht toe aan een medewerker of activeer een profiel in het team.";
  if (c === "WORKFLOW_INTERRUPTED" || c === "WORKFLOW_START_FAILED" || c === "WORKFLOW_START_UNCERTAIN") return "Server werd onderbroken. Het herstel probeert het zelf (hoogstens twee keer); lukt dat niet, kies dan 'Opnieuw'.";
  if (c === "RECOVERY_BLOCKED") return "Twee automatische herstelpogingen mislukt. Bekijk de activiteit van de opdracht en kies 'Opnieuw' of 'Stoppen'.";
  return "Bekijk de foutmelding in de opdracht en kies 'Opnieuw' of 'Stoppen'.";
}

export type Blocker = { taskId: string; title: string; companyId: string; agentId: string | null; status: string; code: string | null; reason: string; action: string; since: string };
export type TaskFlow = {
  open: number; running: number; neverPicked: number; stalled: number; blocked: number;
  completed7d: number; completedWithoutResult7d: number; medianHours7d: number | null;
  blockers: Blocker[];
};

/** Stand van alle hoofdopdrachten. "Nooit opgepakt": in de wachtrij zonder serverrun, langer dan een uur.
 *  "Stil": een serverrun bestaat, maar al 30 minuten geen vastgelegde voortgang. */
export async function taskFlow(): Promise<TaskFlow> {
  const [counts, blockers] = await Promise.all([
    query<{ open: number; running: number; never: number; stalled: number; blocked: number; done: number; empty: number; median: string | null }>(`SELECT
      count(*) FILTER (WHERE status = ANY($1))::int open,
      count(*) FILTER (WHERE status IN ('planning','running'))::int running,
      count(*) FILTER (WHERE status='queued' AND run_id IS NULL AND created_at<now()-interval '1 hour')::int never,
      count(*) FILTER (WHERE status = ANY($1) AND run_id IS NOT NULL AND updated_at<now()-interval '30 minutes')::int stalled,
      count(*) FILTER (WHERE status = ANY($2))::int blocked,
      count(*) FILTER (WHERE status='completed' AND completed_at>now()-interval '7 days')::int done,
      count(*) FILTER (WHERE status='completed' AND completed_at>now()-interval '7 days' AND work_kind IS DISTINCT FROM 'conversation' AND work_kind IS DISTINCT FROM 'kbo_finder' AND NOT EXISTS(SELECT 1 FROM artifacts r WHERE r.task_id=a.id))::int empty,
      (percentile_cont(0.5) WITHIN GROUP (ORDER BY extract(epoch FROM completed_at-created_at)/3600) FILTER (WHERE status='completed' AND completed_at>now()-interval '7 days'))::text median
      FROM assignments a WHERE parent_id IS NULL`, [OPEN, BLOCKED]),
    query<{ id: string; title: string; company_id: string; agent_id: string | null; manager_id: string | null; status: string; error_code: string | null; error_message: string | null; updated_at: string }>(
      `SELECT id,title,company_id,agent_id,manager_id,status,error_code,error_message,updated_at::text FROM assignments WHERE parent_id IS NULL AND status = ANY($1) ORDER BY updated_at LIMIT 30`, [BLOCKED]),
  ]);
  const c = counts[0];
  return {
    open: c?.open || 0, running: c?.running || 0, neverPicked: c?.never || 0, stalled: c?.stalled || 0, blocked: c?.blocked || 0,
    completed7d: c?.done || 0, completedWithoutResult7d: c?.empty || 0, medianHours7d: c?.median == null ? null : Math.round(Number(c.median) * 100) / 100,
    blockers: blockers.map(b => ({ taskId: b.id, title: b.title, companyId: b.company_id, agentId: b.agent_id || b.manager_id, status: b.status, code: b.error_code,
      reason: (b.error_message || "Geen foutmelding vastgelegd.").slice(0, 300), action: ownerAction(b.status, b.error_code), since: b.updated_at })),
  };
}

/** Taakverdeling van een manager: onbekende of dubbele medewerkers worden overgeslagen in plaats van de hele
 *  opdracht te laten mislukken. Een kleine afdeling (1 of 2 specialisten) kan zo gewoon plannen. */
export function usablePlan<T extends { agentId: string }>(items: T[], roster: string[]): { kept: T[]; dropped: string[] } {
  const allowed = new Set(roster), seen = new Set<string>(), kept: T[] = [], dropped: string[] = [];
  for (const item of items) {
    if (!allowed.has(item.agentId) || seen.has(item.agentId)) { dropped.push(item.agentId); continue; }
    seen.add(item.agentId); kept.push(item);
  }
  return { kept, dropped };
}
