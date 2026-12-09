// Masterprompt 30 nov 2026, punt 9: herkomst van websiteaanvragen en PunchSite-betalingen.
//
// Oorzaak (30 nov 17.55, stroom C, openbare HTML van alle 7 sites gelezen): geen enkele site laadt GA4, Google Tag
// Manager of een Google Ads-conversietag (geen G-, GTM- of AW-code). De aanvragen dragen geen campagneherkomst mee.
// Google Ads toont daarom 0 conversies (23 tot 29 november: EUR 90,15 kosten, 52 klikken, 0 conversies).
//
// Deze module: één referentie per aanvraag of bestelling, herkomst als bron, medium en campagne met "onbekend" als
// echte categorie, ontdubbeling bij terugladen of dubbel versturen, en een conversiegebeurtenis die maximaal één keer
// vertrekt: voor een aanvraag na opslag, voor PunchSite pas na bevestigde betaling. Contactgegevens komen nooit in de
// gebeurtenis. Zonder meettoestemming blijft de aanvraag volledig bruikbaar; alleen klik-ID's worden dan niet bewaard.
import { randomBytes } from "node:crypto";
import { query, one, database } from "./db";

const SCHEMA = `
CREATE TABLE IF NOT EXISTS lead_origins(
 reference text PRIMARY KEY, company_id text NOT NULL, kind text NOT NULL CHECK(kind IN ('aanvraag','bestelling')),
 source text NOT NULL, medium text NOT NULL, campaign text NOT NULL, landing_path text NOT NULL DEFAULT '/',
 click_id_type text, consent boolean NOT NULL, dossier_status text NOT NULL DEFAULT 'ontvangen',
 payment_status text, conversion_sent_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(), test_data boolean NOT NULL DEFAULT false);
CREATE INDEX IF NOT EXISTS lead_origins_company ON lead_origins(company_id, created_at);`;
export async function ensureLeadAttribution() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

/** The five original brands plus PunchSite, as the owner listed them for one overview. */
export const ATTRIBUTION_COMPANIES = ["gevelzorg", "keukensvoordeel", "badkamervoordeel", "ramen-en-deurenvoordeel", "binnendeurenvoordeel", "punchsite"] as const;
const OWN_DOMAINS = /(^|\.)(gevelzorg\.be|keukensvoordeel\.be|badkamervoordeel\.be|ramen-en-deurenvoordeel\.be|binnendeurenvoordeel\.be|steigerdirect\.be|punchsite\.be|irondeal\.eu)$/i;
const SEARCH = /(^|\.)(google|bing|duckduckgo|ecosia|yahoo|qwant)\./i;
const SOCIAL = /(^|\.)(facebook|instagram|l\.facebook|lm\.facebook|tiktok|linkedin|t\.co|x)\.(com|be)$/i;

/** Created in the browser once per form view and sent with the form, so reloading or double-clicking keeps the same reference. */
export function newReference(prefix: "AV" | "PS" = "AV") { return prefix + "-" + randomBytes(6).toString("hex").toUpperCase(); }
const clean = (v: unknown, max = 80) => String(v ?? "").toLowerCase().trim().replace(/[^a-z0-9._ -]/g, "").slice(0, max);

export type OriginInput = { landingUrl: string; referrer?: string; consent: boolean };
/**
 * Order: explicit UTM in the landing URL, then a Google Ads click id (only noted as "google/cpc", the id itself is kept
 * only with consent), then the referrer's host. Everything else is "onbekend" — never guessed as "direct".
 */
export function classifyOrigin(i: OriginInput) {
  let url: URL; try { url = new URL(i.landingUrl); } catch { url = new URL("https://onbekend.invalid/"); }
  const p = url.searchParams, clickId = ["gclid", "gbraid", "wbraid", "fbclid"].find(k => p.get(k));
  const landingPath = url.pathname.slice(0, 120) || "/";
  if (p.get("utm_source")) return { source: clean(p.get("utm_source")), medium: clean(p.get("utm_medium")) || "onbekend", campaign: clean(p.get("utm_campaign")) || "onbekend", clickIdType: i.consent ? clickId || null : null, landingPath };
  if (clickId && clickId !== "fbclid") return { source: "google", medium: "cpc", campaign: "onbekend", clickIdType: i.consent ? clickId : null, landingPath };
  if (clickId === "fbclid") return { source: "facebook", medium: "social", campaign: "onbekend", clickIdType: i.consent ? clickId : null, landingPath };
  let host = ""; try { host = i.referrer ? new URL(i.referrer).hostname : ""; } catch { host = ""; }
  if (!host || OWN_DOMAINS.test(host)) return { source: "onbekend", medium: "onbekend", campaign: "onbekend", clickIdType: null, landingPath };
  if (SEARCH.test(host)) return { source: host.split(".").slice(-2, -1)[0], medium: "organic", campaign: "onbekend", clickIdType: null, landingPath };
  if (SOCIAL.test(host)) return { source: host.replace(/^(l|lm|www)\./, "").split(".")[0], medium: "social", campaign: "onbekend", clickIdType: null, landingPath };
  return { source: clean(host), medium: "referral", campaign: "onbekend", clickIdType: null, landingPath };
}

/** Idempotent on the reference: the second identical submission returns the first one and changes nothing. */
export async function recordOrigin(i: { reference: string; companyId: string; kind: "aanvraag" | "bestelling"; origin: OriginInput; testData?: boolean }) {
  await ensureLeadAttribution();
  if (!/^(AV|PS)-[0-9A-F]{12}$/.test(i.reference)) throw new Error("Ongeldige referentie.");
  const o = classifyOrigin(i.origin);
  const inserted = await query<{ reference: string }>(
    `INSERT INTO lead_origins(reference,company_id,kind,source,medium,campaign,landing_path,click_id_type,consent,test_data)
     VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) ON CONFLICT(reference) DO NOTHING RETURNING reference`,
    [i.reference, i.companyId, i.kind, o.source, o.medium, o.campaign, o.landingPath, o.clickIdType, i.origin.consent, !!i.testData]);
  return { reference: i.reference, duplicate: inserted.length === 0, ...o };
}
export async function setPaymentStatus(reference: string, status: "open" | "paid" | "failed" | "canceled" | "expired") {
  await query("UPDATE lead_origins SET payment_status=$2 WHERE reference=$1", [reference, status]);
}

/**
 * The single conversion event, claimed atomically so two callers cannot both send it. A request counts once it is
 * stored; an order only after the payment provider confirmed "paid". The payload carries no name, mail or phone.
 */
export async function claimConversion(reference: string) {
  await ensureLeadAttribution();
  const row = await one<{ reference: string; company_id: string; kind: string; source: string; medium: string; campaign: string; consent: boolean }>(
    `UPDATE lead_origins SET conversion_sent_at=now() WHERE reference=$1 AND conversion_sent_at IS NULL
     AND (kind='aanvraag' OR payment_status='paid') RETURNING reference,company_id,kind,source,medium,campaign,consent`, [reference]);
  if (!row) return null;
  return { event: row.kind === "aanvraag" ? "generate_lead" : "purchase", transaction_id: row.reference, company: row.company_id, source: row.source, medium: row.medium, campaign: row.campaign, consent: row.consent };
}

/** One overview: per company, source, medium and campaign, how many came in and how far they got. */
export async function originOverview(includeTest = false) {
  await ensureLeadAttribution();
  return query<{ company_id: string; source: string; medium: string; campaign: string; requests: string; paid: string; conversions: string }>(
    `SELECT company_id, source, medium, campaign, count(*)::text requests, count(*) FILTER (WHERE payment_status='paid')::text paid,
            count(conversion_sent_at)::text conversions
     FROM lead_origins WHERE company_id = ANY($1) AND ($2 OR NOT test_data)
     GROUP BY 1,2,3,4 ORDER BY 1, count(*) DESC`, [[...ATTRIBUTION_COMPANIES], includeTest]);
}
