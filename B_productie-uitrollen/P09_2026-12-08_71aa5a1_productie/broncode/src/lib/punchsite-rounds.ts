// Correction rounds of PunchSite (owner 30 Nov 2026). Pure rules only, no database and no imports, so the studio,
// the preview page and the tests share exactly the same counting.
//  * 2 rounds included; every further round costs EUR 9,99 excl. btw and starts only after online payment.
//  * A correction is ready within 2 working days (1 with paid rush). Too late: first Elias, one working day later the owner.
//  * A silent customer: a reminder after 5 and after 10 working days, one last mail after 14 working days, then the
//    file rests. (14 calendar days would fall on the same day as 10 working days, so the steps are all working days.)
export const INCLUDED_ROUNDS = 2;
export const EXTRA_ROUND_CENTS = 999;            // excl. btw
export const BE_VAT = 0.21;
export const CORRECTION_WORKING_DAYS = 2;
export const RUSH_CORRECTION_WORKING_DAYS = 1;
export const REMINDER_WORKING_DAYS = [5, 10] as const;
export const LAST_MAIL_WORKING_DAYS = 14;

export const euro = (cents: number) => (cents / 100).toFixed(2).replace(".", ",");
/** Amount the customer pays for an extra round, btw included (Belgian btw; NL business customers follow later). */
export const extraRoundGrossCents = () => Math.round(EXTRA_ROUND_CENTS * (1 + BE_VAT));

export type RoundPlan = { round: number; included: boolean; label: string; remainingAfter: number };
/** The round a new customer wish opens, given how many rounds were already used. */
export function planRound(used: number): RoundPlan {
  const round = Math.max(0, used) + 1, included = round <= INCLUDED_ROUNDS;
  return { round, included, remainingAfter: Math.max(0, INCLUDED_ROUNDS - round),
    label: included ? "Correctieronde " + round + " van " + INCLUDED_ROUNDS : "Extra correctieronde (EUR " + euro(EXTRA_ROUND_CENTS) + " excl. btw)" };
}
/** One sentence for the customer about the rounds left, for the preview mail and page. */
export function roundsLine(used: number): string {
  const left = INCLUDED_ROUNDS - used;
  if (left >= INCLUDED_ROUNDS) return "Er zijn twee correctierondes inbegrepen. We passen alles aan en sturen u een nieuwe link.";
  if (left === 1) return "U hebt nog één correctieronde inbegrepen. Zet gerust al uw wensen in één bericht.";
  return "Uw twee inbegrepen correctierondes zijn gebruikt. Een extra ronde kost EUR " + euro(EXTRA_ROUND_CENTS) + " excl. btw; u betaalt ze online voor we beginnen.";
}

const DAY = 86_400_000;
const isWeekend = (d: Date) => d.getUTCDay() === 0 || d.getUTCDay() === 6;
/** Adds working days (Monday to Friday). Belgian public holidays are not skipped: the clock is a little strict. */
export function addWorkingDays(from: Date, days: number): Date {
  const d = new Date(from.getTime());
  let left = days;
  while (left > 0) { d.setTime(d.getTime() + DAY); if (!isWeekend(d)) left--; }
  return d;
}

export type Lateness = "op_tijd" | "elias" | "eigenaar";
/** Who must look at a correction that is still not back with the customer. */
export function lateness(createdAt: Date, now: Date, rush = false): Lateness {
  const due = addWorkingDays(createdAt, rush ? RUSH_CORRECTION_WORKING_DAYS : CORRECTION_WORKING_DAYS);
  if (now < due) return "op_tijd";
  return now < addWorkingDays(due, 1) ? "elias" : "eigenaar";
}

export type ReminderStep = "reminder_1" | "reminder_2" | "last_mail";
/** The reminder that is due now for a preview the customer has not answered, or null. Each step is sent once. */
export function reminderDue(previewSentAt: Date, now: Date, done: readonly string[]): ReminderStep | null {
  const steps: [ReminderStep, Date][] = [
    ["reminder_1", addWorkingDays(previewSentAt, REMINDER_WORKING_DAYS[0])],
    ["reminder_2", addWorkingDays(previewSentAt, REMINDER_WORKING_DAYS[1])],
    ["last_mail", addWorkingDays(previewSentAt, LAST_MAIL_WORKING_DAYS)],
  ];
  // Only the latest step that is due and not done yet: a customer never gets two reminders at once.
  const due = steps.filter(([, at]) => now >= at);
  const latest = due.at(-1);
  return latest && !done.includes(latest[0]) ? latest[0] : null;
}
