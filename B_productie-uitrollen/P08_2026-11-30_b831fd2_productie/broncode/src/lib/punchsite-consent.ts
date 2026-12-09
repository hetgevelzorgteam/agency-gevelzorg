// Cookietoestemming en meting voor punchsite.be (masterprompt deel 5, chat D, 30 nov 2026). VOORSTEL, niet actief.
// De site gebruikt vandaag geen cookies, analyse of trackers. Deze module is pas nodig wanneer de eigenaar
// statistieken of een advertentiepixel wil toevoegen; tot dan blijft de site zonder banner en zonder meting.
// Regels uit de GBA-pagina "Cookies en andere traceringsmiddelen" (gelezen 30 nov 2026, update 17/11/2023):
// toestemming vooraf, per doel, niets vooraf aangevinkt, weigeren even makkelijk als aanvaarden, geen cookiewall,
// intrekken even makkelijk als geven en dan echt wissen, voorkeurcookie in beginsel 6 maanden, analyse valt in
// principe NIET onder de uitzondering. Pure functies, zonder DOM, zodat alles getest wordt zonder browser.

export const CONSENT_COOKIE = "ps_keuze";
export const CONSENT_VERSION = 1; // verhogen bij elke nieuwe partner of nieuw doel: iedereen krijgt de vraag opnieuw
export const CONSENT_MAX_AGE_DAYS = 182; // GBA: voorkeurcookie in beginsel 6 maanden
const DAY = 86_400_000;

export type Purpose = "analytics" | "marketing";
export const PURPOSES: readonly Purpose[] = ["analytics", "marketing"];
export type Consent = { version: number; analytics: boolean; marketing: boolean; decidedAt: string; id: string };

/** Elk doel bepaalt welke scripts en cookies het mag zetten. Leeg tot de eigenaar een dienst kiest. */
export const PURPOSE_COOKIES: Record<Purpose, string[]> = { analytics: ["_pk_id", "_pk_ses"], marketing: ["_fbp", "_ttp", "_gcl_au"] };

export function decide(choice: Partial<Record<Purpose, boolean>>, now: Date, id: string): Consent {
  // Alleen een uitdrukkelijke true telt; ontbreken of iets anders is "nee" (niets vooraf aangevinkt).
  return { version: CONSENT_VERSION, analytics: choice.analytics === true, marketing: choice.marketing === true, decidedAt: now.toISOString(), id };
}
export const acceptAll = (now: Date, id: string) => decide({ analytics: true, marketing: true }, now, id);
export const rejectAll = (now: Date, id: string) => decide({}, now, id);

export function serializeConsent(c: Consent): string {
  return [c.version, c.analytics ? 1 : 0, c.marketing ? 1 : 0, Date.parse(c.decidedAt).toString(36), c.id].join(".");
}

/** Leest de keuze uit de cookiewaarde. Onbekend, verouderd of verlopen geeft null: dan opnieuw vragen. */
export function parseConsent(raw: string | null | undefined, now: Date): Consent | null {
  if (!raw) return null;
  const m = /^(\d+)\.([01])\.([01])\.([0-9a-z]+)\.([A-Za-z0-9_-]{6,40})$/.exec(raw.trim());
  if (!m || Number(m[1]) !== CONSENT_VERSION) return null;
  const at = parseInt(m[4], 36);
  if (!Number.isFinite(at) || at > now.getTime() + DAY || now.getTime() - at > CONSENT_MAX_AGE_DAYS * DAY) return null;
  return { version: CONSENT_VERSION, analytics: m[2] === "1", marketing: m[3] === "1", decidedAt: new Date(at).toISOString(), id: m[5] };
}

export function readCookie(header: string | null | undefined, name = CONSENT_COOKIE): string | null {
  for (const part of (header || "").split(";")) {
    const [k, ...v] = part.trim().split("=");
    if (k === name) return decodeURIComponent(v.join("="));
  }
  return null;
}

export function consentSetCookie(c: Consent): string {
  return `${CONSENT_COOKIE}=${encodeURIComponent(serializeConsent(c))}; Max-Age=${CONSENT_MAX_AGE_DAYS * 86400}; Path=/; SameSite=Lax; Secure`;
}

/** De banner staat er zolang er geen geldige keuze is; de site zelf blijft altijd bruikbaar (geen cookiewall). */
export const needsBanner = (c: Consent | null) => c === null;
export const allowed = (c: Consent | null, p: Purpose) => c !== null && c[p] === true;
export const allowedPurposes = (c: Consent | null) => PURPOSES.filter(p => allowed(c, p));

/**
 * Wijzigen of intrekken: elk doel dat van ja naar nee gaat, krijgt zijn cookies meteen gewist
 * (Max-Age=0, GBA: intrekken moet echt werken). Geeft de Set-Cookie-regels terug, nieuwe keuze eerst.
 */
export function changeConsent(previous: Consent | null, next: Consent): string[] {
  const wipe = PURPOSES.filter(p => allowed(previous, p) && !next[p]).flatMap(p => PURPOSE_COOKIES[p]);
  return [consentSetCookie(next), ...wipe.map(name => `${name}=; Max-Age=0; Path=/; SameSite=Lax; Secure`)];
}

/** Eerste laag van de banner: twee gelijkwaardige knoppen en een link naar de keuze per doel. */
export function bannerModel(lang: "nl" | "fr" | "en" = "nl") {
  const t = {
    nl: { text: "Mogen we meten hoe bezoekers de site gebruiken (statistiek) en of onze advertenties werken (marketing)? Bestellen en betalen werkt altijd, ook als u weigert. U kunt uw keuze altijd wijzigen via 'Cookies' onderaan elke pagina.", accept: "Alles aanvaarden", reject: "Alles weigeren", choose: "Zelf kiezen", policy: "Cookiebeleid" },
    fr: { text: "Pouvons-nous mesurer l'utilisation du site (statistiques) et l'effet de nos publicités (marketing) ? Commander et payer fonctionne toujours, même si vous refusez. Modifiez votre choix via 'Cookies' en bas de chaque page.", accept: "Tout accepter", reject: "Tout refuser", choose: "Choisir", policy: "Politique cookies" },
    en: { text: "May we measure how visitors use the site (statistics) and whether our ads work (marketing)? Ordering and paying always works, even if you refuse. Change your choice any time via 'Cookies' at the bottom of every page.", accept: "Accept all", reject: "Reject all", choose: "Choose", policy: "Cookie policy" },
  }[lang];
  return {
    text: t.text, policyHref: "/privacy#cookies",
    // Zelfde vorm en gewicht voor aanvaarden en weigeren: geen kleurtruc die één knop voortrekt.
    buttons: [{ action: "accept" as const, label: t.accept, style: "primary" }, { action: "reject" as const, label: t.reject, style: "primary" }, { action: "choose" as const, label: t.choose, style: "link" }],
    toggles: PURPOSES.map(p => ({ purpose: p, checked: false })),
    blocksPage: false,
  };
}

/** Strikt noodzakelijke scripts laden altijd; meetscripts alleen per gegeven toestemming. */
export const ESSENTIAL_SCRIPTS = ["/bestel.js", "/chat.js"];
export const PURPOSE_SCRIPTS: Record<Purpose, string[]> = { analytics: ["/meting/statistiek.js"], marketing: ["/meting/pixel.js"] };
export function pageScripts(c: Consent | null): string[] {
  return [...ESSENTIAL_SCRIPTS, ...allowedPurposes(c).flatMap(p => PURPOSE_SCRIPTS[p])];
}

// ---- Meting zonder contactgegevens ----

const ALLOWED_KEYS = new Set(["event", "page", "package", "extras", "value", "currency", "source", "lang"]);
const EMAIL = /[^\s@]+@[^\s@]+\.[^\s@]+/;
const PHONE = /(?:\+|00)?\d[\d\s./-]{7,}\d/;
const IBAN = /\b[A-Z]{2}\d{2}(?:\s?[A-Z0-9]{4}){2,7}\b/;

/**
 * Alleen gekende, niet-persoonlijke velden gaan naar een analysedienst. Namen, e-mail, telefoon, adres,
 * opmerkingen en bestelreferenties vallen weg; een waarde die toch op contactgegevens lijkt, ook.
 */
export function sanitizeEvent(input: Record<string, unknown>): Record<string, string | number> {
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(input)) {
    if (!ALLOWED_KEYS.has(k)) continue;
    if (typeof v === "number" && Number.isFinite(v)) { out[k] = v; continue; }
    if (typeof v !== "string") continue;
    // Een paginapad zonder querystring: daar kan een e-mail of referentie in zitten.
    const s = (k === "page" ? v.split(/[?#]/)[0] : v).slice(0, 120);
    if (EMAIL.test(s) || PHONE.test(s) || IBAN.test(s)) continue;
    out[k] = s;
  }
  return out;
}

/** Waarheen een gebeurtenis mag. Zonder toestemming: nergens heen. Bestellen hangt hier nooit van af. */
export function trackingTargets(c: Consent | null, event: string): Purpose[] {
  const purposes = allowedPurposes(c);
  // Advertentiepixels krijgen alleen de conversie, geen gewone paginabezoeken.
  return purposes.filter(p => p === "analytics" || /^(purchase|begin_checkout)$/.test(event));
}

// ---- Interne totalen: enkel op bevestigde betaalstatus, ontdubbeld op bestelnummer ----

export type PaymentRecord = { reference: string; paymentId: string; status: string; amountCents: number; refundedCents?: number; paidAt?: string };

/**
 * Omzet volgens Mollie, niet volgens de pixel of de bedankpagina. Een bestelling telt één keer, ook bij
 * herhaalde webhooks of een tweede betaalpoging; alleen status "paid" telt; terugbetalingen gaan eraf.
 */
export function confirmedTotals(payments: PaymentRecord[]) {
  const byRef = new Map<string, PaymentRecord>();
  for (const p of payments) {
    if (p.status !== "paid" || !/^[A-Z0-9-]{4,40}$/i.test(p.reference)) continue;
    const seen = byRef.get(p.reference);
    // Bij twee betaalde betalingen voor één bestelling (dubbel betaald) telt de eerste; de tweede is terug te storten.
    if (!seen || (p.paidAt || "") < (seen.paidAt || "")) byRef.set(p.reference, p);
  }
  const counted = [...byRef.values()];
  const gross = counted.reduce((s, p) => s + p.amountCents, 0);
  const refunded = counted.reduce((s, p) => s + Math.min(p.refundedCents || 0, p.amountCents), 0);
  const duplicates = payments.filter(p => p.status === "paid" && byRef.get(p.reference) && byRef.get(p.reference)!.paymentId !== p.paymentId).map(p => p.paymentId);
  return { orders: counted.length, grossCents: gross, refundedCents: refunded, netCents: gross - refunded, fullyRefunded: counted.filter(p => (p.refundedCents || 0) >= p.amountCents).length, duplicatePayments: [...new Set(duplicates)] };
}
