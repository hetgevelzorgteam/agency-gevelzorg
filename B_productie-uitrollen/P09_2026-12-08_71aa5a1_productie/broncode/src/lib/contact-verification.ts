// Masterprompt punt 2 (30 nov 2026): contactcontrole los van de verzendschakelaar.
// Oorzaak: autoAuthorizeContacts en de PunchSite-controles draaiden alleen binnen queueGevelZorgOutreach /
// queueCompanyOutreach, ná de check "introducties aan". Stond de schakelaar uit, dan werd geen enkel contact
// gecontroleerd en verscheen er geen concept. Deze taak draait in de kantoortik, ongeacht de verzendschakelaar,
// en verstuurt zelf nooit iets. Verzending eist daarna een recente status 'bevestigd' (zie VERIFIED_FOR_SENDING_SQL).
import { query, one } from "./db";

export type ContactCheckStatus = "te_controleren" | "bevestigd" | "twijfel" | "ontbrekend";
/** A confirmation older than this is checked again before anything is sent. */
export const CONTACT_CHECK_MAX_AGE_DAYS = 90;
export const contactVerificationSchema = `
ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_check_status text NOT NULL DEFAULT 'te_controleren';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_check_country text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_check_source text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_check_reason text NOT NULL DEFAULT '';
ALTER TABLE leads ADD COLUMN IF NOT EXISTS contact_checked_at timestamptz;
`;
/** SQL condition on alias l: only a recent, confirmed contact may be sent to. */
export const VERIFIED_FOR_SENDING_SQL = `l.contact_check_status='bevestigd' AND l.contact_checked_at>now()-interval '${CONTACT_CHECK_MAX_AGE_DAYS} days'`;

export type ContactFacts = {
  name: string; contactEmail: string; canonicalDomain: string | null; contactBasis: string;
  kboName: string | null; kboEnterprise: string | null; prospectCountry: string | null; authorizationNote: string | null; companyId?: string;
};
const norm = (s: string) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "")
  .replace(/\b(bv|bvba|nv|cv|vof|commv|srl|sa|sprl|b\.v\.|n\.v\.)\b/g, "").replace(/[^a-z0-9]+/g, " ").trim();
function namesAgree(a: string, b: string) {
  const x = norm(a), y = norm(b);
  if (!x || !y) return false;
  if (x.includes(y) || y.includes(x)) return true;
  const wx = new Set(x.split(" ").filter(w => w.length > 2)), wy = y.split(" ").filter(w => w.length > 2);
  return wy.some(w => wx.has(w));
}
export function countryOf(f: ContactFacts) {
  if (f.prospectCountry) return f.prospectCountry;
  if (f.kboEnterprise) return "BE";
  const tld = (f.canonicalDomain || "").split(".").pop() || "";
  if (tld === "be" || tld === "nl") return tld.toUpperCase();
  // The Belgian brands only work in Belgium; PunchSite marks the country per prospect.
  return f.companyId && f.companyId !== "punchsite" ? "BE" : "";
}

/** Pure decision for one lead. Sends nothing; only the status, source and a readable reason. */
export function decideContact(f: ContactFacts): { status: ContactCheckStatus; country: string; source: string; reason: string } {
  const country = countryOf(f);
  if (!f.contactEmail) return { status: "ontbrekend", country, source: "", reason: "Geen algemeen e-mailadres gevonden op de eigen website van het bedrijf." };
  const emailDomain = f.contactEmail.split("@")[1]?.toLowerCase().replace(/^www\./, "") || "";
  if (f.canonicalDomain && emailDomain !== f.canonicalDomain && !emailDomain.endsWith("." + f.canonicalDomain))
    return { status: "twijfel", country, source: f.canonicalDomain, reason: `Het adres hoort bij ${emailDomain}, niet bij de eigen website ${f.canonicalDomain}.` };
  if (f.kboName && !namesAgree(f.name, f.kboName))
    return { status: "twijfel", country, source: kboLink(f.kboEnterprise), reason: `Bedrijfsnaam wijkt af van het KBO: "${f.name}" tegenover "${f.kboName}".` };
  if (!country) return { status: "twijfel", country, source: "", reason: "Land onbekend: geen bevoegde registerbron om identiteit en rechtsvorm te controleren." };
  if (!["legal_entity_generic", "consent"].includes(f.contactBasis))
    return { status: "te_controleren", country, source: "", reason: country === "BE" ? "Nog geen rechtsvorm uit het KBO of algemeen adres op de eigen website vastgesteld." : "Nog geen rechtsvorm en algemeen adres volgens de regels voor " + country + " vastgesteld." };
  const source = [kboLink(f.kboEnterprise), f.canonicalDomain ? "https://" + f.canonicalDomain : ""].filter(Boolean).join(" · ");
  return { status: "bevestigd", country, source, reason: f.authorizationNote || "Rechtsvorm en algemeen adres vastgesteld." };
}
const kboLink = (n: string | null) => n ? "https://kbopub.economie.fgov.be/kbopub/zoeknummerform.html?nummer=" + n.replace(/\D/g, "") : "";

/** Office-tick task, independent of every sending switch. Collects evidence first (existing collectors),
 *  then records a status per qualified lead that is new, unclear or older than the maximum age. */
export async function verifyContacts(options: { limit?: number; collect?: boolean } = {}) {
  const limit = options.limit ?? 40;
  const collected: Record<string, unknown> = {};
  await (await import("./punchsite-outreach")).ensurePunchsiteOutreach();
  if (options.collect !== false) try { const { autoAuthorizeContacts } = await import("./auto-outreach");
    for (const c of (await query<{ id: string }>("SELECT id FROM companies")).map(r => r.id)) collected[c] = await autoAuthorizeContacts(10, c); }
  catch (e) { collected.error = e instanceof Error ? e.message.slice(0, 200) : "onbekend"; }
  if (options.collect !== false) try { const p = await import("./punchsite-outreach");
    await p.lookupKboForms({ limit: 20 }); collected.punchsite = await p.authorizePunchsiteContacts(); collected.punchsiteDrafts = await p.preparePunchsiteDrafts(); }
  catch (e) { collected.punchsiteError = e instanceof Error ? e.message.slice(0, 200) : "onbekend"; }
  const rows = await query<{ id: string; company_id: string; name: string; contact_email: string; canonical_domain: string | null; contact_basis: string; kbo_name: string | null; kbo_enterprise: string | null; prospect_country: string | null; note: string | null }>(
    `SELECT l.id,l.company_id,l.name,l.contact_email,l.canonical_domain,l.contact_basis,
       (SELECT k.name FROM kbo_companies k WHERE k.lead_id=l.id LIMIT 1) kbo_name,
       (SELECT k.enterprise_number FROM kbo_companies k WHERE k.lead_id=l.id LIMIT 1) kbo_enterprise,
       (SELECT p.country FROM punchsite_prospects p WHERE p.lead_id=l.id LIMIT 1) prospect_country,
       (SELECT e.body FROM lead_events e WHERE e.lead_id=l.id AND e.kind='contact_authorization' ORDER BY e.occurred_at DESC LIMIT 1) note
     FROM leads l WHERE l.qualified AND l.objection=''
       AND (l.contact_check_status IN ('te_controleren','twijfel','ontbrekend') AND (l.contact_checked_at IS NULL OR l.contact_checked_at<l.updated_at OR l.contact_checked_at<now()-interval '1 day')
         OR l.contact_checked_at<now()-interval '${CONTACT_CHECK_MAX_AGE_DAYS} days')
     ORDER BY l.contact_checked_at NULLS FIRST,l.priority DESC LIMIT $1`, [limit]);
  const counts: Record<ContactCheckStatus, number> = { te_controleren: 0, bevestigd: 0, twijfel: 0, ontbrekend: 0 };
  for (const r of rows) {
    const d = decideContact({ name: r.name, contactEmail: r.contact_email, canonicalDomain: r.canonical_domain, contactBasis: r.contact_basis, kboName: r.kbo_name, kboEnterprise: r.kbo_enterprise, prospectCountry: r.prospect_country, authorizationNote: r.note, companyId: r.company_id });
    await query("UPDATE leads SET contact_check_status=$2,contact_check_country=$3,contact_check_source=$4,contact_check_reason=$5,contact_checked_at=now() WHERE id=$1", [r.id, d.status, d.country, d.source, d.reason]);
    counts[d.status]++;
  }
  return { checked: rows.length, counts, collected };
}

/** Counts per company and status, for the overview. */
export async function contactCheckOverview() {
  return query<{ company_id: string; status: string; count: number }>("SELECT company_id,contact_check_status status,count(*)::int count FROM leads WHERE qualified GROUP BY 1,2 ORDER BY 1,2");
}
export async function contactCheckOf(leadId: string) {
  return one<{ status: string; country: string; source: string; reason: string; checked_at: string | null }>("SELECT contact_check_status status,contact_check_country country,contact_check_source source,contact_check_reason reason,contact_checked_at checked_at FROM leads WHERE id=$1", [leadId]);
}
