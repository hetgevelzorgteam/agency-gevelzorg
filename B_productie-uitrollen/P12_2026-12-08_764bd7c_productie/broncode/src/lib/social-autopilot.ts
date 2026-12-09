// Social-automaat PunchSite. Eigenaar 30 nov 2026: "2 per dag en elke dag een post online, automatisch in de agency,
// los van Claude". Coördinatie 8 dec: met de hand posten is niet haalbaar, deze automaat wordt de route voor 60 dagen,
// 3 posts per dag op Facebook en Instagram. Werkt op de bestaande conceptstroom (social-drafts.ts): elk bericht krijgt een
// concept, een inhoudscontrole, een goedkeuring op naam van de automaat en één vaste idempotentiesleutel.
//
// Werking: elke kantoortik (hoogstens 1 keer per uur) kijkt de automaat 3 dagen vooruit naar drie vaste momenten per dag
// (Brusselse tijd): 09.30 een beeld of linkbericht, 13.00 en 19.30 een video (vraag punch-instagram, 8 dec). Staat er bij
// Meta al iets binnen 90 minuten van dat moment (bijvoorbeeld met de hand gepland in Business Suite), dan blijft dat
// moment vrij. Anders plant de automaat het volgende bericht uit de bibliotheek bij Meta zelf, zodat Facebook ook
// doorloopt als de agency even stilligt.
// Instagram kent geen planning via de API: de automaat plaatst daar zelf, bij de eerste tik na het moment (hoogstens
// 6 uur te laat, anders "gemist"). Alleen video's en beelden; linkberichten blijven op Facebook.
// Zonder Meta-sleutel, of zolang de eigenaar de automaat niet aanzette, gebeurt er niets. Zonder gekoppeld
// Instagram-account loopt alleen Facebook.
import { query, one, database } from "./db";
import { event } from "./store";
import { PUNCHSITE_COMPANY } from "./ventures-company";
import { createDraft, submitForReview, approveDraft, publishDraft, trackingLink, type Publisher } from "./social-drafts";
import { PUNCHSITE_POSTS, contentProblems, kindOf, type ContentItem } from "./punchsite-content";
import { metaConfig, resolveMetaConfig, scheduleFacebookPost, plannedOnMeta, instagramAccount, createInstagramContainer, publishInstagramContainer, type MetaConfig, type Fetcher, type PlannedOnMeta } from "./meta-graph";

export type Pool = "beeld" | "video";
export const SLOTS = [
  { id: "0930", minute: 570, pool: "beeld" },
  { id: "1300", minute: 780, pool: "video" },
  { id: "1930", minute: 1170, pool: "video" },
] as const satisfies readonly { id: string; minute: number; pool: Pool }[];
export const DAYS_AHEAD = 3;
const IG_LATE_MS = 6 * 3600000;
const SETTING = "punchsite_social_autopilot", ACTOR = "social-automaat";
const IG_TAGS = "#websitelatenmaken #zelfstandige #kmo #ondernemen #vlaanderen";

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
  const out: { slot: string; at: Date; pool: Pool }[] = [];
  for (let i = 0; i <= daysAhead; i++) {
    const day = addDays(dayOf(now), i);
    for (const s of SLOTS) {
      const slot = `${day}:${s.id}`, at = brussels(day, s.minute);
      if (done.has(slot) || at.getTime() < now.getTime() + 20 * 60000) continue;
      if (planned.some(p => p.at && Math.abs(p.at.getTime() - at.getTime()) <= 90 * 60000)) continue;
      out.push({ slot, at, pool: s.pool });
    }
  }
  return out;
}

export const poolOf = (item: ContentItem): Pool => kindOf(item) === "video" ? "video" : "beeld";

/** Pure: het volgende bericht in de rij van een soort, niet hetzelfde als het vorige, niet "hold" en zonder
 *  inhoudsprobleem. Zonder soort: de hele bibliotheek. */
export function nextContent(sequence: number, previousKey: string | null, library: ContentItem[] = PUNCHSITE_POSTS, pool?: Pool): ContentItem | null {
  const row = library.filter(i => !i.hold && (!pool || poolOf(i) === pool));
  for (let i = 0; i < row.length; i++) {
    const item = row[(sequence + i) % row.length];
    if (item.key !== previousKey && contentProblems(item.text).length === 0) return item;
  }
  return null;
}

/** Pure: bijschrift voor Instagram. Links zijn daar niet klikbaar, dus het adres staat in de tekst. */
export function instagramCaption(item: ContentItem) {
  const address = /punchsite\.be/i.test(item.text) ? "" : "\n\n" + item.link.replace(/^https?:\/\/(www\.)?/, "");
  return `${item.text}${address}\n\n${IG_TAGS}`;
}

export async function ensureAutopilot() {
  const db = await database();
  await db.exec(`CREATE TABLE IF NOT EXISTS social_autopilot_slots(
    slot text PRIMARY KEY, sequence integer NOT NULL, content_key text NOT NULL, draft_id text, platform_ref text,
    status text NOT NULL DEFAULT 'bezig' CHECK(status IN ('bezig','gepland','mislukt')), detail text NOT NULL DEFAULT '',
    publish_at timestamptz NOT NULL, created_at timestamptz NOT NULL DEFAULT now());`);
  // 8 dec: soort per moment en Instagram (null = geen Instagram voor dit moment).
  await db.exec(`ALTER TABLE social_autopilot_slots ADD COLUMN IF NOT EXISTS pool text NOT NULL DEFAULT '';
    ALTER TABLE social_autopilot_slots ADD COLUMN IF NOT EXISTS ig_status text;
    ALTER TABLE social_autopilot_slots ADD COLUMN IF NOT EXISTS ig_ref text;
    ALTER TABLE social_autopilot_slots ADD COLUMN IF NOT EXISTS ig_detail text NOT NULL DEFAULT '';`);
}
export type AutopilotSetting = { enabled: boolean; by?: string; at?: string };
/** Schakelaar: een keuze in de database (script of kantoor, ook "uit") gaat voor. Zonder keuze daar telt de
 *  serverinstelling PUNCHSITE_SOCIAL_AUTOPILOT=aan, die de eigenaar met zet-meta-sleutel.ps1 in Vercel zet. */
export async function autopilotSetting(env: Record<string, string | undefined> = process.env): Promise<AutopilotSetting> {
  const row = await one<{ value: AutopilotSetting }>("SELECT value FROM settings WHERE key=$1", [SETTING]);
  if (row?.value) return row.value;
  return (env.PUNCHSITE_SOCIAL_AUTOPILOT || "").trim().toLowerCase() === "aan" ? { enabled: true, by: "eigenaar (serverinstelling)" } : { enabled: false };
}
/** Alleen de eigenaar zet de automaat aan of uit (script of kantoorscherm). */
export async function setAutopilot(enabled: boolean, by: string) {
  const value: AutopilotSetting = { enabled, by, at: new Date().toISOString() };
  await saveSetting(SETTING, value);
  await event({ companyId: PUNCHSITE_COMPANY, kind: "social_autopilot", message: `Social-automaat PunchSite (Facebook en Instagram) ${enabled ? "aangezet" : "uitgezet"} door ${by}.` });
  return value;
}
const saveSetting = (key: string, value: unknown) => query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO UPDATE SET value=$2::jsonb", [key, JSON.stringify(value)]);

type Deps = { cfg?: MetaConfig | null; fetcher?: Fetcher; mediaBase?: string; force?: boolean; igUserId?: string | null };
type IgResult = { slot: string; key: string; state: string; ref?: string; error?: string };

/** Eén ronde van de automaat. Geeft terug wat er gebeurde; gooit nooit door naar de kantoortik. */
export async function runSocialAutopilot(now = new Date(), deps: Deps = {}) {
  if (!(await autopilotSetting()).enabled) return { status: "uit" as const };
  let cfg: MetaConfig | null;
  try { cfg = deps.cfg === undefined ? await resolveMetaConfig(process.env, deps.fetcher || fetch) : deps.cfg; }
  catch (error) { await note("Meta-sleutel werd geweigerd: " + msg(error)); return { status: "koppeling_fout" as const }; }
  if (!cfg) return { status: "koppeling_nodig" as const };
  await ensureAutopilot();
  // 8 dec: media staan in een apart statisch Vercel-project (punchsite-media), niet meer in de agency. Zonder adres geen posts.
  // Staat in de status (autopilotStatus), niet elk uur in het logboek.
  const base = mediaBase(deps.mediaBase);
  if (!base) return { status: "media_nodig" as const };
  const f = deps.fetcher || fetch, media = base + "/";

  // Instagram eerst en bij elke tik: wat nu aan de beurt is, mag niet een uur op de rem wachten.
  const instagram = await runInstagramDue(cfg, f, media, now, deps);

  const last = await one<{ value: { at: string } }>("SELECT value FROM settings WHERE key=$1", [SETTING + "_ronde"]);
  if (!deps.force && last && now.getTime() - Date.parse(last.value.at) < 55 * 60000) return { status: "net_gedaan" as const, instagram };
  await saveSetting(SETTING + "_ronde", { at: now.toISOString() });

  let planned: PlannedOnMeta[];
  try { planned = await plannedOnMeta(cfg, f); }
  catch (error) { await note("Meta-planning kon niet gelezen worden: " + msg(error)); return { status: "meta_onbereikbaar" as const, instagram }; }
  const igUser = await igAccount(cfg, f, deps);
  const done = new Set((await query<{ slot: string }>("SELECT slot FROM social_autopilot_slots WHERE status IN ('bezig','gepland')")).map(r => r.slot));
  const results: { slot: string; key: string; ref?: string; error?: string }[] = [];
  for (const { slot, at, pool } of openSlots(now, planned, done)) {
    const prev = await one<{ sequence: number; content_key: string }>("SELECT sequence,content_key FROM social_autopilot_slots WHERE pool=$1 ORDER BY sequence DESC LIMIT 1", [pool]);
    const sequence = (prev?.sequence ?? -1) + 1, item = nextContent(sequence, prev?.content_key || null, PUNCHSITE_POSTS, pool);
    if (!item) { await note(`Geen bruikbaar bericht (${pool}) in de bibliotheek.`); break; }
    const kind = kindOf(item), ig = igUser && kind !== "link" ? "wacht" : null;
    // Claim the slot first: a second tick at the same moment cannot plan a second post here.
    const claimed = await query("INSERT INTO social_autopilot_slots(slot,sequence,content_key,publish_at,pool,ig_status) VALUES($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING RETURNING slot", [slot, sequence, item.key, at.toISOString(), pool, ig]);
    if (!claimed.length) continue;
    try {
      const campaign = "fb-auto-" + slot.replace(":", "-");
      const draft = await createDraft({ companyId: PUNCHSITE_COMPANY, channel: "facebook", text: item.text, linkUrl: item.link, campaign, actor: ACTOR });
      await query("UPDATE social_autopilot_slots SET draft_id=$2 WHERE slot=$1", [slot, draft.id]);
      await submitForReview(draft.id, ACTOR);
      await approveDraft(draft.id, draft.revision, ACTOR + " (opdracht eigenaar 30 nov)");
      const link = trackingLink(item.link, "facebook", campaign);
      const publisher: Publisher = {
        // Video and photo carry the measured link in their text; a link post gets it as link preview.
        publish: async d => scheduleFacebookPost(cfg, {
          body: kind === "link" ? item.text : d.body, link: kind === "link" ? link : null,
          videoUrl: kind === "video" ? media + item.media : null, photoUrl: kind === "foto" ? media + item.media : null, publishAt: at,
        }, f),
        lookup: async () => { const hit = (await plannedOnMeta(cfg, f)).find(p => p.at && Math.abs(p.at.getTime() - at.getTime()) < 60000 && p.text.startsWith(item.text.slice(0, 60))); return hit?.ref || null; },
      };
      const { ref } = await publishDraft(draft.id, publisher, { authorized: true, actor: ACTOR });
      await query("UPDATE social_autopilot_slots SET status='gepland',platform_ref=$2 WHERE slot=$1", [slot, ref]);
      results.push({ slot, key: item.key, ref });
    } catch (error) {
      await query("UPDATE social_autopilot_slots SET status='mislukt',detail=$2,ig_status=NULL WHERE slot=$1", [slot, msg(error)]);
      results.push({ slot, key: item.key, error: msg(error) });
      await note(`Bericht ${item.key} voor ${slot} niet gepland: ${msg(error)}`);
      break; // one failure per round is enough; the next round tries again after a check
    }
  }
  if (results.some(r => r.ref)) await event({ companyId: PUNCHSITE_COMPANY, agentId: "ventures-online-social", kind: "social_scheduled", message: "Noor Peeters plande " + results.filter(r => r.ref).length + " bericht(en) bij Meta" + (igUser ? " (Instagram volgt op het moment zelf)" : "") + ": " + results.filter(r => r.ref).map(r => r.slot + " " + r.key).join(", ") + "." });
  return { status: "klaar" as const, results, instagram };
}

/** Het Instagram-account, of null. Een fout (bijvoorbeeld een sleutel zonder Instagram-rechten) stopt Facebook niet;
 *  ze staat in de status en niet elk uur opnieuw in het logboek. */
async function igAccount(cfg: MetaConfig, f: Fetcher, deps: Deps) {
  if (deps.igUserId !== undefined) return deps.igUserId;
  try { const id = await instagramAccount(cfg, process.env, f); await saveSetting(SETTING + "_instagram", { at: new Date().toISOString(), ok: Boolean(id), reason: id ? "" : "geen Instagram-account aan de pagina gekoppeld" }); return id; }
  catch (error) { await saveSetting(SETTING + "_instagram", { at: new Date().toISOString(), ok: false, reason: msg(error) }); return null; }
}

/** Plaatst op Instagram wat nu aan de beurt is. Een moment wordt eerst geclaimd, zodat twee tikken niet dubbel posten. */
async function runInstagramDue(cfg: MetaConfig, f: Fetcher, media: string, now: Date, deps: Deps): Promise<IgResult[]> {
  const due = await query<{ slot: string; content_key: string; publish_at: Date | string; ig_status: string; ig_ref: string | null }>(
    "SELECT slot,content_key,publish_at,ig_status,ig_ref FROM social_autopilot_slots WHERE status='gepland' AND ig_status IN ('wacht','container') AND publish_at <= $1 ORDER BY publish_at LIMIT 3", [now.toISOString()]);
  if (!due.length) return [];
  const out: IgResult[] = [];
  const igUser = await igAccount(cfg, f, deps);
  for (const row of due) {
    const item = PUNCHSITE_POSTS.find(p => p.key === row.content_key);
    const late = now.getTime() - new Date(row.publish_at).getTime() > IG_LATE_MS;
    if (!item?.media || !igUser || late) {
      const reason = !item?.media ? "bericht zonder beeld" : !igUser ? "Instagram niet gekoppeld" : "meer dan 6 uur te laat";
      await query("UPDATE social_autopilot_slots SET ig_status='gemist',ig_detail=$2 WHERE slot=$1", [row.slot, reason]);
      out.push({ slot: row.slot, key: row.content_key, state: "gemist", error: reason }); continue;
    }
    try {
      let container = row.ig_ref;
      if (row.ig_status === "wacht") {
        const claimed = await query("UPDATE social_autopilot_slots SET ig_status='bezig' WHERE slot=$1 AND ig_status='wacht' RETURNING slot", [row.slot]);
        if (!claimed.length) continue;
        const caption = instagramCaption(item), problems = contentProblems(caption);
        if (problems.length) throw new Error("inhoudscontrole: " + problems.join(", "));
        container = await createInstagramContainer(cfg, igUser, { mediaUrl: media + item.media, caption }, f);
        await query("UPDATE social_autopilot_slots SET ig_status='container',ig_ref=$2 WHERE slot=$1", [row.slot, container]);
      }
      const r = await publishInstagramContainer(cfg, igUser, container!, f);
      if (r.state === "bezig") { out.push({ slot: row.slot, key: item.key, state: "bezig" }); continue; }
      if (r.state === "fout") throw new Error(r.reason);
      await query("UPDATE social_autopilot_slots SET ig_status='geplaatst',ig_ref=$2 WHERE slot=$1", [row.slot, r.ref]);
      out.push({ slot: row.slot, key: item.key, state: "geplaatst", ref: r.ref });
    } catch (error) {
      await query("UPDATE social_autopilot_slots SET ig_status='mislukt',ig_detail=$2 WHERE slot=$1", [row.slot, msg(error)]);
      out.push({ slot: row.slot, key: item.key, state: "mislukt", error: msg(error) });
      await note(`Instagram ${item.key} voor ${row.slot} niet geplaatst: ${msg(error)}`);
    }
  }
  const placed = out.filter(r => r.ref);
  if (placed.length) await event({ companyId: PUNCHSITE_COMPANY, agentId: "ventures-online-social", kind: "social_published", message: "Noor Peeters plaatste op Instagram: " + placed.map(r => r.slot + " " + r.key).join(", ") + "." });
  return out;
}
/** Adres van het media-project (https, zonder slash op het einde), of null. */
export function mediaBase(given?: string, env: Record<string, string | undefined> = process.env) {
  const base = (given || env.PUNCHSITE_MEDIA_BASE || "").trim().replace(/\/+$/, "");
  return /^https:\/\/[^/\s]+/.test(base) ? base : null;
}
const msg = (e: unknown) => String(e instanceof Error ? e.message : e).slice(0, 240);
const note = (message: string) => event({ companyId: PUNCHSITE_COMPANY, agentId: "ventures-online-social", kind: "social_autopilot_issue", message: "Social-automaat: " + message });

/** Overzicht voor kantoor en script: wat staat er gepland, wat mislukte, en of Instagram meedoet. */
export async function autopilotStatus() {
  await ensureAutopilot();
  const instagram = await one<{ value: { at: string; ok: boolean; reason: string } }>("SELECT value FROM settings WHERE key=$1", [SETTING + "_instagram"]);
  return {
    setting: await autopilotSetting(),
    connected: Boolean(metaConfig() || (process.env.META_PAGE_ID && process.env.META_ACCESS_TOKEN)),
    media: mediaBase() || "ontbreekt: zet PUNCHSITE_MEDIA_BASE op het adres van het project punchsite-media",
    instagram: instagram?.value || null,
    slots: await query<{ slot: string; content_key: string; status: string; platform_ref: string | null; detail: string; ig_status: string | null; ig_detail: string }>("SELECT slot,content_key,status,platform_ref,detail,ig_status,ig_detail FROM social_autopilot_slots ORDER BY slot DESC LIMIT 30"),
  };
}
