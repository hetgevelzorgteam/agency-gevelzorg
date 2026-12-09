// Masterprompt 30 nov 2026, punt 8: conceptworkflow voor Facebook en Instagram, zonder publicatie.
//
// Oorzaak (30 nov, stroom C): punchsite-social.ts plant berichten en intake, maar een bericht heeft geen revisie,
// geen goedkeuring per revisie, geen kanaalcontrole en geen platformreferentie. Een herhaalde poging na een time-out
// kan dus dubbel publiceren. De agency heeft geen Meta-app of systeemgebruiker (RESULTAAT, 30 nov 16.00).
//
// Deze module: concept → ter controle → goedgekeurd → gepubliceerd, met revisie, meetlink (UTM), kanaalspecifieke
// preview en een vaste idempotentiesleutel per concept. Publiceren kan alleen met een ingespoten publisher en een
// uitdrukkelijke vrijgave; na een onzekere poging wordt eerst de platformstatus opgevraagd. Zonder koppeling: handmatig
// plaatsen in Meta Business Suite en de referentie hier invullen.
import { createHash, randomUUID } from "node:crypto";
import { query, one, database } from "./db";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS social_drafts(
 id text PRIMARY KEY, company_id text NOT NULL, channel text NOT NULL CHECK(channel IN ('facebook','instagram')),
 revision integer NOT NULL DEFAULT 1, status text NOT NULL DEFAULT 'concept'
   CHECK(status IN ('concept','ter_controle','goedgekeurd','bezig','onzeker','gepubliceerd','afgewezen')),
 text text NOT NULL, image_url text, link_url text, campaign text NOT NULL, idempotency_key text NOT NULL UNIQUE,
 approved_revision integer, approved_by text, approved_at timestamptz, platform_ref text, published_at timestamptz,
 attempts integer NOT NULL DEFAULT 0, last_error text, created_by text NOT NULL, created_at timestamptz NOT NULL DEFAULT now(),
 test_data boolean NOT NULL DEFAULT false);
CREATE TABLE IF NOT EXISTS social_draft_log(
 id bigserial PRIMARY KEY, draft_id text NOT NULL, revision integer NOT NULL, actor text NOT NULL, kind text NOT NULL, detail text NOT NULL, at timestamptz NOT NULL DEFAULT now());`;
export async function ensureSocialDrafts() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

export type Channel = "facebook" | "instagram";
export type Draft = { id: string; company_id: string; channel: Channel; revision: number; status: string; text: string; image_url: string | null; link_url: string | null; campaign: string; idempotency_key: string; approved_revision: number | null; platform_ref: string | null; attempts: number };

/** The measured link: source per channel, medium "social", campaign per draft. Existing query parameters are kept. */
export function trackingLink(url: string, channel: Channel, campaign: string): string {
  const u = new URL(url);
  if (u.protocol !== "https:") throw new Error("Alleen https-links.");
  u.searchParams.set("utm_source", channel); u.searchParams.set("utm_medium", "social"); u.searchParams.set("utm_campaign", campaign.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, ""));
  return u.toString();
}

/**
 * Channel rules (Meta, checked 30 Nov 2026 against the publishing guides): an Instagram feed post needs an image,
 * a caption up to 2,200 characters and at most 30 hashtags, and links in the caption are not clickable.
 * A Facebook page post may be text only, up to 63,206 characters.
 */
export function preview(d: Pick<Draft, "channel" | "text" | "image_url" | "link_url" | "campaign">) {
  const problems: string[] = [], notes: string[] = [];
  const hashtags = (d.text.match(/#[\p{L}\p{N}_]+/gu) || []).length;
  const link = d.link_url ? trackingLink(d.link_url, d.channel, d.campaign) : null;
  if (d.channel === "instagram") {
    if (!d.image_url) problems.push("Instagram vraagt een beeld.");
    if (d.text.length > 2200) problems.push(`Bijschrift te lang (${d.text.length}/2200).`);
    if (hashtags > 30) problems.push(`Te veel hashtags (${hashtags}/30).`);
    if (link) notes.push("Links in een Instagram-bijschrift zijn niet aanklikbaar: zet de meetlink in de bio.");
  } else {
    if (d.text.length > 63206) problems.push("Bericht te lang voor Facebook.");
  }
  if (!d.text.trim()) problems.push("Tekst ontbreekt.");
  if (/(^|\n)\s*[-–—]\s/.test(d.text)) problems.push("Geen streepjes als opsomming in klantteksten.");
  const body = d.channel === "facebook" && link ? `${d.text}\n\n${link}` : d.text;
  return { ok: problems.length === 0, problems, notes, channel: d.channel, body, image: d.image_url, link };
}

async function log(draft: Pick<Draft, "id" | "revision">, actor: string, kind: string, detail: string) {
  await query("INSERT INTO social_draft_log(draft_id,revision,actor,kind,detail) VALUES($1,$2,$3,$4,$5)", [draft.id, draft.revision, actor, kind, detail]);
}
const get = async (id: string) => { const d = await one<Draft>("SELECT * FROM social_drafts WHERE id=$1", [id]); if (!d) throw new Error("Concept niet gevonden."); return d; };

export async function createDraft(i: { companyId: string; channel: Channel; text: string; imageUrl?: string; linkUrl?: string; campaign: string; actor: string; testData?: boolean }) {
  await ensureSocialDrafts();
  const id = randomUUID();
  // One key per concept, never per attempt: the platform-side check after a time-out looks for exactly this key.
  const key = "agency-" + createHash("sha256").update(id).digest("hex").slice(0, 24);
  await query("INSERT INTO social_drafts(id,company_id,channel,text,image_url,link_url,campaign,idempotency_key,created_by,test_data) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    [id, i.companyId, i.channel, i.text, i.imageUrl || null, i.linkUrl || null, i.campaign, key, i.actor, !!i.testData]);
  await log({ id, revision: 1 }, i.actor, "concept", "Nieuw concept");
  return get(id);
}
/** Any change makes a new revision and withdraws an earlier approval. A published draft cannot change. */
export async function reviseDraft(id: string, change: { text?: string; imageUrl?: string | null; linkUrl?: string | null }, actor: string) {
  const d = await get(id);
  if (["bezig", "onzeker", "gepubliceerd"].includes(d.status)) throw new Error("Een (mogelijk) gepubliceerd concept kan niet meer wijzigen. Maak een nieuw concept.");
  await query("UPDATE social_drafts SET text=$2,image_url=$3,link_url=$4,revision=revision+1,status='concept',approved_revision=NULL,approved_by=NULL,approved_at=NULL WHERE id=$1",
    [id, change.text ?? d.text, change.imageUrl === undefined ? d.image_url : change.imageUrl, change.linkUrl === undefined ? d.link_url : change.linkUrl]);
  const n = await get(id); await log(n, actor, "revisie", "Revisie " + n.revision); return n;
}
export async function submitForReview(id: string, actor: string) {
  const d = await get(id); const p = preview(d);
  if (!p.ok) throw new Error("Preview niet in orde: " + p.problems.join(" "));
  await query("UPDATE social_drafts SET status='ter_controle' WHERE id=$1 AND status='concept'", [id]); await log(d, actor, "ter_controle", "Ter controle"); return get(id);
}
/** Approval names the revision the owner saw; approving an older revision fails. */
export async function approveDraft(id: string, revision: number, actor: string) {
  const d = await get(id);
  if (d.status !== "ter_controle" || d.revision !== revision) throw new Error("Alleen de huidige revisie ter controle kan worden goedgekeurd.");
  await query("UPDATE social_drafts SET status='goedgekeurd',approved_revision=$2,approved_by=$3,approved_at=now() WHERE id=$1", [id, revision, actor]);
  await log(d, actor, "goedgekeurd", "Goedgekeurd door " + actor); return get(id);
}

export type Publisher = {
  /** Sends the post. May throw or time out AFTER the platform already accepted it. */
  publish(d: { channel: Channel; body: string; image: string | null; idempotencyKey: string }): Promise<{ ref: string }>;
  /** Looks up whether a post with this key exists on the platform (e.g. a marker in the post or the scheduler's own id). */
  lookup(idempotencyKey: string): Promise<string | null>;
};
/**
 * Publishes once. Order: status 'bezig' is written BEFORE the call, so a crash leaves 'onzeker', never 'concept'.
 * A retry of an 'onzeker' draft first asks the platform; only when the platform has nothing is it sent again.
 */
export async function publishDraft(id: string, publisher: Publisher, release: { authorized: boolean; actor: string }) {
  if (!release.authorized) throw new Error("Publiceren is niet vrijgegeven door de eigenaar.");
  const d = await get(id);
  if (d.status === "gepubliceerd") return { ref: d.platform_ref!, repeated: false, alreadyPublished: true };
  if (d.status === "onzeker" || d.status === "bezig") {
    const found = await publisher.lookup(d.idempotency_key);
    if (found) { await markPublished(d, found, release.actor, "platformstatus na onzekere poging"); return { ref: found, repeated: false, alreadyPublished: true }; }
  } else if (d.status !== "goedgekeurd" || d.approved_revision !== d.revision) throw new Error("Alleen een goedgekeurde, ongewijzigde revisie kan worden gepubliceerd.");
  const p = preview(d); if (!p.ok) throw new Error("Preview niet in orde: " + p.problems.join(" "));
  await query("UPDATE social_drafts SET status='bezig',attempts=attempts+1 WHERE id=$1", [id]);
  try {
    const { ref } = await publisher.publish({ channel: d.channel, body: p.body, image: p.image, idempotencyKey: d.idempotency_key });
    await markPublished(d, ref, release.actor, "gepubliceerd"); return { ref, repeated: d.attempts > 0, alreadyPublished: false };
  } catch (error) {
    await query("UPDATE social_drafts SET status='onzeker',last_error=$2 WHERE id=$1", [id, String((error as Error)?.message || error).slice(0, 300)]);
    await log(d, release.actor, "onzeker", "Antwoord van het platform ontbrak; eerst platformstatus nakijken.");
    throw new Error("Publicatie onzeker. Niet opnieuw versturen voor de platformstatus is nagekeken.");
  }
}
async function markPublished(d: Draft, ref: string, actor: string, how: string) {
  await query("UPDATE social_drafts SET status='gepubliceerd',platform_ref=$2,published_at=now(),last_error=NULL WHERE id=$1", [d.id, ref]);
  await log(d, actor, "gepubliceerd", how + ": " + ref);
}
/** Manual route while there is no Meta app: the owner posts in Business Suite and fills in the post link or id here. */
export async function recordManualPublication(id: string, ref: string, actor: string) {
  const d = await get(id);
  if (d.status !== "goedgekeurd" && d.status !== "onzeker") throw new Error("Alleen een goedgekeurd concept kan als handmatig geplaatst worden genoteerd.");
  if (!ref.trim()) throw new Error("Vul de link of het bericht-ID in.");
  await markPublished(d, ref.trim(), actor, "handmatig geplaatst"); return get(id);
}
