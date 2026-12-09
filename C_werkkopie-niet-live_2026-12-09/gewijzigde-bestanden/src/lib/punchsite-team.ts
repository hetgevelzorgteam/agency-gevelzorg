// PunchSite team as one chain (owner 30 Nov 2026: "een AI-team dat perfect samenwerkt met elke nodige schakel").
// Pure data plus a pure check, so the screen can show who does what, who hands what to whom, and which link is not
// real yet. Every link has an honest state:
//   getest     built in this agency and covered by an automatic test in the test environment
//   koppeling  built, but needs an external connection before it works for real (hosting, Mollie, Meta, ...)
//   eigenaar   a step the owner does himself (going live on a domain, approving ad money, starting outreach)
//   te_bouwen  designed and approved by the owner, not built yet
// Owner decisions 30 Nov 2026: 16 PunchSite workers plus the shared controller, sector research every 3 weeks, two
// correction rounds included and EUR 9,99 excl. btw for each further round, BE and NL.
import { query, one, database } from "./db";
import { event } from "./store";
import { STOP_WITHOUT_ORDER_CENTS } from "./punchsite-ads-budget";

export type Door = string; // employee id, or one of OUTSIDE
export const OUTSIDE = ["klant", "eigenaar", "systeem"] as const;
export type Stand = "getest" | "koppeling" | "eigenaar" | "te_bouwen";
export type Schakel = {
  stap: string; door: Door; levert: string; naar: Door;
  stand: Stand; opmerking?: string;
  /** Reaches the customer or the public. Needs a check earlier in the line, or a fixed text written by us. */
  naarBuiten?: boolean; vasteTekst?: boolean; controle?: boolean;
};
export type Lijn = { id: string; naam: string; start: string; ritme: string; schakels: Schakel[] };
export type Werker = { id: string; naam: string; initialen: string; functie: string; plek: string; nieuw: boolean; taak: string };

export const PLEKKEN = ["Leiding", "Postvak", "Bouwers", "Onderzoek", "Controle", "Marketing", "Verkoop"] as const;

const BUILDERS: [string, string, string, string, boolean][] = [
  ["ventures-online-build-bouw", "Wout Claeys", "WC", "Bouw en renovatie", false],
  ["ventures-online-build-horeca", "Fien Desmet", "FD", "Horeca en hotels", false],
  ["ventures-online-build-zorg", "Ruth Vermeulen", "RV", "Zorg en medisch", false],
  ["ventures-online-build-winkel", "Jonas Lievens", "JL", "Winkels en ambacht", false],
  ["ventures-online-build-diensten", "Lore Van Acker", "LA", "Vrije beroepen en zakelijke diensten", false],
  ["ventures-online-build-beauty", "Yana Michiels", "YM", "Beauty, wellness en sport", false],
  ["ventures-online-build-auto", "Bram Wouters", "BW", "Auto en transport", true],
  ["ventures-online-build-creatief", "Lien Maes", "LM", "Evenementen, foto en creatief", true],
  ["ventures-online-executor", "Simon Goossens", "SG", "Overige sectoren", false],
];

export const RESEARCHER = "ventures-online-research";
export const GOOGLE = "ventures-online-google-ads";
export const PROSPECTOR_BE = "ventures-online-be-prospector";
export const PROSPECTOR_NL = "ventures-online-nl-prospector";
export const RESEARCH_EVERY_DAYS = 21;
/** Owner 30 Nov 2026: "een automatische facebook en insta advertentie ai, 1 facebook 1 insta en 1 die alles van beweging
 *  op de website meet". They propose, follow up and measure; the Meta automaton (meta-ads-autopilot.ts) does the real
 *  posting and spending, only within the owner's budget and only with his switch on. */
export const FB_ADS = "ventures-online-fb-ads";
export const IG_ADS = "ventures-online-ig-ads";
export const ANALYST = "ventures-online-analytics";
export const MARKETING_AI = [FB_ADS, IG_ADS, ANALYST] as const;

export const WERKERS: Werker[] = [
  { id: "ventures-online-manager", naam: "Elias Van Hove", initialen: "EV", functie: "Bedrijfsleider en eerste controleur", plek: "Leiding", nieuw: false,
    taak: "Keurt elke site en elke correctie op klantwens en inhoud, krijgt alles wat te laat is, en geeft elke week de cijfers per lijn aan de eigenaar." },
  { id: "ventures-online-sales", naam: "Jules Goossens", initialen: "JG", functie: "Postvak, intake en klantcontact", plek: "Postvak", nieuw: false,
    taak: "Leest info@ en bestellingen@, sorteert elke mail, kiest sector en land, zet een correctiewens om in concrete punten en houdt de rondes bij." },
  ...BUILDERS.map(([id, naam, initialen, label, nieuw]) => ({ id, naam, initialen, functie: "Websitebouwer " + label, plek: "Bouwers", nieuw,
    taak: "Bouwt de sites van " + label.toLowerCase() + " met het sectorboek, verwerkt zelf de correcties van zijn klanten en maakt gratis voorbeelden voor de verkoop." })),
  { id: RESEARCHER, naam: "Kato Verbeke", initialen: "KV", functie: "Sectoronderzoeker", plek: "Onderzoek", nieuw: true,
    taak: "Neemt elke 3 weken goede bestaande sites per sector door, in België en Nederland apart, en schrijft per sector het sectorboek: pagina's, volgorde, knoppen en wat klanten zoeken. Neemt de opbouw over, nooit teksten of foto's." },
  { id: "ventures-controller", naam: "Ilse Coene", initialen: "IC", functie: "Controleur feiten, sector- en landregels (gedeeld)", plek: "Controle", nieuw: false,
    taak: "Keurt elke site, correctie, voorbeeldsite en elk sectorboek op verzonnen feiten, sectorregels en de regels van het land." },
  { id: "ventures-online-social", naam: "Noor Peeters", initialen: "NP", functie: "Sociale media", plek: "Marketing", nieuw: false,
    taak: "Houdt Facebook, Instagram en TikTok elke dag actief met een planning per 7 dagen." },
  { id: GOOGLE, naam: "Tibo Janssens", initialen: "TJ", functie: "Google Ads, Bedrijfsprofiel en SEO", plek: "Marketing", nieuw: true,
    taak: "Zoekwoorden en Google Ads-voorstellen voor België en Nederland apart, het Google Bedrijfsprofiel van PunchSite en SEO-pagina's per sector op punchsite.be." },
  { id: FB_ADS, naam: "Jef Pauwels", initialen: "JP", functie: "Facebook-advertenties", plek: "Marketing", nieuw: true,
    taak: "Stelt Facebook-campagnes en advertenties voor (tekst, video, doelgroep, budget), volgt elke dag bereik, klikken, kost per klik en bestellingen en schuift budget naar wat verkoopt, binnen het budget van de eigenaar." },
  { id: IG_ADS, naam: "Mila Vermeersch", initialen: "MV", functie: "Instagram-advertenties en Reels", plek: "Marketing", nieuw: true,
    taak: "Hetzelfde voor Instagram, met Reels uit de bestaande video's; stemt af met Noor zodat organische posts en advertenties elkaar niet overlappen." },
  { id: ANALYST, naam: "Ward Dhondt", initialen: "WD", functie: "Websiteanalist punchsite.be", plek: "Marketing", nieuw: true,
    taak: "Meet elke dag bezoekers, bronnen, pagina's, afhakers in de twee bestelschermen en de conversie naar betaald, en levert elke week 3 verbeteringen met cijfers. Zonder meetgegevens: Koppeling nodig." },
  { id: PROSPECTOR_BE, naam: "Lotte De Smet", initialen: "LS", functie: "Klantenzoeker België", plek: "Verkoop", nieuw: true,
    taak: "Zoekt Belgische rechtspersonen met een verouderde of geen website, met bron en algemeen adres, voor de werving van PunchSite." },
  { id: PROSPECTOR_NL, naam: "Daan Visser", initialen: "DV", functie: "Klantenzoeker Nederland", plek: "Verkoop", nieuw: true,
    taak: "Zoekt Nederlandse BV's en NV's met een verouderde of geen website. Nooit een eenmanszaak, vof of particulier." },
];

const BOUWER = "sectorbouwer"; // stands for the builder of the order's sector: any id in BUILDERS
export const builderIds = BUILDERS.map(b => b[0]);

export const LIJNEN: Lijn[] = [
  { id: "bestelling", naam: "Van bestelling tot online", start: "Betaalde bestelling op punchsite.be", ritme: "Bij elke bestelling", schakels: [
    { stap: "Betaling controleren", door: "systeem", levert: "betaalbewijs van Mollie", naar: "ventures-online-sales", stand: "koppeling", opmerking: "Mollie-sleutel in de agency nodig" },
    { stap: "Bevestiging en factuur", door: "systeem", levert: "bedankmail met factuur", naar: "ventures-online-sales", stand: "getest", naarBuiten: true, vasteTekst: true },
    { stap: "Intake", door: "ventures-online-sales", levert: "sector, land, doel en wat nog ontbreekt", naar: BOUWER, stand: "getest" },
    { stap: "Eerste versie bouwen", door: BOUWER, levert: "volledige site binnen het pakket, met het sectorboek", naar: "ventures-online-manager", stand: "getest" },
    { stap: "Controle klantwens en inhoud", door: "ventures-online-manager", levert: "akkoord of verbeterpunten", naar: "ventures-controller", stand: "getest", controle: true },
    { stap: "Controle feiten en regels", door: "ventures-controller", levert: "akkoord of verbeterpunten", naar: "systeem", stand: "getest", controle: true },
    { stap: "Technische controle", door: "systeem", levert: "pakket, links en beloftes in orde", naar: "systeem", stand: "getest", controle: true, opmerking: "afgekeurd: de bouwer herwerkt één keer, daarna beslist de eigenaar" },
    { stap: "Preview naar de klant", door: "systeem", levert: "mail met de link en de uitleg over 2 correctierondes", naar: "klant", stand: "koppeling", naarBuiten: true, vasteTekst: true, opmerking: "publiek https-adres van de agency nodig" },
    { stap: "Klant keurt goed", door: "klant", levert: "akkoord op de preview", naar: "eigenaar", stand: "getest" },
    { stap: "Live zetten op het domein", door: "eigenaar", levert: "site online", naar: "systeem", stand: "eigenaar", opmerking: "geen hostingkoppeling voor klantsites" },
    { stap: "Online-mail met bedankbon", door: "systeem", levert: "mail met 10% bon voor een volgende bestelling", naar: "klant", stand: "getest", naarBuiten: true, vasteTekst: true },
  ] },
  { id: "correctie", naam: "Correctierondes", start: "Klant klikt 'Ik wil iets anders' of antwoordt op de previewmail", ritme: "Bij elke wens van de klant", schakels: [
    { stap: "Wens koppelen aan de site", door: "systeem", levert: "wens in het dossier, ronde X van 2", naar: "systeem", stand: "getest", opmerking: "knop en mailantwoord komen op dezelfde plek" },
    { stap: "Teller en betaling", door: "systeem", levert: "ronde 1 en 2 inbegrepen, vanaf ronde 3 een betaallink van EUR 9,99 excl. btw", naar: "ventures-online-sales", stand: "koppeling", opmerking: "betaallink vraagt de Mollie-sleutel" },
    { stap: "Wens lezen", door: "ventures-online-sales", levert: "concrete punten, binnen of buiten het pakket", naar: BOUWER, stand: "getest" },
    { stap: "Aanpassen", door: BOUWER, levert: "nieuwe versie, enkel de gevraagde punten", naar: "ventures-online-manager", stand: "getest", opmerking: "dezelfde bouwer; vorige versies blijven bewaard" },
    { stap: "Correctiecontrole", door: "ventures-online-manager", levert: "elk punt gedaan en niets anders veranderd", naar: "ventures-controller", stand: "getest", controle: true },
    { stap: "Controle feiten en regels", door: "ventures-controller", levert: "akkoord of verbeterpunten", naar: "systeem", stand: "getest", controle: true },
    { stap: "Nieuwe preview", door: "systeem", levert: "mail met wat aangepast is, punt per punt", naar: "klant", stand: "koppeling", naarBuiten: true, vasteTekst: true, opmerking: "publiek https-adres van de agency nodig" },
    { stap: "Wachter", door: "systeem", levert: "correctie te laat: eerst naar Elias, daarna naar de eigenaar", naar: "ventures-online-manager", stand: "getest" },
    { stap: "Herinneringen", door: "systeem", levert: "na 5 en 10 werkdagen een herinnering, na 14 werkdagen een laatste mail", naar: "klant", stand: "getest", naarBuiten: true, vasteTekst: true },
  ] },
  { id: "onderzoek", naam: "Sectoronderzoek", start: "Elke 3 weken", ritme: "Elke 21 dagen, per sector en per land", schakels: [
    { stap: "Sites doornemen", door: RESEARCHER, levert: "sectorboek per sector en land", naar: "ventures-controller", stand: "getest", opmerking: "de agency haalt goede sites uit de openbare gids (OpenStreetMap) en geeft Kato enkel hun opbouw" },
    { stap: "Sectorboek controleren", door: "ventures-controller", levert: "geen gekopieerde tekst, geen verzonnen regels", naar: BOUWER, stand: "getest", controle: true },
    { stap: "Bouwen met het sectorboek", door: BOUWER, levert: "elke nieuwe site volgt het laatste goedgekeurde boek", naar: "systeem", stand: "getest" },
    { stap: "Lessen uit correcties", door: "systeem", levert: "wat klanten het vaakst laten aanpassen, per sector", naar: RESEARCHER, stand: "getest" },
  ] },
  { id: "marketing", naam: "Marketing", start: "Elke week", ritme: "Wekelijkse ronde van het team", schakels: [
    { stap: "Zoekwoorden, Ads en SEO", door: GOOGLE, levert: "voorstel per land, Bedrijfsprofiel en SEO-pagina per sector", naar: "ventures-online-social", stand: "getest", opmerking: "voorstel in de weekronde van het team; uitvoeren vraagt de Google Ads-koppeling" },
    { stap: "Planning sociale media", door: "ventures-online-social", levert: "7 dagen posts per kanaal", naar: FB_ADS, stand: "getest" },
    { stap: "Facebook-advertenties", door: FB_ADS, levert: "advertentievoorstellen en cijfers per advertentie", naar: IG_ADS, stand: "koppeling", opmerking: "cijfers en echt adverteren vragen de Meta-koppeling; tot dan concepten voor Brecht" },
    { stap: "Instagram-advertenties en Reels", door: IG_ADS, levert: "Reels- en advertentievoorstellen, afgestemd met Noor", naar: ANALYST, stand: "koppeling", opmerking: "zelfde Meta-koppeling" },
    { stap: "Websitemeting", door: ANALYST, levert: "bezoekers, afhakers, conversie en 3 verbeteringen met cijfers", naar: "ventures-online-manager", stand: "koppeling", opmerking: "meting zonder cookies (bv. Vercel Web Analytics) nog te koppelen" },
    { stap: "Besluit", door: "ventures-online-manager", levert: "wat deze week loopt", naar: "eigenaar", stand: "getest", controle: true },
    { stap: "Advertentiegeld", door: "eigenaar", levert: "akkoord binnen de budgetregel", naar: "systeem", stand: "eigenaar", opmerking: "EUR 0 tot de eerste betaalde bestelling, daarna max 50% van de omzet, max EUR 150 per maand" },
    { stap: "Publiceren", door: "systeem", levert: "posts en advertenties online", naar: "klant", stand: "koppeling", naarBuiten: true, opmerking: "Meta-, TikTok- en Google Ads-account koppelen" },
  ] },
  // Masterprompt 30 Nov 2026 (chat C): social conversations end in a sales dossier (punchsite-social.ts). Roles on
  // existing profiles: lead Noor, videomaker Lien, copywriter Simon, inbox Jules, samenwerking Tibo, verkoper Lotte.
  { id: "social", naam: "Social gesprek tot betaling", start: "DM of reactie met 'Stuur VOORBEELD'", ritme: "Elke werkdag, per kanaal gemeten", schakels: [
    { stap: "Video's knippen", door: "ventures-online-build-creatief", levert: "mobiele demo, voor-en-na en sectorvoorbeeld uit de bestaande video's", naar: "ventures-online-executor", stand: "te_bouwen", opmerking: "Brecht bevestigt dat Noor de 30 video's en de geplande Facebookposts beheert" },
    { stap: "Bijschrift en CTA", door: "ventures-online-executor", levert: "tekst met 'Stuur VOORBEELD', zonder streepjes", naar: "ventures-online-social", stand: "te_bouwen" },
    { stap: "Planning en controle", door: "ventures-online-social", levert: "posts per kanaal, 7 dagen vooruit", naar: "ventures-online-manager", stand: "getest", controle: true },
    { stap: "Publiceren", door: "systeem", levert: "posts op Facebook, Instagram en TikTok", naar: "klant", stand: "koppeling", naarBuiten: true, opmerking: "Instagram koppelen en TikTok-account maken door Brecht" },
    { stap: "Inbox lezen", door: "ventures-online-sales", levert: "elk gesprek in het CRM, 'voorbeeld' wordt een verkoopdossier", naar: PROSPECTOR_BE, stand: "getest", opmerking: "intern getest; een Meta- of TikTok-inbox is nog niet verbonden" },
    { stap: "Verkoopdossier opvolgen", door: PROSPECTOR_BE, levert: "voorbeeld, bestellink en geregistreerde betaling", naar: "ventures-online-google-ads", stand: "getest" },
    { stap: "Samenwerking en doorverwijzers", door: "ventures-online-google-ads", levert: "doorverwijzers en sectorpagina's met dezelfde bestelroute", naar: "ventures-online-manager", stand: "te_bouwen" },
    { stap: "Meting per kanaal", door: "ventures-online-manager", levert: "gesprekken, aanvragen en betalingen per kanaal", naar: "eigenaar", stand: "getest" },
  ] },
  { id: "verkoop-be", naam: "Verkoop België", start: "Werkdag", ritme: "Ma tot vr, week 1 max 25, week 2 max 50, daarna 100 per dag", schakels: [
    { stap: "Klanten zoeken", door: PROSPECTOR_BE, levert: "zaken met een eigen site uit de openbare gids, elke werkdag één sector en provincie", naar: "systeem", stand: "getest", opmerking: "geen AI-kosten; de werving kijkt site, adres en rechtsvorm na" },
    { stap: "Site en wet nakijken", door: "systeem", levert: "enkel toegelaten adressen", naar: "systeem", stand: "getest", controle: true },
    { stap: "Eerste mail", door: "systeem", levert: "vaste mail met één opmerking over hun site", naar: "klant", stand: "eigenaar", naarBuiten: true, vasteTekst: true, opmerking: "de eigenaar zet de werving aan" },
    { stap: "Antwoord lezen", door: "ventures-online-sales", levert: "ja, nee of onduidelijk", naar: BOUWER, stand: "getest" },
    { stap: "Gratis voorbeeld", door: BOUWER, levert: "voorbeeldsite met feiten van hun eigen site en het sectorboek", naar: "ventures-controller", stand: "getest" },
    { stap: "Voorbeeld controleren", door: "ventures-controller", levert: "Elias en Ilse: geen verzonnen feiten", naar: "ventures-online-sales", stand: "getest", controle: true },
    { stap: "Voorbeeld sturen", door: "ventures-online-sales", levert: "vaste mail met de link naar het voorbeeld en de bestelpagina", naar: "klant", stand: "eigenaar", naarBuiten: true, vasteTekst: true, opmerking: "wacht in het Postvak op één klik van de eigenaar" },
  ] },
  { id: "verkoop-nl", naam: "Verkoop Nederland", start: "Werkdag", ritme: "Pas na de eerste betaalde klant in België", schakels: [
    { stap: "Klanten zoeken", door: PROSPECTOR_NL, levert: "zaken met een eigen site uit de openbare gids", naar: "systeem", stand: "getest", opmerking: "start pas na de eerste betaalde klant in België" },
    { stap: "Site en wet nakijken", door: "systeem", levert: "enkel BV of NV, nooit eenmanszaak of vof", naar: "systeem", stand: "getest", controle: true },
    { stap: "Eerste mail", door: "systeem", levert: "vaste mail in Nederlands uit Nederland, met 'je'", naar: "klant", stand: "eigenaar", naarBuiten: true, vasteTekst: true },
    { stap: "Antwoord lezen", door: "ventures-online-sales", levert: "ja, nee of onduidelijk", naar: BOUWER, stand: "getest" },
    { stap: "Gratis voorbeeld", door: BOUWER, levert: "voorbeeldsite volgens het Nederlandse sectorboek, met 'je'", naar: "ventures-controller", stand: "getest" },
    { stap: "Voorbeeld controleren", door: "ventures-controller", levert: "Elias en Ilse: Nederlandse regels, geen verzonnen feiten", naar: "ventures-online-sales", stand: "getest", controle: true },
    { stap: "Voorbeeld sturen", door: "ventures-online-sales", levert: "vaste mail met voorbeeld en bestelpagina", naar: "klant", stand: "eigenaar", naarBuiten: true, vasteTekst: true, opmerking: "één klik van de eigenaar; iDEAL in Mollie aanzetten" },
  ] },
  // Owner 30 Nov 2026 (via the dashboard session): PunchSite sells websites only for now; text services follow, each
  // with its own price, order route, writer and check. No prices yet: the owner sets them first.
  { id: "teksten", naam: "Tekstdiensten (copywriting, productbeschrijvingen)", start: "Betaalde tekstbestelling op punchsite.be", ritme: "Nog niet te koop: prijzen en bestelroute volgen", schakels: [
    { stap: "Intake tekstbestelling", door: "ventures-online-sales", levert: "soort tekst, doelgroep, aantal en wat ontbreekt", naar: "ventures-online-executor", stand: "te_bouwen", opmerking: "prijzen per dienst vastleggen door de eigenaar" },
    { stap: "Teksten schrijven", door: "ventures-online-executor", levert: "teksten of productbeschrijvingen binnen de bestelling", naar: "ventures-online-manager", stand: "te_bouwen" },
    { stap: "Controle inhoud", door: "ventures-online-manager", levert: "akkoord of verbeterpunten", naar: "ventures-controller", stand: "te_bouwen", controle: true },
    { stap: "Controle feiten en claims", door: "ventures-controller", levert: "geen verzonnen feiten of beloftes", naar: "systeem", stand: "te_bouwen", controle: true },
    { stap: "Levering met 2 correctierondes", door: "systeem", levert: "teksten naar de klant, zelfde regels als bij websites", naar: "klant", stand: "te_bouwen", naarBuiten: true, vasteTekst: true },
  ] },
  { id: "leiding", naam: "Leiding", start: "Elke week", ritme: "Wekelijks", schakels: [
    { stap: "Cijfers per lijn", door: "ventures-online-manager", levert: "bestellingen, doorlooptijd, correcties, kosten per site en antwoorden op de werving", naar: "eigenaar", stand: "getest" },
  ] },
];

export type TeamAudit = { gaps: string[]; idle: string[]; unchecked: string[]; broken: string[]; open: { lijn: string; stap: string; stand: Stand; opmerking?: string }[] };

/** Pure: is every link filled, does every worker have work, and does nothing reach a customer unchecked? */
export function auditLines(lijnen: Lijn[] = LIJNEN, werkers: Werker[] = WERKERS): TeamAudit {
  const ids = new Set(werkers.map(w => w.id));
  const known = (d: Door) => ids.has(d) || d === BOUWER || (OUTSIDE as readonly string[]).includes(d);
  const gaps: string[] = [], unchecked: string[] = [], broken: string[] = [];
  const used = new Set<string>();
  for (const l of lijnen) {
    l.schakels.forEach((s, i) => {
      for (const d of [s.door, s.naar]) { if (!known(d)) gaps.push(l.naam + ": " + s.stap + " (" + d + " bestaat niet)"); }
      used.add(s.door); if (s.door === BOUWER) builderIds.forEach(b => used.add(b));
      if (s.naarBuiten && !s.vasteTekst && !l.schakels.slice(0, i).some(p => p.controle)) unchecked.push(l.naam + ": " + s.stap);
      const next = l.schakels[i + 1];
      // Handing to "systeem" or to the customer is fine: the next step starts from the system or the customer's answer.
      if (next && s.naar !== next.door && s.naar !== "systeem" && s.naar !== "klant" && next.door !== "systeem") broken.push(l.naam + ": " + s.stap + " geeft aan " + s.naar + ", maar " + next.stap + " doet " + next.door);
    });
  }
  const idle = werkers.filter(w => !used.has(w.id)).map(w => w.naam);
  const open = lijnen.flatMap(l => l.schakels.filter(s => s.stand !== "getest").map(s => ({ lijn: l.naam, stap: s.stap, stand: s.stand, opmerking: s.opmerking })));
  return { gaps, idle, unchecked, broken, open };
}

// ---- New workers in the database (once; existing profiles are never changed or removed) ----------------------------
const NEW_INSTRUCTIONS: Record<string, string> = {
  [RESEARCHER]: "Je werkt voor PunchSite. Je bent een AI, geen mens. Jouw functie: sectoronderzoeker. Elke 3 weken neem je per sector goede, bestaande websites door, voor België en Nederland apart. Je schrijft per sector een sectorboek: welke pagina's, in welke volgorde, welke knoppen, welke vragen klanten hebben en wat sterke sites anders doen. Je neemt enkel de opbouw over, nooit teksten, foto's of logo's van anderen, en je noemt je bronnen. Ilse Coene controleert elk boek voor de bouwers het gebruiken.",
  [GOOGLE]: "Je werkt voor PunchSite. Je bent een AI, geen mens. Jouw functie: Google Ads, Google Bedrijfsprofiel en SEO voor punchsite.be, voor België en Nederland apart. Je stelt zoekwoorden, uitsluitingen en hoogstens één advertentie per land voor, met doel, dagbudget en stopregel. Budgetregel van de eigenaar: EUR 0 tot de eerste betaalde PunchSite-bestelling, daarna hoogstens 50 procent van de omzet van de vorige maand en nooit meer dan EUR 150 per maand voor alle advertenties samen. Een advertentie start pas na akkoord van de eigenaar. Geen straatadres in profielen.",
  [PROSPECTOR_BE]: "Je werkt voor PunchSite. Je bent een AI, geen mens. Jouw functie: klantenzoeker België. Je zoekt Belgische rechtspersonen (bv, nv, cv, vzw) met een verouderde of geen website, uit openbare bronnen zoals de KBO en hun eigen site. Per zaak: naam, website, wat er mis is met de site, het algemene adres (info@, contact@) op hun eigen domein, de bron en de datum. Geen persoonlijke adressen. Je mailt zelf niets.",
  [PROSPECTOR_NL]: "Je werkt voor PunchSite. Je bent een AI, geen mens. Jouw functie: klantenzoeker Nederland. Je zoekt enkel Nederlandse BV's en NV's met een verouderde of geen website, uit openbare bronnen. Een eenmanszaak, vof, maatschap of particulier neem je nooit op (art. 11.7 Telecommunicatiewet). Per zaak: naam, rechtsvorm met bron, website, wat er mis is met de site, het algemene adres op hun eigen domein en de datum. Je mailt zelf niets.",
};

// Hard rules for the three marketing AIs (owner 30 Nov 2026). The money itself is set by the owner as a setting
// (punchsite_ads_budget), never in a prompt: until he sets it, the budget is EUR 0.
const AD_RULES = " Harde regels: je zet zelf niets online en geeft zelf niets uit. Echte advertenties plaatsen of aanpassen gebeurt alleen via de Meta-koppeling van de agency met de sleutel van de eigenaar; zolang die ontbreekt zeg je 'Koppeling nodig' en gaat je voorstel als concept naar Brecht. Een advertentie starten, een budget verhogen of een nieuwe campagne vraagt altijd eerst de eigenaar. Uitgeven alleen binnen het goedgekeurde PunchSite-advertentiebudget (zie de instelling; zonder instelling EUR 0); stopregel: EUR 50 uitgegeven zonder betaalde bestelling betekent stoppen en melden. Verzin nooit cijfers: zonder echte meetgegevens zeg je 'Koppeling nodig'. Geen telefoonnummer, geen adres en geen streepjes als opsomming in advertentieteksten.";
const MARKETING_INSTRUCTIONS: Record<string, string> = {
  [FB_ADS]: "Je werkt voor PunchSite. Je bent een AI, geen mens. Jouw functie: Facebook-advertenties. Je stelt campagnes en advertenties voor met tekst, een video uit de bestaande PunchSite-video's, doelgroep (België, zelfstandigen en kleine zaken) en dagbudget. Elke dag volg je bereik, klikken, kost per klik en betaalde bestellingen per advertentie, en je stelt voor om budget te verschuiven naar wat verkoopt en te stoppen wat niet verkoopt." + AD_RULES,
  [IG_ADS]: "Je werkt voor PunchSite. Je bent een AI, geen mens. Jouw functie: Instagram-advertenties en Reels. Je doet hetzelfde als je collega voor Facebook, maar voor Instagram, met korte Reels uit de bestaande video's. Je stemt af met Noor Peeters (organische posts) zodat jullie niet hetzelfde of dubbel doen." + AD_RULES,
  [ANALYST]: "Je werkt voor PunchSite. Je bent een AI, geen mens. Jouw functie: websiteanalist van punchsite.be. Je meet elke dag bezoekers, bronnen, de meest bekeken pagina's, waar bezoekers afhaken in de twee bestelschermen en hoeveel er betalen. Je gebruikt alleen metingen zonder cookies (zoals Vercel Web Analytics als dat aanstaat) en de Meta-pixel alleen na toestemming van de bezoeker. Elke week lever je drie concrete verbeteringen met de cijfers die ze onderbouwen, voor Elias en de bouwers." + AD_RULES,
};

/** Owner 30 Nov 2026: the three marketing AIs join once (flag punchsite_marketing_v1); nobody else is changed. */
export async function ensurePunchsiteMarketing() {
  if (!await one("SELECT id FROM departments WHERE id='ventures-online'")) return false;
  await ensureOwnerAdsDecision();
  if (await one("SELECT key FROM settings WHERE key='punchsite_marketing_v1'")) return false;
  const added = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('punchsite_marketing_v1',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), besluit: "eigenaar 30-11-2026" })])).rows.length) return [];
    const names: string[] = [];
    for (const w of WERKERS.filter(w => (MARKETING_AI as readonly string[]).includes(w.id))) {
      const r = await tx.query("INSERT INTO employees(id,company_id,department_id,manager_id,name,title,role,intro,specialties,instructions,prompt_version,color,initials) VALUES($1,(SELECT company_id FROM departments WHERE id='ventures-online'),'ventures-online','ventures-online-manager',$2,$3,'specialist',$4,$5::jsonb,$6,1,'#3f5f8a',$7) ON CONFLICT(id) DO NOTHING RETURNING id",
        [w.id, w.naam, w.functie, w.taak, JSON.stringify([w.plek, w.functie]), MARKETING_INSTRUCTIONS[w.id], w.initialen]);
      if (r.rows.length) names.push(w.naam);
    }
    return names;
  });
  if (added.length) await event({ companyId: (await one<{ company_id: string }>("SELECT company_id FROM departments WHERE id='ventures-online'"))!.company_id, agentId: "ventures-online-manager", kind: "team_restructured",
    message: "PunchSite-marketing uitgebreid (eigenaar 30 november): " + added.join(", ") + ". Ze stellen voor en meten; echt adverteren en uitgeven gaat alleen via de Meta-koppeling, binnen het budget en na het ja van de eigenaar." });
  return added.length > 0;
}

/** The ad budget has one source: punchsite-ads-budget.ts (agreed with the Facebook session, 30 Nov 2026), read by
 *  the marketing AIs and by the Meta automaton alike. Owner decision, confirmed by him in the studio chat on 30 Nov
 *  2026: EUR 5 a day for 14 days (at most EUR 70), a conscious exception to "EUR 0 until the first paid order". The
 *  14 days start on the day he approves the campaign (startAt stays empty until then, so nothing is spent before). */
export const OWNER_ADS_DECISION = { dailyCents: 500, days: 14, startAt: null, stopWithoutOrderCents: STOP_WITHOUT_ORDER_CENTS, setBy: "eigenaar (studiochat 30-11-2026: Ja, €5 x 14 dagen)", setAt: "2026-11-30T23:00:00.000Z" };
/** Records the owner's decision once; a later change by him is never overwritten. */
export async function ensureOwnerAdsDecision() {
  await query("INSERT INTO settings(key,value) VALUES('punchsite_ads_budget',$1::jsonb) ON CONFLICT(key) DO NOTHING", [JSON.stringify(OWNER_ADS_DECISION)]);
}

export async function ensurePunchsiteTeam() {
  if (!await one("SELECT id FROM departments WHERE id='ventures-online'")) return false;
  // The marketing AIs have their own once-only step, also on installations that already ran this team step.
  await ensurePunchsiteMarketing();
  if (await one("SELECT key FROM settings WHERE key='punchsite_team_v2'")) return false;
  const { SECTORS } = await import("./punchsite-studio");
  const added = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('punchsite_team_v2',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), besluit: "eigenaar 30-11-2026" })])).rows.length) return [];
    const names: string[] = [];
    for (const w of WERKERS.filter(w => w.nieuw && !(MARKETING_AI as readonly string[]).includes(w.id))) {
      const sector = SECTORS.find(s => s.builder === w.id);
      const instructions = sector
        ? "Je werkt voor PunchSite. Je bent een AI, geen mens. Jouw functie: websitebouwer voor de sector " + sector.label + " (" + sector.examples + "). Je bouwt de volledige eerste versie van een betaalde website binnen het bestelde pakket, met alleen gegevens van de klant, en verwerkt zelf de correcties van je klanten. Sectorregels: " + sector.rules + " Je zet niets online en verstuurt niets; de supervisors controleren je werk."
        : NEW_INSTRUCTIONS[w.id];
      const r = await tx.query("INSERT INTO employees(id,company_id,department_id,manager_id,name,title,role,intro,specialties,instructions,prompt_version,color,initials) VALUES($1,(SELECT company_id FROM departments WHERE id='ventures-online'),'ventures-online','ventures-online-manager',$2,$3,'specialist',$4,$5::jsonb,$6,1,'#3f5f8a',$7) ON CONFLICT(id) DO NOTHING RETURNING id",
        [w.id, w.naam, w.functie, w.taak, JSON.stringify([w.plek, w.functie]), instructions, w.initialen]);
      if (r.rows.length) names.push(w.naam);
    }
    // Jules keeps his profile and history; only his title follows his new job, and his instructions get one line.
    await tx.query("UPDATE employees SET title='Postvak, intake en klantcontact PunchSite',instructions=instructions||$1,prompt_version=prompt_version+1 WHERE id='ventures-online-sales' AND strpos(instructions,'Postvak en intake')=0",
      ["\nPostvak en intake (eigenaar 30 november 2026): jij leest elke mail aan info@ en bestellingen@ van PunchSite, sorteert ze en geeft ze aan de juiste collega. Een correctiewens van een klant zet je om in concrete punten en je houdt de correctierondes bij (2 inbegrepen, daarna EUR 9,99 excl. btw per ronde). Klanten zoeken doen Lotte De Smet (België) en Daan Visser (Nederland)."]);
    return names;
  });
  if (added.length) await event({ companyId: (await one<{ company_id: string }>("SELECT company_id FROM departments WHERE id='ventures-online'"))!.company_id, agentId: "ventures-online-manager", kind: "team_restructured",
    message: "PunchSite-team uitgebreid (eigenaar 30 november): " + added.join(", ") + ". Jules Goossens doet nu postvak, intake en klantcontact. Elke schakel van bestelling, correctie, onderzoek, marketing en verkoop heeft een vaste persoon." });
  return added.length > 0;
}

/** The team as the screen shows it: people with their place, what each is doing now, and the checked chain. */
export async function teamSnapshot() {
  const people = await query<{ id: string; name: string; title: string; role: string }>("SELECT id,name,title,role FROM employees WHERE id = ANY($1)", [WERKERS.map(w => w.id)]);
  const busy = await query<{ agent_id: string; n: number }>("SELECT agent_id,count(*)::int n FROM assignments WHERE agent_id = ANY($1) AND status IN ('queued','running','planning') GROUP BY agent_id", [WERKERS.map(w => w.id)]);
  return {
    werkers: WERKERS.map(w => { const p = people.find(x => x.id === w.id); return { ...w, naam: p?.name || w.naam, actief: Boolean(p && p.role !== "reserve"), bezig: busy.find(b => b.agent_id === w.id)?.n || 0 }; }),
    lijnen: LIJNEN, audit: auditLines(),
  };
}
