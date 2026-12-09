// Every company runs its own leads and marketing rounds from inside the agency (owner 29 Nov 2026: "iedere onderneming
// gaat voorlopig puur vanuit de agency intern, los van mijn pc en Claude, knallen op leads en marketing zoals PunchSite
// nu doet"). One planner for all companies except GevelZorg (whose two managers keep planManagerInitiatives):
//  * candidates: every active manager (B2B and marketing) of every brand, PunchSite, IronDeal and De Lille Ventures;
//  * whoever waited longest goes first; on a tie PunchSite and IronDeal first (owner 28 Nov), then the rest;
//  * a manager without new input since the last round (team-roles.ts fingerprint) takes no slot and costs nothing;
//  * at most COMPANY_ROUNDS_PER_DAY rounds per Belgian day, each at most COMPANY_ROUND_LIMIT_MICRO_USD.
// Budget: 4 x USD 0.25 = USD 1.00 per day, the same share the Ventures round (0.40) and the two brand rounds (2 x 0.30)
// had before: about USD 30 a month, inside the owner's USD 100 monthly AI limit (budget.ts). Nothing is sent, published or bought.
import { query } from "./db";
import { localOfficeTime } from "./office-clock";
import { brandAutonomy } from "./brand-rounds";
import { venturesAutonomy, isVenturesFamily, PUNCHSITE_COMPANY, IRONDEAL_COMPANY } from "./ventures-company";

export const COMPANY_ROUNDS_PER_DAY = 4;
export const COMPANY_ROUND_LIMIT_MICRO_USD = 250_000;
/** Companies the owner keeps idle until a decision (Pleisterwerken: name and offer not chosen yet). */
export const IDLE_COMPANIES = ["pleisterwerken"];
const START_MINUTE = 600; // 10.00 Belgian time: GevelZorg's morning work reserves first

export type Candidate = { id: string; company_id: string; last_day: string | null };

/** Pure: the order in which managers get today's slots. Never-run first, then oldest round, then owner priority. */
export function roundOrder(candidates: Candidate[]): Candidate[] {
  const priority = (c: Candidate) => c.company_id === PUNCHSITE_COMPANY || c.company_id === IRONDEAL_COMPANY ? 0 : 1;
  return [...candidates].sort((a, b) => (a.last_day || "").localeCompare(b.last_day || "") || priority(a) - priority(b) || a.id.localeCompare(b.id));
}

export async function planCompanyRounds(now = new Date()) {
  const local = localOfficeTime(now);
  if (local.minute < START_MINUTE) return [];
  const [brands, ventures] = await Promise.all([brandAutonomy(), venturesAutonomy()]);
  const used = (await query<{ n: number }>("SELECT count(*)::int n FROM manager_initiatives i JOIN employees e ON e.id=i.manager_id WHERE i.day=$1 AND i.trigger='automatisch' AND e.company_id<>'gevelzorg'", [local.day]))[0]?.n || 0;
  if (used >= COMPANY_ROUNDS_PER_DAY) return [];
  const managers = await query<Candidate>("SELECT e.id,e.company_id,(SELECT max(i.day) FROM manager_initiatives i WHERE i.manager_id=e.id AND i.trigger='automatisch') last_day FROM employees e WHERE e.role='manager' AND e.company_id IS NOT NULL AND e.company_id<>'gevelzorg' AND NOT (e.company_id=ANY($1::text[]))", [IDLE_COMPANIES]);
  const allowed = managers.filter(m => isVenturesFamily(m.company_id) ? ventures.enabled : brands.enabled);
  const { createInitiative } = await import("./team-growth");
  const created: string[] = [];
  for (const m of roundOrder(allowed)) {
    if (used + created.length >= COMPANY_ROUNDS_PER_DAY) break;
    if (m.last_day === local.day) continue;
    // null when the manager already has an open round, already ran today or has no new input: the slot stays free.
    const id = await createInitiative(m.id, "automatisch", "office-scheduler", now, COMPANY_ROUND_LIMIT_MICRO_USD);
    if (id) created.push(id);
  }
  return created;
}
