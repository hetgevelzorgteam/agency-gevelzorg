// Dagritme van elke onderneming (eigenaar 8 dec 2026): "elke ochtend 1 persoon die iedere manager oproept om taken te
// verdelen, zijn er geen taken zoek taken; elke avond dient elke manager zijn takenplan voor de volgende dag in".
//
//  * Avond (vanaf 18.00 Belgische tijd): elke actieve manager krijgt één avondronde. Die gebruikt dezelfde
//    initiatiefprompt, maar de gekozen acties worden alleen bewaard als plan voor morgen (manager_day_plans),
//    niet uitgevoerd.
//  * Ochtend (vanaf 07.30): de coördinator van elke onderneming (de bedrijfsdirecteur, anders de hoofddirecteur) roept
//    elke manager op. Een ingediend plan wordt de initiatiefronde van vandaag zonder nieuwe AI-planning (het plan staat
//    als checkpoint klaar, dus de engine verdeelt meteen de taken). Zonder plan start een gewone ronde die zelf taken
//    zoekt: een ronde wordt niet meer overgeslagen omdat er "niets nieuws" is.
// Kosten vallen onder de maandlimiet en de uurrem (ai-limits.ts). Een ronde verstuurt, publiceert of koopt niets.
import { randomUUID } from "node:crypto";
import { query, one, database } from "./db";
import { event } from "./store";
import { localOfficeTime, addOfficeDay } from "./office-clock";
import type { Employee } from "./types";

export const MORNING_MINUTE = 450; // 07.30
export const EVENING_MINUTE = 1080; // 18.00
/** Ondernemingen die de eigenaar on hold zet: geen ochtendoproep en geen avondplan. */
export const ON_HOLD_COMPANIES = ["pleisterwerken"];
export const DAYPLAN_KIND = "office_dayplan";

const SCHEMA = `CREATE TABLE IF NOT EXISTS manager_day_plans(
 manager_id text NOT NULL, for_day text NOT NULL, company_id text NOT NULL, task_id text NOT NULL, plan jsonb,
 status text NOT NULL DEFAULT 'wordt_opgesteld' CHECK(status IN ('wordt_opgesteld','ingediend','geactiveerd','leeg')),
 activated_task_id text, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY(manager_id, for_day));`;
export async function ensureDayRhythm() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

/** Pure: which part of the rhythm applies at this Belgian minute. */
export function rhythmPhase(minute: number): "nacht" | "ochtend" | "dag" | "avond" {
  if (minute >= EVENING_MINUTE) return "avond";
  if (minute >= MORNING_MINUTE) return minute < MORNING_MINUTE + 150 ? "ochtend" : "dag";
  return "nacht";
}

/** Pure: the evening prompt addition. The plan is for tomorrow and is only saved, not started. */
export function eveningInstruction(forDay: string) {
  return "AVONDPLAN: dit is niet de uitvoering van vandaag. Stel je takenplan voor morgen " + forDay + " op: welke collega doet morgen wat, in welke volgorde, met welk tastbaar resultaat. " +
    "De coördinator activeert dit plan morgenochtend om 07.30 zonder het opnieuw te bespreken. Zijn er geen openstaande taken, zoek dan zelf nieuw werk met opbrengst (nieuwe doelgroeplijst, opvolging, concepten, aanbod).";
}

async function activeManagers() {
  return query<Employee>("SELECT * FROM employees WHERE role='manager' AND (company_id IS NULL OR NOT (company_id = ANY($1::text[]))) ORDER BY company_id NULLS FIRST, id", [ON_HOLD_COMPANIES]);
}
async function coordinatorOf(companyId: string | null) {
  const director = companyId ? await one<{ id: string; name: string }>("SELECT id,name FROM employees WHERE company_id=$1 AND role='company_director' ORDER BY id LIMIT 1", [companyId]) : null;
  return director || await one<{ id: string; name: string }>("SELECT id,name FROM employees WHERE id='director'") || { id: "director", name: "De hoofddirecteur" };
}

/** Evening: one plan round per active manager for tomorrow. Idempotent per manager and day. */
export async function planEveningRounds(now = new Date()) {
  const local = localOfficeTime(now);
  if (local.minute < EVENING_MINUTE) return [];
  await ensureDayRhythm();
  const forDay = addOfficeDay(local.day), created: string[] = [];
  for (const m of await activeManagers()) {
    if (!m.department_id) continue;
    if (await one("SELECT 1 FROM manager_day_plans WHERE manager_id=$1 AND for_day=$2", [m.id, forDay])) continue;
    const company = m.company_id || "gevelzorg";
    const id = randomUUID();
    const done = await (await database()).transaction(async tx => {
      const claim = await tx.query("INSERT INTO manager_day_plans(manager_id,for_day,company_id,task_id) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING manager_id", [m.id, forDay, company, id]);
      if (!claim.rows.length) return false;
      await tx.query("INSERT INTO assignments(id,company_id,department_id,agent_id,manager_id,created_by,title,brief,status,phase,work_kind,operational_day,work_key,run_limit_micro_usd) VALUES($1,$2,$3,$4,$4,'office-scheduler',$5,$6,'queued','initiative',$7,$8,$9,200000)",
        [id, company, m.department_id, m.id, "Avondplan voor " + forDay + " · " + m.name, eveningInstruction(forDay), DAYPLAN_KIND, local.day, "dayplan:" + m.id + ":" + forDay]);
      return true;
    });
    if (!done) continue;
    await event({ companyId: company, taskId: id, agentId: m.id, kind: "dayplan_started", message: m.name + " stelt het takenplan voor morgen (" + forDay + ") op." });
    created.push(id);
  }
  return created;
}

/** Called by the engine when an evening round has its plan: keep it for tomorrow, start nothing. */
export async function submitDayPlan(taskId: string, plan: unknown, actionCount: number) {
  await ensureDayRhythm();
  await query("UPDATE manager_day_plans SET plan=$2::jsonb,status=$3,updated_at=now() WHERE task_id=$1 AND status='wordt_opgesteld'", [taskId, JSON.stringify(plan), actionCount ? "ingediend" : "leeg"]);
}

/** Morning: the coordinator calls every manager. A submitted plan becomes today's round without a new planning call. */
export async function morningCall(now = new Date()) {
  const local = localOfficeTime(now);
  if (local.minute < MORNING_MINUTE) return [];
  await ensureDayRhythm();
  const { createInitiative } = await import("./team-growth");
  const started: string[] = [];
  const called = new Set<string>();
  for (const m of await activeManagers()) {
    if (await one("SELECT 1 FROM manager_initiatives WHERE manager_id=$1 AND day=$2 AND trigger='automatisch'", [m.id, local.day])) continue;
    const plan = await one<{ plan: unknown; status: string }>("SELECT plan,status FROM manager_day_plans WHERE manager_id=$1 AND for_day=$2", [m.id, local.day]);
    const id = await createInitiative(m.id, "automatisch", "office-scheduler", now, undefined, { prefilledPlan: plan?.status === "ingediend" ? plan.plan : undefined, alwaysStart: true });
    if (!id) continue;
    if (plan?.status === "ingediend") await query("UPDATE manager_day_plans SET status='geactiveerd',activated_task_id=$3,updated_at=now() WHERE manager_id=$1 AND for_day=$2", [m.id, local.day, id]);
    const company = m.company_id || "gevelzorg";
    const coordinator = await coordinatorOf(m.company_id);
    if (!called.has(company)) { called.add(company); await event({ companyId: company, agentId: coordinator.id, kind: "morning_call", message: coordinator.name + " roept de managers op en verdeelt het werk van " + local.day + "." }); }
    await event({ companyId: company, taskId: id, agentId: coordinator.id, kind: "morning_assignment", message: plan?.status === "ingediend" ? coordinator.name + " activeert het avondplan van " + m.name + "." : coordinator.name + " vraagt " + m.name + " zelf werk te zoeken: er lag geen plan klaar." });
    started.push(id);
  }
  return started;
}

/** Overview for the dashboard: per manager the plan for today and tomorrow. */
export async function dayRhythmOverview(now = new Date()) {
  await ensureDayRhythm();
  const local = localOfficeTime(now);
  return query<{ manager_id: string; for_day: string; company_id: string; status: string }>("SELECT manager_id,for_day,company_id,status FROM manager_day_plans WHERE for_day IN ($1,$2) ORDER BY company_id,manager_id,for_day", [local.day, addOfficeDay(local.day)]);
}
