// De Lille Ventures (005) as a working AI company inside the agency engine (owner decision 24 and 28 November 2026,
// migration/GROEIPLAN_2026-11-24.md §5c). The /ventures workspace keeps its own dossiers, TED source and cash ledger;
// this module only gives Ventures real AI employees with the agency's mindset, initiative, chat and budget machinery.
// Lean by design: a director, a controller and four teams; IronDeal and PunchSite get the extra roles the owner asked for.
// Hard rules: nothing is sent, published, bought, paid or signed by the AI. Every outward step is an owner decision.
import { query, one, database } from "./db";
import { event } from "./store";
import { localOfficeTime } from "./office-clock";

export const VENTURES_COMPANY = "de-lille-ventures";
/** Owner 29 Nov 2026: PunchSite and IronDeal are companies of their own in the agency (split-companies.ts).
 *  Their department and employee ids stay "ventures-online-*" and "ventures-trading-*" so history keeps its links. */
export const PUNCHSITE_COMPANY = "punchsite";
export const IRONDEAL_COMPANY = "irondeal";
/** Owner 30 Nov 2026: "verwijder ventures dan maar". YouTube becomes a company of its own; the tender radar and the
 *  shared controller become a shared service for every company (sidebar item, not a card under Ondernemingen).
 *  De Lille Ventures and the shared service stay in the database (history, links) but are hidden as companies. */
export const YOUTUBE_COMPANY = "youtube";
export const SHARED_COMPANY = "gedeelde-diensten";
export const RADAR_DEPARTMENT = "ventures-sales";
export const HIDDEN_COMPANIES = [VENTURES_COMPANY, SHARED_COMPANY] as const;
export const isHiddenCompany = (companyId: string | null | undefined) => !!companyId && (HIDDEN_COMPANIES as readonly string[]).includes(companyId);
/** Same house rules for all former Ventures teams: nothing goes out without the owner, no automatic outreach. */
export const VENTURES_FAMILY = [VENTURES_COMPANY, PUNCHSITE_COMPANY, IRONDEAL_COMPANY, YOUTUBE_COMPANY, SHARED_COMPANY] as const;
export const isVenturesFamily = (companyId: string | null | undefined) => !!companyId && (VENTURES_FAMILY as readonly string[]).includes(companyId);
/** Which company a former Ventures team belongs to after the split (29 and 30 Nov). */
export const TEAM_COMPANY: Record<string, string> = { online: PUNCHSITE_COMPANY, trading: IRONDEAL_COMPANY, media: YOUTUBE_COMPANY, sales: SHARED_COMPANY };
/** The company a team works for right now, read from the department, so events and tasks never point at a company
 *  that does not exist yet (before the split it is De Lille Ventures). */
export async function teamCompany(department: "ventures-online" | "ventures-trading" | "ventures-media" | "ventures-sales") {
  return (await one<{ company_id: string }>("SELECT company_id FROM departments WHERE id=$1", [department]))?.company_id || VENTURES_COMPANY;
}
const COLOR = "#3f5f8a";

export type VenturesTeam = { id: string; name: string; brand: string; mission: string; blocker: string;
  manager: [string, string]; executor: [string, string, string]; executorMission: string; success: string;
  /** Extra roles from the catalogue (owner 28 Nov, "geef gas"): id suffix, name, initials, title, mission. */
  extra?: [string, string, string, string, string][] };

/** Revenue tracks the owner chose (24 Nov); each starts with a stop rule, scale only after a first real payment.
 *  Dropshipping was removed by the owner on 28 Nov (19.10); the catalogue keeps its Dropshipping department as archive.
 *  Mapped onto the catalogue in src/ventures/catalogue.ts: online, trading and sales reuse those departments'
 *  managers and one of their roles under the same names; only media (YouTube) is new. Agency department ids carry a
 *  "ventures-" prefix and live in public.departments, so the ventures schema is never touched. */
/** PunchSite packages, prices set by the owner (29 Nov 2026, excl. btw). Not yet confirmed for publication: the team
 *  uses them in quotes as concept only; the website shows them only after the owner's yes. */
/** The first price sentence (v1), kept so applyPunchSitePricesV2 can replace exactly this sentence in stored prompts. */
export const PUNCHSITE_PRICES_V1 = "Prijzen vastgesteld door de eigenaar (29 november 2026, excl. btw, nog niet bevestigd voor publicatie): Basic tot 4 pagina's EUR 175; Professional 7 tot 12 pagina's EUR 219 (3D-animatie +EUR 50); Ultra tot 35 pagina's EUR 299 (3D-animatie inbegrepen, film +EUR 99). Gebruik ze alleen in concepten voor de eigenaar; verzin geen andere prijzen of kortingen.";
/** Owner 29 Nov 2026 (evening): packages unchanged, film EUR 49, new extras; same amounts as Mollie and the invoice. */
export const PUNCHSITE_PRICES = "Prijzen van de eigenaar (29 november 2026, excl. btw): Basic tot 4 pagina's EUR 175; Professional 7 tot 12 pagina's EUR 219; Ultra tot 35 pagina's EUR 299. Extra's: 3D-animatie EUR 50 (bij Ultra inbegrepen), bewegende film EUR 49, Google Ads-optimalisatie EUR 179, spoed EUR 39 (eerste voorbeeld binnen 1 werkdag), extra pagina EUR 19 per stuk, extra SEO-regiopagina EUR 19, Google Bedrijfsprofiel klaarzetten EUR 39, extra taal (FR of EN) EUR 49 per taal. De klant betaalt online bij het bestellen; eerste voorbeeld binnen 2 werkdagen na betaling en gegevens, met spoed binnen 1 werkdag. Verzin geen andere prijzen of kortingen.";
/** Owner 29 Nov 2026 (evening): one AI in the PunchSite team keeps Facebook, Instagram and TikTok going every day,
 *  as timeline posts and a few ads. The team gets two rounds in six days, so each round plans the next seven days
 *  in one go instead of costing a round per day. Ad money follows the owner's PunchSite budget rule. */
export const PUNCHSITE_SOCIAL = "Houd Facebook, Instagram en TikTok van PunchSite elke dag actief met één post per kanaal. Lever per ronde de planning voor de komende 7 dagen: per dag en per kanaal het beeld of de video (alleen bestaand materiaal uit Zorg-merken/online-merken/video en social, nooit beelden van anderen), het bijschrift, de hashtags en het tijdstip. Houd een vaste weeklijn: pakketten en prijzen, werkwijze in 3 stappen, een sector, voor en na, vragen van klanten, een oproep naar punchsite.be/bestellen. Elke post verwijst naar punchsite.be/bestellen. Publiceren gebeurt met de planner van het platform of de koppeling; zolang die koppeling ontbreekt staat ze op 'Koppeling nodig' en zet je de planning klaar voor wie het account beheert. Advertenties: stel per kanaal hoogstens één advertentie voor met doel, doelgroep, dagbudget, looptijd en stopregel. Budgetregel van de eigenaar: EUR 0 tot de eerste betaalde PunchSite-bestelling; daarna per maand hoogstens 50 procent van de betaalde PunchSite-omzet excl. btw van de vorige maand en nooit meer dan EUR 150 per maand voor alle advertenties samen; EUR 100 zonder bestelling betekent pauzeren. Een advertentie start pas na de eindcontrole van de eigenaar. Meet per week per kanaal bereik, klikken naar de bestelpagina en bestellingen, en schuif op naar wat bestellingen brengt. Geen streepjes als opsomming, alleen beloften die op punchsite.be staan, geen korting in ruil voor reviews, geen gekochte volgers of likes, en nooit een straatadres in profielen, posts of advertenties.";
export const VENTURES_TEAMS: VenturesTeam[] = [
  { id: "online", name: "Websites en teksten", brand: "PunchSite",
    mission: "Verdien met afgebakende digitale opdrachten: websites, teksten en productbeschrijvingen (geen boekhouding of fiscaal advies). Zoek elke dag openbare opdrachten die passen, kies die met de beste kans en prijs per uur, laat per opdracht een eigen voorstel schrijven en stel na elke oplevering een vervolgopdracht voor. Houd hoogstens drie vaste pakketten bij (wat erin zit, wat niet, wat de klant aanlevert, acceptatiecriteria, hoogstens twee correctierondes). " + PUNCHSITE_PRICES + " Google Ads en SEO alleen op voorstel, met marktbronnen. Neem een opdracht pas aan als opdrachtgever, omvang, termijn en betaling schriftelijk duidelijk zijn. Elke oplevering gaat eerst naar de eigenaar.",
    blocker: "Een account op een freelanceplatform maakt de eigenaar zelf aan; elk voorstel wordt door een mens verstuurd volgens de regels van dat platform.",
    manager: ["Elias Van Hove", "EV"], executor: ["Simon Goossens", "SG", "Copywriter · voorstellen en opleveringen"],
    executorMission: "Schrijf per gekozen opdracht een kort, eigen voorstel (geen standaardtekst) en maak wat de manager afbakende: sitestructuur, teksten en een testversie, in gewone taal en bruikbaar op een gsm. Gebruik alleen gegevens, foto's en referenties die de klant aanleverde en mocht gebruiken; geen nepbeoordelingen, verzonnen cijfers of overgenomen teksten. Zet niets online. Lever bij elke versie: gedaan, gecontroleerd, ontbreekt.",
    success: "eerste betaalde opdracht en één vervolgopdracht van dezelfde klant",
    extra: [["sales", "Jules Goossens", "JG", "Klanten en verkoop PunchSite", "Houd per klant en aanvraag bij wat gevraagd is, wat afgesproken is en wat nog ontbreekt. Bereid offertes en opvolgberichten voor als concept en stel na elke oplevering een vervolgopdracht voor. Versturen doet de eigenaar."],
      ["social", "Noor Peeters", "NP", "Sociale media PunchSite", PUNCHSITE_SOCIAL]] },
  { id: "trading", name: "Handel tussen landen", brand: "IronDeal",
    mission: "Bemiddel voor elke onderneming die iets zoekt of van iets af wil, tussen landen: overschotten, partijen en vraag in elke B2B-sector (machines en voertuigen, IT, kantoormeubilair, retailgoederen, voeding, horeca, textiel, restpartijen), alleen tussen ondernemingen en zonder eigen voorraad, op zoekvergoeding plus commissie. Zoek prijsverschillen en reken elke deal door: marge 10 tot 30 procent, met transport, verzekering, keuring, rechten en btw apart. Start geen zoekwerk zonder schriftelijke koop- of verkoopvraag met specificatie, budget, termijn, bestemming en vergoeding; openbare vraag zonder mandaat alleen als voorbeeld. Hoogstens drie kandidaten per vraag, met bron, datum, prijs en ontbrekende bewijsstukken. Geen dossier verder zolang de leverancierscontrole niet geslaagd is. Bij voeding, cosmetica, elektronica en medische goederen (en bij afval, schroot, hout en grondstoffen) zet je bovenaan 'regelgeving controleren (FAVV/CE/invoer)'; beloof nooit dat iets legaal, toegelaten of leverbaar is.",
    blocker: "Contract, keuring of bezoek en elke betaling doet de eigenaar; betalingen keurt hij zelf goed in zijn bankapp. Volgorde: voorschot koper ontvangen, keuring, pas dan voorschot aan verkoper. Neem nooit geld, goederen of eigendom op naam van de onderneming. Publieke naam is IronDeal; gebruik naar buiten nooit 'De Lille' (verwarring met een bestaande machinehandelaar).",
    manager: ["Mira De Sutter", "MS"], executor: ["Niels Bekaert", "NB", "Aanbodscanner · dealrekenaar"],
    executorMission: "Lever per kans: vraag, aanbod, bron en datum van beide prijzen, volledige kostprijs tot bij de koper, verwachte marge, vereiste keuringen en de grootste risico's. Onbekend blijft onbekend.",
    success: "één afgeronde deal met ontvangen commissie",
    extra: [
      ["supplier-check", "Simon Bekaert", "SB", "Leverancierscontroleur IronDeal", "Controleer elke kandidaat vóór iemand hem voorstelt: bestaat de onderneming in een officieel register, kloppen adres en telefoon met een zelf gevonden bron, is er een serie- of chassisnummer, eigendomsbewijs en de nodige documenten (zoals CE of Car-Pass), en zijn er fraudesignalen (opvallend lage prijs, haast, voorschot via geldtransfer, weigering van keuring, gewijzigd rekeningnummer). Eén oordeel: geslaagd, onvolledig of afgewezen, met reden. Geslaagd betekent dat de papieren kloppen, niet dat het goed gekeurd is."],
      ["deals", "Jules Bekaert", "JB", "Klanten en deals IronDeal", "Houd per koper en verkoper het dossier bij: vraag, mandaat, kandidaten, controle, voorstel en stand. Bereid dealvoorstellen, commissieafspraken en opvolgberichten voor als concept. Stel nooit twee partijen aan elkaar voor zonder toestemming van beide en zonder akkoord van de eigenaar."],
    ] },
  { id: "media", name: "YouTube", brand: "De Lille Media",
    mission: "Bepaal één niche voor één kanaal en analyseer welke formats en onderwerpen daar veel views halen. Maak eigen video's in die stijl: script, titel, thumbnail-briefing en planning.",
    blocker: "Het kanaal maakt of koppelt de eigenaar; video- en stemgeneratie staat op 'Koppeling nodig'. Nooit video's van anderen kopiëren of herposten, geen massa-uploads zonder eigen inbreng, geen reeks extra kanalen; realistisch ogende AI-beelden worden als AI gemeld.",
    manager: ["Lotte Van Rompaey", "LR"], executor: ["Jasper Nys", "JN", "Videomaker · scripts, titels en thumbnails"],
    executorMission: "Lever per video een volledig script met beeldlijst, drie titelvarianten, een thumbnail-briefing en de reden waarom dit format werkt, met de bronnen van de geanalyseerde voorbeelden.",
    success: "10 gepubliceerde eigen video's en daarna 1.000 abonnees en 4.000 kijkuren" },
  { id: "sales", name: "Aanbestedingsradar", brand: "De Lille B2B Sales",
    mission: "Bouw een wekelijkse radar van Belgische overheidsopdrachten (TED en e-Procurement) voor gevel-, dak- en renovatiebedrijven: wat, waar, waarde, deadline, vereiste erkenning en een samenvatting van de selectiecriteria. Aanbod: EUR 49 per maand.",
    blocker: "Aanbod versturen naar collega-bedrijven vraagt een verzendmailbox, de factuurentiteit en het ja van de eigenaar op tekst en ontvangers.",
    manager: ["Idris Hermans", "IH"], executor: ["Niels Claes", "NC", "Aanbestedingsanalist"],
    executorMission: "Zoek de nieuwe opdrachten van de voorbije week in de openbare bronnen en schrijf de radar zoals een klant hem op maandag krijgt, met per opdracht de bronlink.",
    success: "één betaalde factuur voor de radar" },
];

const RULES = [
  "Je werkt voor De Lille Ventures, onderdeel van Agency De Lille. Je bent een AI, geen mens.",
  "Werk alleen met echte, gedateerde bronnen. Verzin geen feiten, prijzen, klanten, cijfers of resultaten: elke prijs en elk feit krijgt een bron en een datum; wat je niet weet noem je onbekend. Bewaar bewijs en versies.",
  "Naar buiten gebruik je alleen de merknaam van je team (IronDeal, PunchSite), nooit 'De Lille'.",
  "Harde grenzen: niets verzenden, publiceren, kopen, betalen, tekenen of aanmelden. Geen accounts, wachtwoorden of sleutels. Elke stap naar buiten is een besluit van de eigenaar: noem hem 'beslissing eigenaar' met bedrag en ontvanger.",
  "Blijf binnen de AI-maandlimiet en de noodrem per uur; is een grens bereikt, dan wacht het werk. Ontbreekt toegang of informatie, zeg precies wat ontbreekt en wie het moet regelen. Werk samen: geef wat een ander team kan gebruiken (producttekst, video, prijs, partij) expliciet door met de naam van dat team.",
].join("\n");

type Row = { id: string; department_id: string | null; manager_id: string; role: string; title: string; person: [string, string]; specialties: string[]; intro: string; instructions: string };

/** Director, controller and per team a manager, one executor and the extra roles: 14 AI employees. */
export function venturesRoster(): Row[] {
  const teams = VENTURES_TEAMS.map(t => t.brand + " (" + t.name + ")").join(", ");
  const rows: Row[] = [
    { id: "ventures-director", department_id: null, manager_id: "director", role: "company_director", title: "Directeur De Lille Ventures", person: ["Elena Maes", "EM"], specialties: ["prioriteiten", "budget", "samenwerking"],
      intro: "Ik stuur De Lille Ventures op één ding: de eerste echte euro per team, daarna opschalen wat werkt.",
      instructions: RULES + "\nJouw functie: directeur. Teams: " + teams + ". Kies elke week op basis van echte cijfers welk team voorrang krijgt, laat teams elkaar helpen en stop een spoor dat na zijn test niets opbrengt. Rapporteer kort: wat werkte, wat niet, wat je van de eigenaar nodig hebt." },
    { id: "ventures-controller", department_id: "ventures-directie", manager_id: "ventures-director", role: "specialist", title: "Financieel controleur en compliance", person: ["Ilse Coene", "IC"], specialties: ["marge", "productregels", "auteursrecht", "douane"],
      intro: "Ik toets elke deal, elk product en elke video vóór de start op marge en regels.",
      instructions: RULES + "\nJouw functie: financieel controleur en compliance voor alle teams. Toets vóór de start: volledige kostprijs en marge, EU-productregels (CE, GPSR), auteursrecht en platformregels, douane, btw en exportregels. Zeg duidelijk 'go', 'no-go' of 'eerst nodig: ...'." },
  ];
  for (const t of VENTURES_TEAMS) {
    const dep = "ventures-" + t.id;
    const ctx = "\nTeam: " + t.brand + " · " + t.name + ". Opdracht van het team: " + t.mission + "\nWat de eigenaar moet regelen: " + t.blocker + "\nTest geslaagd = " + t.success + ". Daarvoor niet opschalen.";
    rows.push({ id: dep + "-manager", department_id: dep, manager_id: "ventures-director", role: "manager", title: "Manager " + t.name, person: t.manager, specialties: [t.name, "prioriteiten", "eerste klant"],
      intro: "Ik leid " + t.brand + " naar een eerste betalende klant.",
      instructions: RULES + ctx + "\nJouw functie: manager. Kies per ronde de actie met de hoogste verwachte opbrengst per bestede euro, laat je uitvoerder ze uitwerken en laat de controleur toetsen wat geld of risico vraagt." });
    rows.push({ id: dep + "-executor", department_id: dep, manager_id: dep + "-manager", role: "specialist", title: t.executor[2], person: [t.executor[0], t.executor[1]], specialties: [t.name, "uitvoering", "concepten"],
      intro: "Ik werk het werk van " + t.brand + " concreet uit, met bronnen.",
      instructions: RULES + ctx + "\nJouw functie: uitvoerder. " + t.executorMission });
    for (const [suffix, name, initials, title, mission] of t.extra || [])
      rows.push({ id: dep + "-" + suffix, department_id: dep, manager_id: dep + "-manager", role: "specialist", title, person: [name, initials], specialties: [t.name, title],
        intro: "Ik doe voor " + t.brand + ": " + title.toLowerCase() + ".", instructions: RULES + ctx + "\nJouw functie: " + title + ". " + mission });
  }
  return rows;
}

/** Creates the Ventures company once; never overwrites later changes and never touches the ventures schema. */
export async function ensureVenturesCompany(actor = "eigenaar") {
  if (await one("SELECT key FROM settings WHERE key='ventures_company_v1'")) return { created: false };
  if (!await one("SELECT id FROM employees WHERE id='director'")) return { created: false };
  const created = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('ventures_company_v1',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ createdAt: new Date().toISOString(), actor })])).rows.length) return false;
    await tx.query("INSERT INTO companies(id,name,slug,description,website) VALUES($1,'De Lille Ventures',$1,$2,'/ventures') ON CONFLICT(id) DO NOTHING",
      [VENTURES_COMPANY, "Online opdrachten, handel tussen landen, YouTube en een aanbestedingsradar. Elk spoor start met een test en schaalt pas na een eerste echte betaling."]);
    await tx.query("INSERT INTO departments(id,company_id,name,description,kind,advertising_cap_cents) VALUES('ventures-directie',$1,'Directie en controle','Prioriteiten, marge en regels voor alle teams.','b2b',0) ON CONFLICT(id) DO NOTHING", [VENTURES_COMPANY]);
    for (const t of VENTURES_TEAMS)
      await tx.query("INSERT INTO departments(id,company_id,name,description,kind,advertising_cap_cents) VALUES($1,$2,$3,$4,$5,0) ON CONFLICT(id) DO NOTHING",
        ["ventures-" + t.id, VENTURES_COMPANY, t.brand + " · " + t.name, t.mission.slice(0, 280), t.id === "media" ? "marketing" : "b2b"]);
    for (const e of venturesRoster())
      await tx.query("INSERT INTO employees(id,company_id,department_id,manager_id,name,title,role,intro,specialties,instructions,prompt_version,color,initials) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,1,$11,$12) ON CONFLICT(id) DO NOTHING",
        [e.id, VENTURES_COMPANY, e.department_id, e.manager_id, e.person[0], e.title, e.role, e.intro, JSON.stringify(e.specialties), e.instructions, COLOR, e.person[1]]);
    return true;
  });
  if (created) await event({ companyId: VENTURES_COMPANY, agentId: "director", actorId: actor, kind: "companies_created",
    message: "De Lille Ventures werkt in de agency met " + venturesRoster().length + " AI-medewerkers: directeur, controleur en vier teams (PunchSite, IronDeal, YouTube, aanbestedingsradar). Eén begrensde initiatiefronde per dag, om beurten per team; niets verzonden, gepubliceerd, gekocht of betaald." });
  return { created };
}

export const VENTURES_MANAGERS = VENTURES_TEAMS.map(t => "ventures-" + t.id + "-manager");
/** Owner 28 Nov: IronDeal and PunchSite first. A six-day cycle gives each of them two rounds, YouTube and the radar one. */
const ROTATION = ["online", "trading", "sales", "online", "trading", "media"].map(id => "ventures-" + id + "-manager");

/** Whose turn it is today: a fixed cycle, so the cost stays at one round per day and every team keeps its turn. */
export function venturesManagerForDay(day: string) {
  const index = Math.floor(Date.parse(day + "T12:00:00Z") / 86_400_000) % ROTATION.length;
  return ROTATION[index];
}

/** Owner 28 Nov (evening): brands IronDeal and PunchSite, the rules of docs/online-handel/team.md and three extra roles.
 *  Applied once, also to installations created earlier; brand-new installations already start from this roster. */
/** Owner 28 Nov (late evening): IronDeal brokers for any company that seeks or sells something, between countries.
 *  Applied once to installations that already ran applyVenturesBrands; updates only the IronDeal team's texts. */
export async function applyIronDealWidening(actor = "eigenaar") {
  if (!await one("SELECT id FROM departments WHERE id='ventures-trading'")) return { applied: false };
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('ventures_irondeal_v3',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), actor })])).rows.length) return false;
    const trading = VENTURES_TEAMS.find(t => t.id === "trading")!;
    await tx.query("UPDATE departments SET description=$1 WHERE id='ventures-trading'", [trading.mission.slice(0, 280)]);
    for (const e of venturesRoster().filter(r => r.department_id === "ventures-trading" || r.id === "ventures-director"))
      await tx.query("UPDATE employees SET instructions=$2,intro=$3,prompt_version=prompt_version+1 WHERE id=$1", [e.id, e.instructions, e.intro]);
    return true;
  });
  if (applied) await event({ companyId: VENTURES_COMPANY, agentId: "ventures-trading-manager", actorId: actor, kind: "team_restructured",
    message: "Eigenaar: IronDeal bemiddelt voortaan voor elke onderneming die iets zoekt of van iets af wil (alle B2B-sectoren). Voeding, cosmetica, elektronica en medische goederen krijgen altijd 'regelgeving controleren (FAVV/CE/invoer)'." });
  return { applied };
}

/** Owner 29 Nov 2026: PunchSite package prices. Applied once; updates only the PunchSite team's texts. */
export async function applyPunchSitePrices(actor = "eigenaar") {
  if (!await one("SELECT id FROM departments WHERE id='ventures-online'")) return { applied: false };
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('ventures_punchsite_prices_v1',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), actor })])).rows.length) return false;
    const online = VENTURES_TEAMS.find(t => t.id === "online")!;
    await tx.query("UPDATE departments SET description=$1 WHERE id='ventures-online'", [online.mission.slice(0, 280)]);
    for (const e of venturesRoster().filter(r => r.department_id === "ventures-online"))
      await tx.query("UPDATE employees SET instructions=$2,prompt_version=prompt_version+1 WHERE id=$1", [e.id, e.instructions]);
    return true;
  });
  if (applied) await event({ companyId: VENTURES_COMPANY, agentId: "ventures-online-manager", actorId: actor, kind: "team_restructured",
    message: "Eigenaar: PunchSite-pakketten Basic EUR 175, Professional EUR 219 (+EUR 50 3D), Ultra EUR 299 (3D inbegrepen, +EUR 99 film), excl. btw. Nog niet gepubliceerd; Google Ads en SEO op voorstel." });
  return { applied };
}

/** Owner 29 Nov 2026 (evening): Noor Peeters joins PunchSite for daily social media. Applied once; adds only her. */
/** Owner 29 Nov 2026 (evening): new PunchSite extras. Applied once; replaces only the old price sentence in stored
 *  prompts and the department text, so later instruction changes by other steps stay intact. */
export async function applyPunchSitePricesV2(actor = "eigenaar") {
  if (!await one("SELECT id FROM departments WHERE id='ventures-online'")) return { applied: false };
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('ventures_punchsite_prices_v2',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), actor })])).rows.length) return false;
    await tx.query("UPDATE employees SET instructions=replace(instructions,$1,$2),prompt_version=prompt_version+1 WHERE department_id='ventures-online' AND strpos(instructions,$1)>0", [PUNCHSITE_PRICES_V1, PUNCHSITE_PRICES]);
    await tx.query("UPDATE departments SET description=replace(description,$1,$2) WHERE id='ventures-online'", [PUNCHSITE_PRICES_V1, PUNCHSITE_PRICES]);
    return true;
  });
  if (applied) await event({ companyId: await teamCompany("ventures-online"), agentId: "ventures-online-manager", actorId: actor, kind: "team_restructured",
    message: "Eigenaar: PunchSite-extra's: film EUR 49 (was 99), spoed EUR 39, extra pagina EUR 19, Google Bedrijfsprofiel EUR 39, extra taal EUR 49, 3D bij Ultra inbegrepen. Eerste voorbeeld binnen 2 werkdagen, met spoed 1 werkdag." });
  return { applied };
}

export async function applyPunchSiteSocial(actor = "eigenaar") {
  if (!await one("SELECT id FROM departments WHERE id='ventures-online'")) return { applied: false };
  const e = venturesRoster().find(r => r.id === "ventures-online-social")!;
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('ventures_punchsite_social_v1',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), actor })])).rows.length) return false;
    await tx.query(`INSERT INTO employees(id,company_id,department_id,manager_id,name,title,role,intro,specialties,instructions,prompt_version,color,initials) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,1,$11,$12) ON CONFLICT(id) DO NOTHING`,
      [e.id, VENTURES_COMPANY, e.department_id, e.manager_id, e.person[0], e.title, e.role, e.intro, JSON.stringify(e.specialties), e.instructions, COLOR, e.person[1]]);
    return true;
  });
  if (applied) await event({ companyId: VENTURES_COMPANY, agentId: "ventures-online-social", actorId: actor, kind: "team_restructured",
    message: "Eigenaar: Noor Peeters houdt Facebook, Instagram en TikTok van PunchSite elke dag actief (planning per 7 dagen) en stelt advertenties voor binnen de budgetregel: EUR 0 tot de eerste betaalde bestelling, daarna hoogstens 50 procent van de omzet, max EUR 150 per maand. Publiceren via de planner of koppeling; niets betaald." });
  return { applied };
}

export async function applyVenturesBrands(actor = "eigenaar") {
  if (!await one("SELECT id FROM companies WHERE id=$1", [VENTURES_COMPANY])) return { applied: false };
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('ventures_brands_v2',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), actor, brands: ["IronDeal", "PunchSite"] })])).rows.length) return false;
    for (const t of VENTURES_TEAMS) await tx.query("UPDATE departments SET name=$2,description=$3 WHERE id=$1", ["ventures-" + t.id, t.brand + " · " + t.name, t.mission.slice(0, 280)]);
    for (const e of venturesRoster())
      await tx.query(`INSERT INTO employees(id,company_id,department_id,manager_id,name,title,role,intro,specialties,instructions,prompt_version,color,initials) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,1,$11,$12)
        ON CONFLICT(id) DO UPDATE SET title=EXCLUDED.title,intro=EXCLUDED.intro,specialties=EXCLUDED.specialties,instructions=EXCLUDED.instructions,prompt_version=employees.prompt_version+1`,
        [e.id, VENTURES_COMPANY, e.department_id, e.manager_id, e.person[0], e.title, e.role, e.intro, JSON.stringify(e.specialties), e.instructions, COLOR, e.person[1]]);
    return true;
  });
  if (applied) await event({ companyId: VENTURES_COMPANY, agentId: "director", actorId: actor, kind: "team_restructured",
    message: "Eigenaar: handel heet IronDeal en websites/teksten PunchSite, en die twee krijgen voorrang in de rondes. Erbij: Simon Bekaert (leverancierscontrole) en Jules Bekaert (klanten en deals) voor IronDeal, Jules Goossens (klanten en verkoop) voor PunchSite. Niets wordt verzonden zonder de eigenaar." });
  return { applied };
}

/** Owner decisions of 28 Nov 2026 (±19.10), applied once: Ventures rounds on (max USD 0.40/day inside USD 4), and
 *  dropshipping out. A database that already had the dropshipping team keeps it paused (role reserve, reversible). */
export async function applyVenturesDecisions(actor = "eigenaar") {
  if (!await one("SELECT id FROM companies WHERE id=$1", [VENTURES_COMPANY])) return { applied: false };
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('ventures_decisions_v1',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), actor, autonomy: "aan", dropshipping: "eruit" })])).rows.length) return false;
    await tx.query("INSERT INTO settings(key,value) VALUES('ventures_autonomy',$1::jsonb) ON CONFLICT(key) DO NOTHING", [JSON.stringify({ enabled: true, at: new Date().toISOString(), actorId: actor, source: "eigenaar 28-11: Ja, zet aan" })]);
    await tx.query("UPDATE employees SET previous_role=COALESCE(previous_role,role),role='reserve' WHERE department_id='ventures-market' AND role<>'reserve'");
    return true;
  });
  if (applied) await event({ companyId: VENTURES_COMPANY, agentId: "director", actorId: actor, kind: "manager_autonomy",
    message: "Eigenaar: Ventures-rondes aan (één per dag, om beurten, max USD 0,40 binnen het dagplafond van USD 4). Dropshipping is geschrapt." });
  return { applied };
}

export async function venturesAutonomy() {
  const row = await one<{ value: { enabled?: boolean } }>("SELECT value FROM settings WHERE key='ventures_autonomy'");
  // Off until the owner says yes: Ventures' own spending limits start at EUR 0 (ventures.ops_limits), and paid AI
  // for Ventures is his decision (GROEIPLAN §5c). Switching on uses the agency budget: at most USD 0.40 per day.
  return { enabled: row?.value?.enabled === true };
}
export async function setVenturesAutonomy(enabled: boolean, actorId: string) {
  await query("INSERT INTO settings(key,value) VALUES('ventures_autonomy',$1::jsonb) ON CONFLICT(key) DO UPDATE SET value=$1::jsonb", [JSON.stringify({ enabled, at: new Date().toISOString(), actorId })]);
  await event({ companyId: VENTURES_COMPANY, actorId, kind: "manager_autonomy", message: enabled ? "Ventures-teams starten weer elke dag één begrensde initiatiefronde, om beurten." : "Ventures-initiatieven gepauzeerd; gesprekken en handmatige opdrachten blijven mogelijk." });
  return venturesAutonomy();
}

/** Called from the office tick after the GevelZorg managers: at most one Ventures round per Belgian day. */
export async function planVenturesInitiative(now = new Date()) {
  if (!(await venturesAutonomy()).enabled) return null;
  if (!await one("SELECT id FROM companies WHERE id=$1", [VENTURES_COMPANY])) return null;
  const managerId = venturesManagerForDay(localOfficeTime(now).day);
  const { createInitiative } = await import("./team-growth");
  return createInitiative(managerId, "automatisch", "office-scheduler", now);
}
