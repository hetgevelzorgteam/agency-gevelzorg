// PunchSite B2B outreach rules (owner decisions 30 Nov 2026). Pure functions only: no database, no network, so they
// are tested directly and shared by communications.ts, the queue and the dry run without circular imports.
//
// Sender info@punchsite.be (mailbox mail-punchsite). Volume per working day: week 1 at most 25, week 2 at most 50,
// then 100; 100 is the hard ceiling for PunchSite. GevelZorg and the other companies keep their own maximum of 25.
//
// Law, checked per country before any first contact:
//  BE: WER XII.13 and KB 4 april 2003: a legal person at its impersonal, published address, always with an opt-out.
//  NL: art. 11.7 Telecommunicatiewet: only a BV or NV. An eenmanszaak, vof, maatschap or a private person needs prior
//      consent, so is never mailed. An unknown legal form is never mailed either.
import { detectLegalForm, legalPersonForm } from "./legal-form";

export const PUNCHSITE_OUTREACH_MAX_PER_DAY = 100;
/** Ramp by week since the owner switched outreach on: week 1, week 2, from week 3. */
export const PUNCHSITE_RAMP = [25, 50, 100] as const;
export const PUNCHSITE_SENDER_MAILBOX = "mail-punchsite";
export const PUNCHSITE_SENDER_EMAIL = "info@punchsite.be";
export const PUNCHSITE_ORDER_URL = "https://punchsite.be/bestellen";
/** Fixed follow-up moment: 5 working days. Outreach only leaves Mon-Fri, so that is always 7 calendar days. */
export const PUNCHSITE_FOLLOW_UP_WORKING_DAYS = 5;

export type Country = "BE" | "NL";

const dayNumber = (day: string) => Math.floor(Date.parse(day + "T12:00:00Z") / 86400000);

/** Daily cap on a given office day (YYYY-MM-DD) for a ramp that started on rampStart. Never above 100, never negative.
 *  `chosen` is the owner's own lower limit, if he set one. A day before the start counts as week 1. */
export function punchsiteDailyLimit(rampStart: string, day: string, chosen: number = PUNCHSITE_OUTREACH_MAX_PER_DAY): number {
  const elapsed = Math.max(0, dayNumber(day) - dayNumber(rampStart));
  const ramp = PUNCHSITE_RAMP[Math.min(PUNCHSITE_RAMP.length - 1, Math.floor(elapsed / 7))];
  const own = Number.isFinite(chosen) ? Math.max(0, Math.floor(chosen)) : 0;
  return Math.min(PUNCHSITE_OUTREACH_MAX_PER_DAY, ramp, own);
}

/** Impersonal mailbox names. A personal address (jan@, j.peeters@) is never used, whatever the legal form. */
const GENERIC_LOCAL = /^(?:info|contact|hallo|hello|hi|office|kantoor|mail|post|admin|administratie|receptie|welkom|algemeen|bureau|secretariaat|sales|verkoop|service|klantenservice|support|team|reservaties|reserveren|reservatie|reservering|reserveringen|boekingen|bestellingen|vragen)$/i;

/** The address is impersonal and on the company's own domain (or a subdomain of it). */
export function genericCompanyAddress(email: string, domain: string): boolean {
  const m = /^([^@\s]+)@([^@\s]+)$/.exec((email || "").trim().toLowerCase());
  if (!m) return false;
  const host = m[2].replace(/^www\./, ""), own = (domain || "").toLowerCase().replace(/^www\./, "");
  return GENERIC_LOCAL.test(m[1]) && !!own && (host === own || host.endsWith("." + own));
}

export type ContactDecision = { allowed: boolean; reason: string };

/** The legal filter for one prospect. `legalForm` is our label (BV, NV, CV, ...); "" means unknown. */
export function contactAllowed(input: { country: Country; legalForm: string; email: string; domain: string }): ContactDecision {
  if (!genericCompanyAddress(input.email, input.domain)) return { allowed: false, reason: "Geen algemeen adres (info@, contact@) op het eigen domein." };
  const form = input.legalForm || "";
  if (!form) return { allowed: false, reason: "Rechtsvorm onbekend: niet mailen tot KBO of de eigen website een rechtspersoon toont." };
  if (input.country === "NL") {
    if (form === "BV" || form === "NV") return { allowed: true, reason: `NL ${form} op algemeen adres (art. 11.7 Tw).` };
    return { allowed: false, reason: `NL ${form}: geen BV of NV, eerst toestemming nodig (art. 11.7 Tw).` };
  }
  if (legalPersonForm(form)) return { allowed: true, reason: `BE rechtspersoon ${form} op algemeen adres (WER XII.13, KB 4 april 2003).` };
  return { allowed: false, reason: `BE ${form}: geen rechtspersoon, eerst toestemming nodig.` };
}

/** A Belgian enterprise number passes the modulo 97 check: the last two digits equal 97 minus (first eight mod 97). */
export function validEnterpriseNumber(digits: string): boolean {
  if (!/^[01]\d{9}$/.test(digits)) return false;
  return 97 - (Number(digits.slice(0, 8)) % 97) === Number(digits.slice(8));
}

/** The enterprise number a Belgian website publishes (legally required in the footer or colophon). Only numbers next to
 *  BTW, BE, KBO or ondernemingsnummer, or written as 0xxx.xxx.xxx, and only when the check digits are right, so a phone
 *  number is never read as one. Returns the 10 digits, or "" when there is none or more than one company is named. */
export function enterpriseNumberFromText(text: string): string {
  const found = new Set<string>();
  // The context group is the only optional prefix, so a match never starts on the space before "BE" and loses it.
  const re = /((?:BTW|TVA|VAT|KBO|BCE|ondernemingsn\w*|ond\.?\s?nr|O\.?N\.?|RPR|RPM)[\s.:#-]{0,6}(?:BE)?|\bBE)?\s?([01]\d{3})([.\s]?)(\d{3})\3(\d{3})(?!\d)/gi;
  for (const m of (text || "").matchAll(re)) {
    const digits = m[2] + m[4] + m[5], dotted = m[3] === ".";
    if ((m[1] || dotted) && validEnterpriseNumber(digits)) found.add(digits);
  }
  return found.size === 1 ? [...found][0] : "";
}

/** Our label for a Dutch legal form published on the site (KvK uittreksel is not used: that API is paid). */
export function legalFormFromText(text: string): string { return detectLegalForm(text); }

// ── Automatic site check ─────────────────────────────────────────────────────────────────────────────────────
export type SiteIssue =
  | { kind: "no_https" }          // no working https at all: the browser shows "Niet veilig"
  | { kind: "http_no_redirect" }  // https exists but the address opens on http
  | { kind: "not_mobile" }        // no viewport: the site does not scale on a phone
  | { kind: "old_copyright"; year: number };
export const OLD_COPYRIGHT_BEFORE = 2020;

const textOf = (html: string) => html.replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, " ").replace(/<[^>]+>/g, " ").replace(/&copy;|&#169;/gi, "©").replace(/&nbsp;/gi, " ").replace(/\s+/g, " ");

/** Newest year written next to a copyright mark, or null. "© 2012 - 2018" counts as 2018. */
export function copyrightYear(html: string): number | null {
  const text = textOf(html);
  let best: number | null = null;
  for (const m of text.matchAll(/(?:©|\(c\)|copyright)\s*(?:[^0-9]{0,40}?)((?:19|20)\d{2})(?:\s*[-–/]\s*((?:19|20)\d{2}))?/gi)) {
    const year = Number(m[2] || m[1]);
    if (!best || year > best) best = year;
  }
  return best;
}

export function analyseSite(input: { httpsWorks: boolean; httpRedirectsToHttps: boolean | null; html: string; now?: Date }): SiteIssue[] {
  const issues: SiteIssue[] = [];
  if (!input.httpsWorks) issues.push({ kind: "no_https" });
  else if (input.httpRedirectsToHttps === false) issues.push({ kind: "http_no_redirect" });
  if (input.html && !/<meta[^>]+name=["']?viewport/i.test(input.html)) issues.push({ kind: "not_mobile" });
  const year = copyrightYear(input.html || "");
  if (year && year < OLD_COPYRIGHT_BEFORE && year <= (input.now || new Date()).getFullYear()) issues.push({ kind: "old_copyright", year });
  return issues;
}

/** Issues as the prospect list wrote them ("opent op http, geen doorverwijzing naar https", "copyright 2015"). */
export function issuesFromText(text: string): SiteIssue[] {
  const t = (text || "").toLowerCase(), issues: SiteIssue[] = [];
  if (/geen doorverwijzing/.test(t)) issues.push({ kind: "http_no_redirect" });
  else if (/geen https|opent op http/.test(t)) issues.push({ kind: "no_https" });
  if (/niet (?:gsm|mobiel)/.test(t)) issues.push({ kind: "not_mobile" });
  const year = /copyright\s*((?:19|20)\d{2})/.exec(t);
  if (year) issues.push({ kind: "old_copyright", year: Number(year[1]) });
  return issues;
}

export function issueLabel(issue: SiteIssue): string {
  switch (issue.kind) {
    case "no_https": return "geen https";
    case "http_no_redirect": return "opent op http, geen doorverwijzing naar https";
    case "not_mobile": return "niet mobielvriendelijk";
    case "old_copyright": return "copyright " + issue.year;
  }
}

// ── Mail text ─────────────────────────────────────────────────────────────────────────────────────────────────
/** One concrete remark about their own site, in Belgian or Dutch wording (gsm vs mobiel). */
export function siteRemark(issue: SiteIssue, country: Country, domain: string): string {
  const phone = country === "NL" ? "mobiel" : "gsm";
  switch (issue.kind) {
    case "no_https": return `${domain} draait nog zonder beveiligde verbinding, dus veel browsers tonen bezoekers de melding 'Niet veilig'.`;
    case "http_no_redirect": return `${domain} opent nog op de onbeveiligde versie, dus de browser kan bezoekers 'Niet veilig' tonen.`;
    case "not_mobile": return `Op een ${phone} schaalt ${domain} niet mee, dus bezoekers moeten inzoomen om iets te lezen.`;
    case "old_copyright": return `Onderaan ${domain} staat nog ${issue.year}, dus een bezoeker kan denken dat de site niet meer bijgehouden wordt.`;
  }
}

/** The issue that a visitor notices first goes in the mail. */
const ISSUE_ORDER: SiteIssue["kind"][] = ["no_https", "not_mobile", "http_no_redirect", "old_copyright"];
export function mainIssue(issues: SiteIssue[]): SiteIssue | null {
  for (const kind of ISSUE_ORDER) { const hit = issues.find(i => i.kind === kind); if (hit) return hit; }
  return null;
}

export const PUNCHSITE_OPT_OUT: Record<Country, string> = {
  BE: "Liever geen mails meer van ons? Antwoord \"afmelden\" en we schrijven u niet meer.",
  NL: "Liever geen mails meer van ons? Antwoord \"afmelden\" en we mailen u niet meer.",
};
export const PUNCHSITE_SIGNATURE = "Met vriendelijke groet,\nHet team van PunchSite\ninfo@punchsite.be";

/** First mail. Short and human: one remark about their own site, the price from EUR 175 excl. btw, punchsite.be,
 *  "antwoord gewoon" for a free first example, opt-out. No name, no address, no phone, no VAT line, no dashes. */
export function composeOutreach(p: { name: string; domain: string; country: Country; issues: SiteIssue[] }): { subject: string; body: string } {
  const issue = mainIssue(p.issues);
  if (!issue) throw new Error("Zonder vastgesteld probleem met de site vertrekt er geen mail.");
  const nl = p.country === "NL";
  const lines = [
    nl ? "Beste," : "Goedendag,",
    "",
    `We keken even naar de website van ${p.name}. ${siteRemark(issue, p.country, p.domain)}`,
    "",
    nl
      ? "Wij maken voor ondernemers een frisse, snelle website die goed werkt op mobiel, vanaf €175 excl. btw. Een idee van ons werk vindt u op punchsite.be."
      : "Wij maken voor zelfstandigen en kmo's een frisse, snelle website die goed werkt op gsm, vanaf €175 excl. btw. Een idee van ons werk vindt u op punchsite.be.",
    "",
    "Benieuwd? Antwoord gewoon, dan maken we gratis een eerste voorbeeld van uw nieuwe site.",
    "",
    PUNCHSITE_SIGNATURE,
    "",
    PUNCHSITE_OPT_OUT[p.country],
  ];
  return { subject: `Uw website, ${p.name}`, body: lines.join("\n") };
}

/** The one reminder, 5 working days later. */
export function composeFollowUp(p: { country: Country; previous: string }): string {
  const nl = p.country === "NL";
  return [
    nl ? "Beste," : "Goedendag,",
    "",
    "Nog even een herinnering aan onze vorige mail. Een gratis eerste voorbeeld van uw nieuwe website staat nog voor u klaar om te maken: antwoord gewoon op deze mail.",
    "",
    PUNCHSITE_SIGNATURE,
    "",
    PUNCHSITE_OPT_OUT[p.country],
    "",
    "Onze vorige mail:",
    p.previous.slice(0, 3000),
  ].join("\n");
}

/** Concept answer to a positive reply. Always a draft: Jules or the owner approves it in the Postvak. */
export function composeSampleReply(p: { country: Country; name: string }): string {
  const nl = p.country === "NL";
  return [
    nl ? "Beste," : "Goedendag,",
    "",
    `Bedankt voor uw antwoord. We maken nu gratis een eerste voorbeeld van de nieuwe website van ${p.name} en mailen u de link zodra het klaar is. Het is een voorbeeld: u zit nergens aan vast.`,
    "",
    `Bevalt het? Dan bestelt u op ${PUNCHSITE_ORDER_URL}. U betaalt online bij het bestellen, daarna werken we uw site af en hebt u twee correctierondes.`,
    "",
    PUNCHSITE_SIGNATURE,
  ].join("\n");
}

/** Customer texts never use a dash as bullet or separator (owner rule). */
export const hasDashSeparator = (text: string) => /(^|\n)\s*[-–—]\s|\s[–—]\s|\s-\s/.test(text);

// ── Replies ───────────────────────────────────────────────────────────────────────────────────────────────────
export type ReplyKind = "positive" | "negative" | "unclear";
/** A deterministic reading of a reply to outreach. The opt-out is handled before this (isOptOut).
 *  Negative is checked first, so "geen interesse" never counts as interest. Anything else goes to a human. */
export function punchsiteReplyKind(text: string): ReplyKind {
  const t = (text || "").toLowerCase().replace(/\s+/g, " ").slice(0, 1500);
  if (/\b(?:geen interesse|niet geïnteresseerd|niet geinteresseerd|niet nodig|hoeft niet|nee(?: dank| bedankt|,|\.|!|$| hoor)|we hebben al|wij hebben al|we zijn tevreden|wij zijn tevreden|no thanks|not interested|pas (?:nog )?niet|geen (?:behoefte|nood|tijd|voorbeeld|nieuwe (?:web)?site)|hoeft geen|niet meer (?:te )?(?:mailen|sturen|contacteren)|laat (?:maar|ons met rust)|liever niet)/.test(t)) return "negative";
  if (/\b(?:ja|jawel|graag|interesse|geïnteresseerd|geinteresseerd|ok|oké|okay|prima|doe maar|benieuwd|stuur (?:maar|eens|gerust)|maak (?:maar|gerust)|voorbeeld|mag u|mag je|goed idee|akkoord|zeker|waarom niet|top)\b/.test(t)) return "positive";
  return "unclear";
}

/** The next working day on or after the given office day (Mon-Fri). */
export function nextWorkingDay(day: string, includeSame = false): string {
  let d = includeSame ? day : new Date(Date.parse(day + "T12:00:00Z") + 86400000).toISOString().slice(0, 10);
  for (;;) {
    const wd = new Date(d + "T12:00:00Z").getUTCDay();
    if (wd !== 0 && wd !== 6) return d;
    d = new Date(Date.parse(d + "T12:00:00Z") + 86400000).toISOString().slice(0, 10);
  }
}
