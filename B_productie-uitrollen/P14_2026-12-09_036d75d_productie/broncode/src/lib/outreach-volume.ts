// Owner 8 Dec 2026: "zonder een rem op een x aantal emails per dag of een akkoord hier of daar". The fixed daily cap the
// owner had to set per company is replaced by a volume that grows by itself, week by week, as long as the measured
// delivery stays healthy. The only brake left is the one that protects the sending domains: complaints or many bounces
// drop a company to a safe level by itself, and it climbs again once the last 14 days are clean. No owner step needed.
import { one, query } from "./db";
import { event } from "./store";
import { localOfficeTime } from "./office-clock";
import { bouncedRecipient, hardBounce } from "./punchsite-dossiers";
import { PUNCHSITE_RAMP } from "./punchsite-outreach-rules";
import { PUNCHSITE_COMPANY } from "./ventures-company";

/** First contacts and follow-ups per working day, by week since the company's outreach went on. Week 6+ stays at 100,
 *  about what one Google Workspace mailbox sends safely to new contacts. */
export const AUTONOMOUS_RAMP = [10, 20, 35, 50, 75, 100] as const;
/** Level a company falls back to after a complaint or a bounce rate of 5% or more. */
export const SAFE_LEVEL = 5;
export const MEASURE_DAYS = 14;

export type Delivery = { sent: number; bounced: number; complaints: number; replies: number };
export type Volume = { limit: number; step: "opbouw" | "vasthouden" | "veilige stand"; reason: string };

const dayNumber = (day: string) => Math.floor(Date.parse(day + "T12:00:00Z") / 86_400_000);

/** Pure: today's ramp level for a company, given the first office day of its outreach. */
export function rampLevel(companyId: string, startDay: string, day: string, previousWeek = false) {
  const ramp: readonly number[] = companyId === PUNCHSITE_COMPANY ? PUNCHSITE_RAMP : AUTONOMOUS_RAMP;
  const week = Math.max(0, Math.floor((dayNumber(day) - dayNumber(startDay)) / 7) - (previousWeek ? 1 : 0));
  return ramp[Math.min(ramp.length - 1, week)];
}

/** Pure: the measured delivery decides whether the ramp may go on. Too little measured (under 20 sent) never brakes. */
export function volumeFor(m: Delivery, ramp: number, previous: number): Volume {
  const rate = m.sent ? m.bounced / m.sent : 0, pct = (rate * 100).toFixed(1);
  if (m.complaints > 0) return { limit: Math.min(SAFE_LEVEL, ramp), step: "veilige stand", reason: `${m.complaints} spamklacht(en) in ${MEASURE_DAYS} dagen: tijdelijk ${SAFE_LEVEL} per dag tot de meting weer schoon is.` };
  if (m.sent >= 20 && rate >= 0.05) return { limit: Math.min(SAFE_LEVEL, ramp), step: "veilige stand", reason: `Bounce ${pct}% (${m.bounced}/${m.sent}): onbestaande adressen staan op de afmeldlijst, tijdelijk ${SAFE_LEVEL} per dag.` };
  if (m.sent >= 20 && rate >= 0.02) return { limit: Math.min(previous, ramp), step: "vasthouden", reason: `Bounce ${pct}%: volume blijft op ${Math.min(previous, ramp)} tot het onder 2% zakt.` };
  return { limit: ramp, step: "opbouw", reason: m.sent ? `Bounce ${pct}%, geen klachten, ${m.replies} reactie(s): opbouw gaat door.` : "Opbouw: nog niets gemeten." };
}

const BOUNCE_SQL = `(sender ~* '(mailer-daemon|postmaster)' OR subject ~* '(undeliver|delivery status notification|delivery (has )?failed|niet bezorgd|onbestelbaar|returned mail|mail delivery failed)')`;

/** Measured over the last 14 days: sent outreach, bounces, spam complaints and replies from contacted leads. */
export async function deliveryOf(companyId: string): Promise<Delivery> {
  const since = `now()-interval '${MEASURE_DAYS} days'`;
  const sent = await one<{ n: number }>(`SELECT count(*)::int n FROM communication_outbox WHERE company_id=$1 AND purpose IN ('outreach','follow_up') AND status='sent' AND sent_at>${since}`, [companyId]);
  const cases = await one<{ bounced: number; complaints: number; replies: number }>(
    `SELECT count(*) FILTER (WHERE ${BOUNCE_SQL})::int bounced,
            count(*) FILTER (WHERE classification='opt_out' AND (subject||' '||body) ~* '(spam|klacht|misbruik|abuse|complaint|GBA|privacycommissie)')::int complaints,
            count(*) FILTER (WHERE lead_id IS NOT NULL AND classification NOT IN ('automatic','opt_out','suppressed') AND NOT ${BOUNCE_SQL})::int replies
     FROM communication_cases WHERE company_id=$1 AND received_at>${since}`, [companyId]);
  return { sent: sent?.n || 0, bounced: cases?.bounced || 0, complaints: cases?.complaints || 0, replies: cases?.replies || 0 };
}

/** A hard bounce puts the address on the company's suppression list, so it is never mailed again. Idempotent. */
export async function recordBounces(companyId: string) {
  const rows = await query<{ sender: string; subject: string; body: string }>(`SELECT sender,subject,body FROM communication_cases WHERE company_id=$1 AND received_at>now()-interval '${MEASURE_DAYS} days' AND ${BOUNCE_SQL}`, [companyId]);
  let added = 0;
  for (const r of rows) {
    const address = bouncedRecipient({ from: r.sender, subject: r.subject, body: r.body });
    if (!address || !hardBounce(r.body)) continue;
    const res = await query<{ address: string }>("INSERT INTO suppression(company_id,address,reason) VALUES($1,$2,'Harde bounce: adres bestaat niet') ON CONFLICT DO NOTHING RETURNING address", [companyId, address]);
    added += res.length;
  }
  return added;
}

/** Today's limit for a company whose outreach is on. Logs once per day when the step changes. */
export async function autonomousDailyLimit(companyId: string, startDay: string, now = new Date()): Promise<Volume> {
  const day = localOfficeTime(now).day;
  const volume = volumeFor(await deliveryOf(companyId), rampLevel(companyId, startDay, day), rampLevel(companyId, startDay, day, true));
  const key = "outreach_volume:" + companyId;
  const last = (await one<{ value: { day?: string; limit?: number } }>("SELECT value FROM settings WHERE key=$1", [key]))?.value;
  if (last?.day !== day || last?.limit !== volume.limit) {
    await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb", [key, JSON.stringify({ day, ...volume })]);
    if (last?.limit !== volume.limit) await event({ companyId, actorId: "auto-outreach-policy", kind: "outreach_volume", message: `Mailvolume vandaag ${volume.limit} per werkdag (${volume.step}). ${volume.reason}` });
  }
  return volume;
}

// ── Bijleren ──────────────────────────────────────────────────────────────────────────────────────────────────
// Owner 8 Dec 2026: "een agency die van zichzelf door evolueert". The agency measures which kind of company answers and
// steers its own search toward it. Settings only, never code: the finder gets the ranking in its brief.
export type Segment = { segment: string; contacted: number; replied: number };

/** Pure: segments with at least 5 contacts, best reply rate first; a short sentence for the finder's brief. */
export function learningBrief(rows: Segment[]) {
  const ranked = rows.filter(r => r.contacted >= 5).sort((a, b) => b.replied / b.contacted - a.replied / a.contacted || b.contacted - a.contacted);
  if (!ranked.length) return "";
  const line = (r: Segment) => `${r.segment} (${r.replied}/${r.contacted} antwoordden)`;
  const best = ranked.filter(r => r.replied > 0).slice(0, 3), dead = ranked.filter(r => r.replied === 0 && r.contacted >= 10).slice(0, 3);
  return [best.length ? "Antwoorden het meest: " + best.map(line).join(", ") + ". Zoek vooral meer van dit soort bedrijven." : "",
    dead.length ? "Nog geen enkel antwoord van: " + dead.map(line).join(", ") + ". Zoek daar minder." : ""].filter(Boolean).join("\n");
}

/** Reply rate per partner type over the last 90 days, from first contacts actually sent. */
export async function outreachLearning(companyId: string) {
  const rows = await query<Segment>(
    `SELECT l.partner_type segment,count(DISTINCT l.id)::int contacted,
            count(DISTINCT l.id) FILTER (WHERE EXISTS(SELECT 1 FROM communication_cases c WHERE c.lead_id=l.id AND c.classification NOT IN ('automatic','suppressed') AND NOT ${BOUNCE_SQL.replace(/\b(sender|subject)\b/g, "c.$1")}))::int replied
     FROM communication_outbox o JOIN leads l ON o.idempotency_key='first-outreach:'||l.id
     WHERE o.company_id=$1 AND o.status='sent' AND o.sent_at>now()-interval '90 days' GROUP BY l.partner_type`, [companyId]);
  return learningBrief(rows);
}
