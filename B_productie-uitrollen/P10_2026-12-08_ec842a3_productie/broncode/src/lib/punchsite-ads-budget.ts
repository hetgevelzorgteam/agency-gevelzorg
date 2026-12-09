// Eén bron van waarheid voor het Meta-advertentiebudget van PunchSite (afgesproken tussen studio-, advertentie- en
// Facebooksessie, 30 nov 2026). Besluiten van de eigenaar:
//  1. Meta-test: "Ja, €5/dag 14 dagen" (30 nov), hoogstens €70, stopregel €50 zonder betaalde bestelling. Start op de
//     dag dat de eigenaar de campagne goedkeurt (startAt). Wordt alleen gezet na zijn eigen ja.
//  2. Daarna de verdienregel (29 nov): €0 zonder betaalde bestelling, anders hoogstens 50% van de omzet excl. btw van de
//     vorige maand, nooit meer dan €150 per maand.
// Standaard staat het testbudget op 0: zonder ja van de eigenaar geeft deze module geen euro vrij.
import { query, one } from "./db";
import { event } from "./store";
import { PUNCHSITE_COMPANY } from "./ventures-company";

export const STOP_WITHOUT_ORDER_CENTS = 5_000;
export const MONTHLY_CEILING_CENTS = 15_000;
const KEY = "punchsite_ads_budget";

export type AdsBudget = { dailyCents: number; days: number | null; startAt: string | null; stopWithoutOrderCents: number; setBy?: string; setAt?: string };

export async function punchsiteAdsBudget(): Promise<AdsBudget> {
  const v = (await one<{ value: Partial<AdsBudget> }>("SELECT value FROM settings WHERE key=$1", [KEY]))?.value || {};
  return { dailyCents: v.dailyCents ?? 0, days: v.days ?? null, startAt: v.startAt ?? null, stopWithoutOrderCents: STOP_WITHOUT_ORDER_CENTS, setBy: v.setBy, setAt: v.setAt };
}
/** Alleen na een uitdrukkelijk ja van de eigenaar. startAt: Brusselse dag JJJJ-MM-DD (de dag van zijn goedkeuring). */
export async function setPunchsiteAdsBudget(input: { dailyCents: number; days: number | null; startAt?: string | null }, actor: string) {
  if (!Number.isInteger(input.dailyCents) || input.dailyCents < 0 || input.dailyCents > 2000) throw new Error("Dagbudget moet tussen €0 en €20 liggen.");
  if (input.days !== null && (!Number.isInteger(input.days) || input.days < 1 || input.days > 90)) throw new Error("Looptijd moet tussen 1 en 90 dagen liggen.");
  if (input.startAt && !/^\d{4}-\d{2}-\d{2}$/.test(input.startAt)) throw new Error("Startdatum als JJJJ-MM-DD.");
  const value: AdsBudget = { dailyCents: input.dailyCents, days: input.days, startAt: input.startAt || null, stopWithoutOrderCents: STOP_WITHOUT_ORDER_CENTS, setBy: actor, setAt: new Date().toISOString() };
  await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb", [KEY, JSON.stringify(value)]);
  await event({ companyId: PUNCHSITE_COMPANY, kind: "ads_budget", message: `Advertentiebudget PunchSite: €${(input.dailyCents / 100).toFixed(2)} per dag${input.days ? `, ${input.days} dagen` : ""}${input.startAt ? `, vanaf ${input.startAt}` : ""}. Gezet door ${actor}. Stopregel: €50 zonder betaalde bestelling.` });
  return value;
}

/** Pure: het toegelaten maandbudget volgens de verdienregel. */
export function allowedMonthlyCents(firstPaidOrder: boolean, previousMonthRevenueCents: number) {
  if (!firstPaidOrder) return 0;
  return Math.max(0, Math.min(MONTHLY_CEILING_CENTS, Math.floor(previousMonthRevenueCents / 2)));
}

const addDays = (day: string, n: number) => new Date(Date.parse(day + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);
export type Decision = { mode: "test" | "regel"; dailyCents: number; capCents: number; reason: string };

/**
 * Pure: wat de automaat vandaag mag. Tijdens het testvenster (startAt tot startAt + days) geldt de test, ook vóór de
 * eerste bestelling: dagbudget hoogstens dailyCents, totaal hoogstens dailyCents × days, en pauze zodra €50 is
 * uitgegeven zonder betaalde bestelling. Het dagbudget houdt rekening met Meta's toegelaten overschrijding (tot 75%
 * per dag), zodat ook een dure laatste dag binnen het maximum blijft. Buiten het venster: de verdienregel per maand.
 */
export function budgetDecision(i: { budget: AdsBudget; today: string; firstPaid: boolean; paidOrderSinceStart: boolean; previousMonthRevenueCents: number; spentSinceStartCents: number; spentThisMonthCents: number; daysLeftInMonth: number }): Decision {
  const b = i.budget;
  const inTest = b.dailyCents > 0 && b.startAt !== null && i.today >= b.startAt && (b.days === null || i.today < addDays(b.startAt, b.days));
  if (inTest) {
    const cap = b.days === null ? MONTHLY_CEILING_CENTS : b.dailyCents * b.days;
    if (!i.paidOrderSinceStart && i.spentSinceStartCents >= b.stopWithoutOrderCents) return { mode: "test", dailyCents: 0, capCents: cap, reason: `stopregel: €${(b.stopWithoutOrderCents / 100).toFixed(0)} uitgegeven zonder betaalde bestelling` };
    const left = cap - i.spentSinceStartCents;
    const daily = Math.min(b.dailyCents, Math.floor(left / 1.75));
    return daily >= 100 ? { mode: "test", dailyCents: daily, capCents: cap, reason: "test loopt" } : { mode: "test", dailyCents: 0, capCents: cap, reason: "testbudget op" };
  }
  const allowed = allowedMonthlyCents(i.firstPaid, i.previousMonthRevenueCents);
  const left = allowed - i.spentThisMonthCents;
  const daily = left > 0 && i.daysLeftInMonth > 0 ? Math.floor(left / i.daysLeftInMonth / 1.75) : 0;
  if (allowed === 0) return { mode: "regel", dailyCents: 0, capCents: 0, reason: "geen budget: nog geen betaalde bestelling of geen omzet vorige maand" };
  return daily >= 100 ? { mode: "regel", dailyCents: daily, capCents: allowed, reason: "verdienregel" } : { mode: "regel", dailyCents: 0, capCents: allowed, reason: "maandbudget op" };
}
