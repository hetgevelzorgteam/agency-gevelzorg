// Daily B2B rounds for the brand companies (owner 28 Nov 2026, ±20.00: "hoe activeren we alles in volle snee ...
// verkopen aan projectontwikkelaars, renovatiebedrijven, vastgoedinvesteerders ... met minimale inbreng").
// Plan: docs/ACTIVATIE-VOLLE-SNEE.md. Each round is the existing manager initiative of a brand's B2B manager, whose own
// prospector and closer prepare target lists and draft mails. Nothing is sent: sending waits for the brand mailbox and
// the owner's rule per brand. Golden rule: no ad spend (brand ad caps stay 0).
//
// Budget share inside the agency's USD 4 per Belgian day (local-work.ts, reserved per AI step in budget.ts):
//   GevelZorg (managers, daily planning, B2B)  ≈ USD 2.8 as before
//   De Lille Ventures                          ≤ USD 0.40 (one round, ventures-company.ts)
//   Brands                                     ≤ USD 0.60 (two rounds of at most USD 0.30)
// Brand rounds start from 10.00 so GevelZorg's morning work reserves first; budget.ts stops everything at USD 4.
import { one, query } from "./db";
import { event } from "./store";
import { localOfficeTime } from "./office-clock";

/** Brands that work B2B in the daily rounds. Pleisterwerken stays idle until its name and offer are decided. */
export const ROUND_BRANDS = ["keukensvoordeel", "ramen-en-deurenvoordeel", "badkamervoordeel", "binnendeurenvoordeel", "steigerdirect"];
export const BRAND_ROUNDS_PER_DAY = 2;
export const BRAND_ROUND_LIMIT_MICRO_USD = 300_000;
const START_MINUTE = 600; // 10.00 Belgian time

/** Today's brands: a fixed cycle, two a day, so each of the five brands gets a round every two or three days. */
export function brandsForDay(day: string) {
  const start = (Math.floor(Date.parse(day + "T12:00:00Z") / 86_400_000) * BRAND_ROUNDS_PER_DAY) % ROUND_BRANDS.length;
  return Array.from({ length: BRAND_ROUNDS_PER_DAY }, (_, i) => ROUND_BRANDS[(start + i) % ROUND_BRANDS.length]);
}

export async function brandAutonomy() {
  const row = await one<{ value: { enabled?: boolean } }>("SELECT value FROM settings WHERE key='brand_autonomy'");
  return { enabled: row?.value?.enabled !== false };
}
export async function setBrandAutonomy(enabled: boolean, actorId: string) {
  await query("INSERT INTO settings(key,value) VALUES('brand_autonomy',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb", [JSON.stringify({ enabled, at: new Date().toISOString(), actorId })]);
  await event({ companyId: null, actorId, kind: "manager_autonomy", message: enabled ? "Merkrondes weer aan: elke dag twee B2B-rondes, om beurten per merk, elk hoogstens USD 0,30." : "Merkrondes gepauzeerd; gesprekken en opdrachten aan de merkteams blijven mogelijk." });
  return brandAutonomy();
}

// Owner brief 8 Dec 2026 ("leads eerst"): measured on production, the five brands had 0 leads. Their rounds were report
// rounds without web research, and a round without new input was skipped, so an empty CRM stayed empty for good.
// Now the brand prospector really searches and fills the CRM, and a brand short of usable leads never skips its round.
/** Leads with a published generic address below which a brand's B2B round always runs. */
export const BRAND_LEAD_FLOOR = 25;
/** Pure: the brand's own prospector in an initiative round does real web research and registers prospects. */
export function isBrandFinder(companyId: string, agentId: string, workKind: string | null | undefined) {
  return workKind === "office_initiative" && ROUND_BRANDS.includes(companyId) && agentId === companyId + "-b2b-prospector";
}
/** True for a brand B2B manager whose active prospector has fewer than BRAND_LEAD_FLOOR usable leads. */
export async function brandNeedsLeads(managerId: string, companyId: string | null | undefined) {
  if (!companyId || !ROUND_BRANDS.includes(companyId) || managerId !== companyId + "-b2b-manager") return false;
  if (!await one("SELECT id FROM employees WHERE id=$1 AND role='specialist'", [companyId + "-b2b-prospector"])) return false;
  const row = await one<{ n: number }>("SELECT count(*)::int n FROM leads WHERE company_id=$1 AND contact_email<>'' AND objection=''", [companyId]);
  return (row?.n || 0) < BRAND_LEAD_FLOOR;
}

/** Called from the office tick after GevelZorg and Ventures. Only active brand B2B managers (not paused as reserve). */
export async function planBrandInitiatives(now = new Date()) {
  if (!(await brandAutonomy()).enabled) return [];
  const local = localOfficeTime(now);
  if (local.minute < START_MINUTE) return [];
  const { createInitiative } = await import("./team-growth");
  const created: string[] = [];
  // Owner 8 Dec 2026: a brand short of usable leads searches every day, not only on its turn in the cycle.
  const short: string[] = [];
  for (const b of ROUND_BRANDS) if (await brandNeedsLeads(b + "-b2b-manager", b)) short.push(b);
  for (const brand of [...new Set([...brandsForDay(local.day), ...short])]) {
    const managerId = brand + "-b2b-manager";
    if (!await one("SELECT id FROM employees WHERE id=$1 AND role='manager'", [managerId])) continue;
    const id = await createInitiative(managerId, "automatisch", "office-scheduler", now, BRAND_ROUND_LIMIT_MICRO_USD);
    if (id) created.push(id);
  }
  return created;
}
