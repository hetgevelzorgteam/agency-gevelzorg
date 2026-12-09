// Dossierregister voor de werving van PunchSite (masterprompt eigenaar 30 nov 2026, deel 3, chat C).
// Pure functies: geen database, geen netwerk. Strenger dan contactAllowed in punchsite-outreach-rules.ts, omdat de
// eigenaar vroeg: "Rechtsvorm geeft op zichzelf geen toestemming" en "Hou twijfelgevallen in beoordeling".
//
// Bronnen, gelezen op 30 nov 2026:
//  KBO Open Data, gebruiksvoorwaarden art. 2.2: persoonsgegevens (alle gegevens van een natuurlijk persoon) niet voor
//  direct marketing; art. 2.3: alleen het doel dat bij de inschrijving werd opgegeven; art. 2.8: bron en datum vermelden;
//  art. 7: gratis. Daarom: een eenmanszaak wordt afgewezen en van een natuurlijk persoon bewaren we niets uit de KBO.
//  België: WER XII.13 en KB 4 april 2003 art. 1: ongevraagde mail mag alleen naar een rechtspersoon op een
//  onpersoonlijk adres, altijd met afmelding. Nederland: art. 11.7 Telecommunicatiewet, alleen BV of NV.
import { contactAllowed, genericCompanyAddress, mainIssue, type Country, type SiteIssue } from "./punchsite-outreach-rules";
import { legalPersonForm } from "./legal-form";

export type DossierStatus = "voorlopig geschikt" | "in beoordeling" | "afgewezen";

export type DossierInput = {
  name: string; domain: string; email: string; country: Country; sector: string;
  source: string; foundAt: string;
  /** De site is door de agency zelf opgehaald (niet alleen de lijst). */
  siteChecked: boolean; siteReachable: boolean;
  /** Het algemene adres staat letterlijk op de eigen site. */
  emailPublished: boolean;
  issues: SiteIssue[];
  enterpriseNumber: string;          // 10 cijfers of ""
  /** KBO publieke zoekfunctie of Open Data: null = niet opgevraagd. */
  kbo: null | { checkedOn: string; entityType: "Rechtspersoon" | "Natuurlijk persoon" | ""; form: string; active: boolean; source: string };
  siteLegalForm: string;             // rechtsvorm die de zaak zelf op haar site zet
  siteText: string;                  // opgehaalde tekst, voor bezwaren
  suppressed: boolean;               // adres of domein op de afmeldlijst
  duplicateOf: string;               // naam van een eerder dossier met hetzelfde adres of domein, of ""
};

export type Dossier = {
  name: string; domain: string; email: string; country: Country; sector: string;
  source: string; status: DossierStatus;
  enterpriseNumber: string; legalForm: string; legalFormSource: string;
  contactCategory: string; channel: string; objections: string[];
  reasons: string[]; missing: string[];
};

/** Zinnen waarmee een zaak op haar eigen site zegt dat ze geen reclame of prospectie wil. */
const OBJECTION_PATTERNS: [RegExp, string][] = [
  [/geen (?:ongevraagde |commerci[eë]le |)(?:reclame|publiciteit|advertenties|verkoopmails|verkoopsgesprekken)/i, "vraagt geen reclame"],
  [/geen (?:commerci[eë]le|ongevraagde) (?:e-?mails?|berichten|aanbiedingen|voorstellen)/i, "vraagt geen commerciële mail"],
  [/geen (?:prospectie|acquisitie|verkopers|vertegenwoordigers)/i, "vraagt geen prospectie"],
  [/acquisitie (?:naar aanleiding van|n\.?a\.?v\.?) deze (?:site|website|vacature) (?:wordt )?niet op prijs gesteld/i, "vraagt geen acquisitie"],
  [/(?:no|not) (?:unsolicited|commercial) (?:e-?mails?|offers|solicitation)/i, "no solicitation"],
  [/pas de (?:publicit[eé]|d[eé]marchage|sollicitation commerciale)/i, "pas de démarchage"],
  [/(?:stop|nee)[- ]?(?:reclame|pub)\b/i, "stop reclame"],
];

/** Gevonden bezwaren op de eigen site. Een bezwaar is altijd een harde nee. */
export function siteObjections(text: string): string[] {
  const t = (text || "").replace(/\s+/g, " ");
  return [...new Set(OBJECTION_PATTERNS.filter(([re]) => re.test(t)).map(([, label]) => label))];
}

/** Eén dossier beoordelen. Volgorde: harde nee eerst, dan ontbrekende of twijfelachtige informatie, pas dan geschikt. */
export function assessDossier(d: DossierInput): Dossier {
  const reasons: string[] = [], missing: string[] = [];
  const objections = siteObjections(d.siteText);
  const generic = genericCompanyAddress(d.email, d.domain);
  const natural = d.kbo?.entityType === "Natuurlijk persoon" || d.kbo?.form === "eenmanszaak";
  // Van een natuurlijk persoon nemen we niets uit de KBO over (art. 2.2): enkel het feit dat het geen rechtspersoon is.
  const legalForm = natural ? "eenmanszaak" : d.kbo?.form || d.siteLegalForm || "";
  const legalFormSource = natural ? "KBO (natuurlijk persoon, verder niets bewaard)" : d.kbo?.form ? d.kbo.source : d.siteLegalForm ? "eigen website (niet in het register nagekeken)" : "";
  const contactCategory = natural ? "natuurlijk persoon"
    : !d.email ? "geen adres" : !generic ? "persoonlijk of extern adres"
    : legalPersonForm(legalForm) || (d.country === "NL" && /^(BV|NV)$/.test(legalForm)) ? "rechtspersoon, algemeen adres" : "algemeen adres, rechtsvorm onzeker";

  // Harde nee.
  if (d.suppressed) reasons.push("Staat op de afmeldlijst.");
  if (d.duplicateOf) reasons.push(`Dubbel dossier: zelfde adres of domein als ${d.duplicateOf}.`);
  if (objections.length) reasons.push("Bezwaar op de eigen site: " + objections.join(", ") + ".");
  if (natural) reasons.push("Natuurlijk persoon (eenmanszaak): ongevraagde mail mag niet, en KBO-persoonsgegevens gebruiken we niet voor direct marketing.");
  if (d.kbo && d.kbo.form && !d.kbo.active) reasons.push("Volgens de KBO niet actief.");
  if (d.email && !generic) reasons.push("Geen algemeen adres op het eigen domein.");
  if (legalForm && !natural) {
    const legal = contactAllowed({ country: d.country, legalForm, email: d.email, domain: d.domain });
    if (!legal.allowed && generic) reasons.push(legal.reason);
  }
  if (reasons.length) return finish("afgewezen");

  // Twijfel of ontbrekende informatie: in beoordeling, nooit mailen.
  if (!d.siteChecked) missing.push("site nog niet door de agency nagekeken");
  else if (!d.siteReachable) missing.push("site onbereikbaar of weigert automatische bezoekers");
  if (!d.email) missing.push("geen algemeen adres gevonden");
  else if (d.siteChecked && !d.emailPublished) missing.push("adres niet letterlijk op de eigen site teruggevonden");
  if (d.siteChecked && d.siteReachable && !mainIssue(d.issues)) missing.push("geen vastgesteld probleem met de site");
  if (d.country === "BE") {
    if (!d.enterpriseNumber) missing.push("geen ondernemingsnummer op de eigen site");
    else if (!d.kbo) missing.push("ondernemingsnummer nog niet in de KBO nagekeken");
    else if (!d.kbo.form) missing.push("KBO: rechtsvorm niet herkend");
  }
  if (!legalForm) missing.push("rechtsvorm onbekend");
  else if (d.country === "BE" && !d.kbo?.form) missing.push("rechtsvorm alleen van de eigen site: twijfel");
  if (missing.length) return finish("in beoordeling");
  return finish("voorlopig geschikt");

  function finish(status: DossierStatus): Dossier {
    const channel = status === "voorlopig geschikt"
      ? "e-mail vanaf info@punchsite.be naar het algemene adres, met afmeldzin, na vrijgave door Brecht"
      : status === "in beoordeling" ? "nog geen: eerst ontbrekende info aanvullen" : "geen";
    return {
      name: d.name, domain: d.domain, email: d.email, country: d.country, sector: d.sector,
      source: `${d.source} (${d.foundAt})`, status,
      enterpriseNumber: natural ? "" : d.enterpriseNumber, legalForm, legalFormSource,
      contactCategory, channel, objections, reasons, missing,
    };
  }
}

/** Ontdubbelen op adres en domein, in de volgorde van de lijst. Geeft per dossier de naam van het eerste gelijke. */
export function duplicates(rows: { name: string; email: string; domain: string }[]): Map<number, string> {
  const seen = new Map<string, string>(), out = new Map<number, string>();
  rows.forEach((r, i) => {
    const keys = [r.email.trim().toLowerCase(), r.domain.trim().toLowerCase().replace(/^www\./, "")].filter(Boolean);
    const hit = keys.map(k => seen.get(k)).find(Boolean);
    if (hit) out.set(i, hit); else keys.forEach(k => seen.set(k, r.name));
  });
  return out;
}

/** De eerste batch: alleen voorlopig geschikte dossiers, hoogstens `limit`, ten hoogste `perSector` per sector zodat
 *  één sector niet alle reacties bepaalt. Geeft ook terug wat buiten de batch valt en waarom. */
export function selectBatch(dossiers: Dossier[], limit: number, perSector = Number.POSITIVE_INFINITY) {
  const batch: Dossier[] = [], later: { name: string; reason: string }[] = [];
  const count = new Map<string, number>();
  for (const d of dossiers) {
    if (d.status !== "voorlopig geschikt") continue;
    const n = count.get(d.sector) || 0;
    if (batch.length >= limit) later.push({ name: d.name, reason: `boven de batchgrootte van ${limit}` });
    else if (n >= perSector) later.push({ name: d.name, reason: `al ${perSector} uit de sector ${d.sector}` });
    else { batch.push(d); count.set(d.sector, n + 1); }
  }
  return { batch, later };
}

// ── Bezorging en opschalen ────────────────────────────────────────────────────────────────────────────────────
/** Het adres waarnaar een mail niet bezorgd kon worden, uit een bouncebericht (DSN). "" als het geen bounce is. */
export function bouncedRecipient(mail: { from: string; subject: string; body: string }): string {
  const isBounce = /mailer-daemon|postmaster/i.test(mail.from) || /undeliver|delivery status notification|delivery (?:has )?failed|niet bezorgd|onbestelbaar|returned mail|mail delivery failed/i.test(mail.subject);
  if (!isBounce) return "";
  const m = /final-recipient:\s*rfc822;\s*([^\s<>]+@[^\s<>]+)/i.exec(mail.body)
    || /original-recipient:\s*rfc822;\s*([^\s<>]+@[^\s<>]+)/i.exec(mail.body)
    || /(?:to|aan|naar)\s*<?([A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,})>?\s*(?:could not|kon niet|failed|is mislukt|bestaat niet)/i.exec(mail.body);
  return m ? m[1].toLowerCase().replace(/[.,;]+$/, "") : "";
}
/** Een harde bounce (adres bestaat niet) gaat op de afmeldlijst; een zachte (bus vol, tijdelijk) niet. */
export const hardBounce = (body: string) => /\b5\.\d\.\d\b|user unknown|does not exist|no such user|bestaat niet|unknown recipient|address rejected/i.test(body || "");

export type Delivery = { sent: number; bounced: number; complaints: number; replies: number; positive: number; paid: number };
export type ScaleDecision = { action: "pauze" | "gelijk houden" | "opschalen"; nextLimit: number; reason: string };

/** Opschalen op gemeten bezorging, klachten, reacties en verkopen, niet op voorspellingen. `ramp` is wat de bestaande
 *  opbouw (25, 50, 100) die dag toelaat; dit besluit kan alleen lager uitkomen, nooit hoger. Drempels:
 *  bounce 5% of meer of één klacht: pauze (pauzeknop) tot Brecht kijkt. Te weinig meting (minder dan 50 verstuurd): gelijk.
 *  Bounce onder 2%, geen klachten en minstens één reactie: de opbouw mag door. */
export function scaleDecision(m: Delivery, current: number, ramp: number): ScaleDecision {
  const bounceRate = m.sent ? m.bounced / m.sent : 0;
  if (m.complaints > 0) return { action: "pauze", nextLimit: 0, reason: `${m.complaints} klacht(en): werving gepauzeerd tot Brecht beslist.` };
  if (m.sent >= 20 && bounceRate >= 0.05) return { action: "pauze", nextLimit: 0, reason: `Bounce ${(bounceRate * 100).toFixed(1)}% (${m.bounced}/${m.sent}): lijst nakijken voor er meer vertrekt.` };
  if (m.sent < 50) return { action: "gelijk houden", nextLimit: Math.min(current, ramp), reason: `Pas ${m.sent} verstuurd: te weinig meting om op te schalen.` };
  if (bounceRate < 0.02 && m.replies > 0) return { action: "opschalen", nextLimit: ramp, reason: `Bounce ${(bounceRate * 100).toFixed(1)}%, geen klachten, ${m.replies} reactie(s), ${m.positive} positief, ${m.paid} betaald.` };
  return { action: "gelijk houden", nextLimit: Math.min(current, ramp), reason: m.replies ? `Bounce ${(bounceRate * 100).toFixed(1)}%: eerst onder 2%.` : "Nog geen enkele reactie: eerst de tekst of de lijst bijstellen." };
}
