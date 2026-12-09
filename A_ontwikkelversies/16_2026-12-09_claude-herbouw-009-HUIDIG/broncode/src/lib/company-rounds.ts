// Every company runs its own leads and marketing rounds from inside the agency (owner 29 Nov 2026: "iedere onderneming
// gaat voorlopig puur vanuit de agency intern, los van mijn pc en Claude, knallen op leads en marketing zoals PunchSite
// nu doet"). One planner for all companies except GevelZorg (whose two managers keep planManagerInitiatives):
//  * candidates: every active manager (B2B and marketing) of every brand, PunchSite, IronDeal and De Lille Ventures;
//  * whoever waited longest goes first; on a tie PunchSite and IronDeal first (owner 28 Nov), then the rest;
//  * a manager without new input since the last round (team-roles.ts fingerprint) takes no slot and costs nothing;
//  * every active manager gets one automatic round per Belgian day (owner 30 Nov 2026: "volle bak leads en sales",
//    every company pushes every day, also without the owner). COMPANY_ROUNDS_PER_DAY is only a safety ceiling.
// Budget: no separate daily share any more; all AI falls under the USD 200 monthly limit and the hourly brake
// (ai-limits.ts). Nothing is sent, published or bought by a round itself.
import { query } from "./db";
import { localOfficeTime } from "./office-clock";
import { brandAutonomy } from "./brand-rounds";
import { venturesAutonomy, isVenturesFamily, PUNCHSITE_COMPANY, IRONDEAL_COMPANY } from "./ventures-company";

export const COMPANY_ROUNDS_PER_DAY = 40;
export const COMPANY_ROUND_LIMIT_MICRO_USD = 400_000;
/** Companies the owner keeps idle until a decision (Pleisterwerken: name and offer not chosen yet). */
export const IDLE_COMPANIES = ["pleisterwerken"];

export type Candidate = { id: string; company_id: string; last_day: string | null };

/** Pure: the order in which managers get today's slots. Never-run first, then oldest round, then owner priority. */
export function roundOrder(candidates: Candidate[]): Candidate[] {
  const priority = (c: Candidate) => c.company_id === PUNCHSITE_COMPANY || c.company_id === IRONDEAL_COMPANY ? 0 : 1;
  return [...candidates].sort((a, b) => (a.last_day || "").localeCompare(b.last_day || "") || priority(a) - priority(b) || a.id.localeCompare(b.id));
}

export async function planCompanyRounds(now = new Date()) {
  // Owner 9 Dec 2026: no start hour, no daily ceiling, no "already ran today"; a manager whose round finished starts the
  // next one on the next tick. Only one open round per manager (createInitiative) and the AI budget remain.
  void localOfficeTime(now);
  const [brands, ventures] = await Promise.all([brandAutonomy(), venturesAutonomy()]);
  const managers = await query<Candidate>("SELECT e.id,e.company_id,(SELECT max(i.day) FROM manager_initiatives i WHERE i.manager_id=e.id AND i.trigger='automatisch') last_day FROM employees e WHERE e.role='manager' AND e.company_id IS NOT NULL AND e.company_id<>'gevelzorg' AND NOT (e.company_id=ANY($1::text[]))", [IDLE_COMPANIES]);
  const allowed = managers.filter(m => isVenturesFamily(m.company_id) ? ventures.enabled : brands.enabled);
  const { createInitiative } = await import("./team-growth");
  const created: string[] = [];
  for (const m of roundOrder(allowed)) {
    // null when the manager already has an open round, already ran today or has no new input: the slot stays free.
    const id = await createInitiative(m.id, "automatisch", "office-scheduler", now, COMPANY_ROUND_LIMIT_MICRO_USD);
    if (id) created.push(id);
  }
  return created;
}
