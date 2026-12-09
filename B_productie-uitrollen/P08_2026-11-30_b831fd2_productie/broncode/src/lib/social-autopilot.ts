// Facebook-automaat PunchSite (eigenaar 30 nov 2026: "2 per dag en elke dag een post online, automatisch in de
// agency, los van Claude"). Werkt op de bestaande conceptstroom (social-drafts.ts): elk bericht krijgt een concept,
// een inhoudscontrole, een goedkeuring op naam van de automaat en één vaste idempotentiesleutel.
//
// Werking: elke kantoortik (hoogstens 1 keer per uur) kijkt de automaat 3 dagen vooruit naar twee vaste momenten per
// dag, 10.00 en 19.30 Brusselse tijd. Staat er bij Meta al iets binnen 90 minuten van dat moment (bijvoorbeeld met de
// hand gepland in Business Suite), dan blijft dat moment vrij. Anders plant de automaat het volgende bericht uit de
// bibliotheek bij Meta zelf. Zo verschijnen geplande berichten ook als de agency even stilligt.
// Zonder META_PAGE_ID en META_PAGE_TOKEN, of zolang de eigenaar de automaat niet aanzette, gebeurt er niets.
import { query, one, database } from "./db";
import { event } from "./store";
import { PUNCHSITE_COMPANY } from "./ventures-company";
import { createDraft, submitForReview, approveDraft, publishDraft, trackingLink, type Publisher } from "./social-drafts";
import { PUNCHSITE_POSTS, contentProblems, type ContentItem } from "./punchsite-content";
import { metaConfig, resolveMetaConfig, scheduleFacebookPost, plannedOnMeta, type MetaConfig, type Fetcher, type PlannedOnMeta } from "./meta-graph";

export const SLOTS = [{ id: "1000", minute: 600 }, { id: "1930", minute: 1170 }] as const;
export const DAYS_AHEAD = 3;
const SETTING = "punchsite_social_autopilot", ACTOR = "social-automaat";

/** UTC-tijdstip van een Brusselse dag en minuut (zomer- en wintertijd via Intl, zonder extra bibliotheek). */
export function brussels(day: string, minute: number): Date {
  const guess = new Date(`${day}T${String(Math.floor(minute / 60)).padStart(2, "0")}:${String(minute % 60).padStart(2, "0")}:00Z`);
  const parts = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: "Europe/Brussels", hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" }).formatToParts(guess).map(p => [p.type, p.value]));
  const shown = Date.UTC(+parts.year, +parts.month - 1, +parts.day, +parts.hour, +parts.minute);
  return new Date(guess.getTime() - (shown - guess.getTime()));
}
const dayOf = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Brussels" }).format(d);
const addDays = (day: string, n: number) => new Date(Date.parse(day + "T12:00:00Z") + n * 86400000).toISOString().slice(0, 10);

/** Pure: welke momenten nog een bericht nodig hebben. Een moment moet minstens 20 minuten in de toekomst liggen
 *  (Meta eist 10) en is bezet als er bij Meta al iets binnen 90 minuten staat. */
export function openSlots(now: Date, planned: PlannedOnMeta[], done: Set<string>, daysAhead = DAYS_AHEAD) {
  const out: { slot: string; at: Date }[] = [];
  for (let i = 0; i <= daysAhead; i++) {
    const day = addDays(dayOf(now), i);
    for (const s of SLOTS) {
      const slot = `${day}:${s.id}`, at = brussels(day, s.minute);
      if (done.has(slot) || at.getTime() < now.getTime() + 20 * 60000) continue;
      if (planned.some(p => p.at && Math.abs(p.at.getTime() - at.getTime()) <= 90 * 60000)) continue;
      out.push({ slot, at });
    }
  }
  return out;
}

/** Pure: het volgende bericht in de rij, niet hetzelfde als het vorige en zonder inhoudsprobleem. */
export function nextContent(sequence: number, previousKey: string | null, library: ContentItem[] = PUNCHSITE_POSTS): ContentItem | null {
  for (let i = 0; i < library.length; i++) {
    const item = library[(sequence + i) % library.length];
    if (item.key !== previousKey && contentProblems(item.text).length === 0) return item;
  }
  return null;
}

export async function ensureAutopilot() {
  await (await database()).exec(`CREATE TABLE IF NOT EXISTS social_autopilot_slots(
    slot text PRIMARY KEY, sequence integer NOT NULL, content_key text NOT NULL, draft_id text, platform_ref text,
    status text NOT NULL DEFAULT 'bezig' CHECK(status IN ('bezig','gepland','mislukt')), detail text NOT NULL DEFAULT '',
    publish_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());`);
}
export type AutopilotSetting = { enabled: boolean; by?: string; at?: string };
export async function autopilotSetting(): Promise<AutopilotSetting> {
  const row = await one<{ value: AutopilotSetting }>("SELECT value FROM settings WHERE key=$1", [SETTING]);
  return row?.value || { enabled: false };
}
/** Alleen de eigenaar zet de automaat aan of uit (script of kantoorscherm). */
export async function setAutopilot(enabled: boolean, by: string) {
  const value: AutopilotSetting = { enabled, by, at: new Date().toISOString() };
  await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb", [SETTING, JSON.stringify(value)]);
  await event({ companyId: PUNCHSITE_COMPANY, kind: "social_autopilot", message: `Facebook-automaat PunchSite ${enabled ? "aangezet" : "uitgezet"} door ${by}.` });
  return value;
}

type Deps = { cfg?: MetaConfig | null; fetcher?: Fetcher; mediaBase?: string; force?: boolean };
/** Eén ronde van de automaat. Geeft terug wat er gebeurde; gooit nooit door naar de kantoortik. */
export async function runSocialAutopilot(now = new Date(), deps: Deps = {}) {
  if (!(await autopilotSetting()).enabled) return { status: "uit" as const };
  let cfg: MetaConfig | null;
  try { cfg = deps.cfg === undefined ? await resolveMetaConfig(process.env, deps.fetcher || fetch) : deps.cfg; }
  catch (error) { await note("Meta-sleutel werd geweigerd: " + msg(error)); return { status: "koppeling_fout" as const }; }
  if (!cfg) return { status: "koppeling_nodig" as const };
  await ensureAutopilot();
  const last = await one<{ value: { at: string } }>("SELECT value FROM settings WHERE key=$1", [SETTING + "_ronde"]);
  if (!deps.force && last && now.getTime() - Date.parse(last.value.at) < 55 * 60000) return { status: "net_gedaan" as const };
  await query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb", [SETTING + "_ronde", JSON.stringify({ at: now.toISOString() })]);

  const f = deps.fetcher || fetch, media = (deps.mediaBase || process.env.AGENCY_PUBLIC_URL || "https://agency.gevelzorg-b2b.com").replace(/\/$/, "") + "/punchsite-media/";
  let planned: PlannedOnMeta[];
  try { planned = await plannedOnMeta(cfg, f); }
  catch (error) { await note("Meta-planning kon niet gelezen worden: " + msg(error)); return { status: "meta_onbereikbaar" as const }; }
  const done = new Set((await query<{ slot: string }>("SELECT slot FROM social_autopilot_slots WHERE status IN ('bezig','gepland')")).map(r => r.slot));
  const results: { slot: string; key: string; ref?: string; error?: string }[] = [];
  for (const { slot, at } of openSlots(now, planned, done)) {
    const prev = await one<{ sequence: number; content_key: string }>("SELECT sequence,content_key FROM social_autopilot_slots ORDER BY sequence DESC LIMIT 1");
    const sequence = (prev?.sequence ?? -1) + 1, item = nextContent(sequence, prev?.content_key || null);
    if (!item) { await note("Geen bruikbaar bericht in de bibliotheek."); break; }
    // Claim the slot first: a second tick at the same moment cannot plan a second post here.
    const claimed = await query("INSERT INTO social_autopilot_slots(slot,sequence,content_key,publish_at) VALUES($1,$2,$3,$4) ON CONFLICT DO NOTHING RETURNING slot", [slot, sequence, item.key, at.toISOString()]);
    if (!claimed.length) continue;
    try {
      const campaign = "fb-auto-" + slot.replace(":", "-");
      const draft = await createDraft({ companyId: PUNCHSITE_COMPANY, channel: "facebook", text: item.text, linkUrl: item.link, campaign, actor: ACTOR });
      await query("UPDATE social_autopilot_slots SET draft_id=$2 WHERE slot=$1", [slot, draft.id]);
      await submitForReview(draft.id, ACTOR);
      await approveDraft(draft.id, draft.revision, ACTOR + " (opdracht eigenaar 30 nov)");
      const link = trackingLink(item.link, "facebook", campaign);
      const publisher: Publisher = {
        // A video carries the measured link in its text; a link post gets it as link preview.
        publish: async d => scheduleFacebookPost(cfg, { body: item.media ? d.body : item.text, link: item.media ? null : link, videoUrl: item.media ? media + item.media : null, publishAt: at }, f),
        lookup: async () => { const hit = (await plannedOnMeta(cfg, f)).find(p => p.at && Math.abs(p.at.getTime() - at.getTime()) < 60000 && p.text.startsWith(item.text.slice(0, 60))); return hit?.ref || null; },
      };
      const { ref } = await publishDraft(draft.id, publisher, { authorized: true, actor: ACTOR });
      await query("UPDATE social_autopilot_slots SET status='gepland',platform_ref=$2 WHERE slot=$1", [slot, ref]);
      results.push({ slot, key: item.key, ref });
    } catch (error) {
      await query("UPDATE social_autopilot_slots SET status='mislukt',detail=$2 WHERE slot=$1", [slot, msg(error)]);
      results.push({ slot, key: item.key, error: msg(error) });
      await note(`Bericht ${item.key} voor ${slot} niet gepland: ${msg(error)}`);
      break; // one failure per round is enough; the next round tries again after a check
    }
  }
  if (results.some(r => r.ref)) await event({ companyId: PUNCHSITE_COMPANY, agentId: "ventures-online-social", kind: "social_scheduled", message: "Noor Peeters plande " + results.filter(r => r.ref).length + " Facebookbericht(en) bij Meta: " + results.filter(r => r.ref).map(r => r.slot + " " + r.key).join(", ") + "." });
  return { status: "klaar" as const, results };
}
const msg = (e: unknown) => String(e instanceof Error ? e.message : e).slice(0, 240);
const note = (message: string) => event({ companyId: PUNCHSITE_COMPANY, agentId: "ventures-online-social", kind: "social_autopilot_issue", message: "Facebook-automaat: " + message });

/** Overzicht voor kantoor en script: wat staat er gepland, wat mislukte. */
export async function autopilotStatus() {
  await ensureAutopilot();
  return { setting: await autopilotSetting(), connected: Boolean(metaConfig() || (process.env.META_PAGE_ID && process.env.META_ACCESS_TOKEN)), slots: await query<{ slot: string; content_key: string; status: string; platform_ref: string | null; detail: string }>("SELECT slot,content_key,status,platform_ref,detail FROM social_autopilot_slots ORDER BY slot DESC LIMIT 20") };
}
