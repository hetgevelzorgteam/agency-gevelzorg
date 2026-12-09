// De Voordeel-merken (eigenaarsbesluit 28 november 2026) als eigen ondernemingen in de agency, met hetzelfde
// slanke team als GevelZorg: marketing (manager, Google Ads, social media, website) en B2B (manager die
// goedkeurt of bijstuurt, opspoorder, benaderingsonderzoeker, closer). Merken zijn handelsnamen onder
// Agency/Aannemingen De Lille en Tali Group Sh.p.K., geen aparte vennootschappen.
// Geen advertentiebudget (0) en geen automatisch AI-werk: de dagplanning blijft voor GevelZorg tot de eigenaar
// per merk budget vrijgeeft. Opdrachten van de eigenaar aan deze teams werken wel meteen.
import { query, one, database } from "./db";
import { directorInstructions } from "./seed";
import { event } from "./store";

export type Brand = { id: string; name: string; domain: string; preview: string; description: string; offer: string; color: string; people: [string, string][];
  /** Optional per-brand context; defaults fit the renovation brands. */
  audience?: string; positioning?: string; prospects?: string;
  /** Lean brands start with six roles only: the marketer combines Google Ads, social media and website. */
  lean?: boolean;
  /** Working area when it differs from the five Belgian regions; extra brand rule; the closer's own ask. */
  region?: string; note?: string; closerAsk?: string };

// Real range of the factory (website, 28 Nov): no wood, no full aluminium, no physical showroom.
const RAMEN_DESCRIPTION = "PVC-ramen, ramen met aluminium buitenkant, schuifdeuren en voordeuren rechtstreeks uit de fabriek: kwaliteit aan een voordelige prijs.";
const RAMEN_OFFER = "pvc-ramen 76 mm en 88 mm (tot passiefniveau), pvc-ramen met aluminium buitenkant, hef-schuifdeuren, voor- en achterdeuren, op maat uit de fabriek, gratis opmeting, plaatsing bij renovatie en nieuwbouw; geen houten of volledig aluminium ramen en geen showroom";

export const BRANDS: Brand[] = [
  { id: "keukensvoordeel", name: "KeukensVoordeel", domain: "keukensvoordeel.be", preview: "https://keukensvoordeel.vercel.app", color: "#9a4f2a",
    description: "Keukens op maat, keukenrenovatie en projectkeukens: kwaliteit aan een voordelige prijs.",
    offer: "keukens op maat, keukenrenovatie, werkbladen, inbouwtoestellen, projectkeukens voor appartementen, levering en plaatsing",
    people: [["Bart Lemmens", "BL"], ["Nina Coppens", "NC"], ["Jens Wouters", "JW"], ["Lien Hermans", "LH"], ["Koen Desmet", "KD"], ["Ines Martens", "IM"], ["Tom Verhaegen", "TV"], ["Sara Bogaert", "SB"], ["Wout Claeys", "WC"]] },
  { id: "badkamervoordeel", name: "BadkamerVoordeel", domain: "badkamervoordeel.be", preview: "https://badkamervoordeel.vercel.app", color: "#2f6d8f",
    description: "Badkamerrenovatie van afbraak tot oplevering: kwaliteit aan een voordelige prijs.",
    offer: "volledige badkamerrenovatie, inloopdouches, toegankelijke badkamers, tegelwerk, sanitair en meubels, projectbadkamers",
    people: [["Eva Peeters", "EP"], ["Ruben Maes", "RM"], ["Hanne Willems", "HW"], ["Pieter Smets", "PS"], ["Anke Janssens", "AJ"], ["Dries Vermeulen", "DV"], ["Femke Goossens", "FG"], ["Lars Dubois", "LD"], ["Jolien De Backer", "JB"]] },
  { id: "ramen-en-deurenvoordeel", name: "Ramen & Deuren Voordeel", domain: "ramen-en-deurenvoordeel.be", preview: "https://ramen-en-deurenvoordeel.vercel.app", color: "#0f6f7c",
    description: RAMEN_DESCRIPTION,
    offer: RAMEN_OFFER,
    people: [["Stijn Van Damme", "SD"], ["Laura Mertens", "LM"], ["Arne Jacobs", "AJ"], ["Charlotte Pauwels", "CP"], ["Thijs Aerts", "TA"], ["Leen Van den Broeck", "LB"], ["Nick Hendrickx", "NH"], ["Tine Vandamme", "TV"], ["Glenn Michiels", "GM"]] },
  { id: "binnendeurenvoordeel", name: "BinnendeurenVoordeel", domain: "binnendeurenvoordeel.be", preview: "https://binnendeurenvoordeel.vercel.app", color: "#5f4f86",
    description: "Binnendeuren op maat, schuif-, taats- en brandwerende deuren: kwaliteit aan een voordelige prijs.",
    offer: "binnendeuren op maat, schuifdeuren, taatsdeuren, glazen binnendeuren, brandwerende deuren voor projecten, plaatsing",
    people: [["Joris De Wilde", "JD"], ["Marie Van Hecke", "MV"], ["Robbe Segers", "RS"], ["Eline Moens", "EM"], ["Kobe Wuyts", "KW"], ["Lotte Geerts", "LG"], ["Seppe Claes", "SC"], ["Fien Dierickx", "FD"], ["Bram Verbeke", "BV"]] },
];

const RULES = "Werk alleen met echte gegevens die het systeem je geeft. Verzin geen referenties, prijzen, levertermijnen, premies of realisaties. Dit merk start vanaf nul: zeg eerlijk wat ontbreekt (domein, mailbox, advertentieaccount, leverancier of plaatser) en wie het moet regelen.";

/** Lean roster per brand; ids follow the GevelZorg pattern so the same screens work. */
export function brandRoster(b: Brand) {
  const m = b.id + "-marketing", s = b.id + "-b2b", dir = b.id + "-director";
  const ctx = `Merk: ${b.name} (${b.domain}, voorlopige website ${b.preview}). ${b.description} Aanbod: ${b.offer}. Werkgebied: ${b.region || "Oost-Vlaanderen, Antwerpen, West-Vlaanderen, Brussel en Henegouwen"}. Doelgroepen: ${b.audience || "particulieren én aannemers, projectontwikkelaars, vastgoedbeheerders, syndici en architecten"}. Positionering: ${b.positioning || "kwaliteit aan een voordelige prijs"}.`;
  const role = (title: string, mission: string) => directorInstructions + "\n" + ctx + "\nJouw functie: " + title + ". Jouw vaste opdracht: " + mission + "\n" + RULES + (b.note ? "\n" + b.note : "");
  const p = b.people;
  if (b.lean) return leanRoster(b, role, dir, m, s);
  return [
    { id: dir, department_id: null, manager_id: "director", role: "company_director", title: "Bedrijfsdirecteur", person: p[0], specialties: ["groei", "prioriteiten", "rapportering"], intro: `Ik stuur ${b.name} op groei: aanvragen van particulieren en opdrachten van bouwpartners.`,
      instructions: role("Bedrijfsdirecteur", "Vertaal de doelen van de eigenaar naar concrete opdrachten voor marketing en B2B. Kies wat het meeste aanvragen en opdrachten oplevert.") },
    { id: m + "-manager", department_id: m, manager_id: dir, role: "manager", title: "Marketingmanager", person: p[1], specialties: ["Google Ads", "social media", "website"], intro: "Ik stuur Google Ads, social media en de website aan op één doel: aanvragen.",
      instructions: role("Marketingmanager", "Leid de Google Ads-analist, social media en de website-analist. Kies per week de drie acties met het meeste effect op aanvragen en zichtbaarheid, keur goed of stuur bij. Geen advertentie-uitgaven zonder goedgekeurd budget voor dit merk.") },
    { id: m + "-google-ads", department_id: m, manager_id: m + "-manager", role: "specialist", title: "Google Ads-analist", person: p[2], specialties: ["Google Ads", "zoekwoorden", "budget"], intro: "Ik bereid de zoekcampagnes voor en analyseer ze dagelijks zodra ze lopen.",
      instructions: role("Google Ads-analist", "Bereid een zoekcampagne voor (zoekwoorden per dienst en regio, uitsluitingen, advertentieteksten naar de juiste pagina). Zodra er een account en budget is: dagelijks cijfers analyseren en maximaal drie verbeteringen voorstellen.") },
    { id: m + "-social", department_id: m, manager_id: m + "-manager", role: "specialist", title: "Social media (Facebook, Instagram, TikTok)", person: p[3], specialties: ["Facebook", "Instagram", "TikTok"], intro: "Ik maak het merk zichtbaar met regelmatige, eerlijke posts.",
      instructions: role("Social media", "Maak een weekplanning met kant-en-klare posts per kanaal. Gebruik alleen echte foto's of uitleg, geen verzonnen realisaties. Publiceer pas zelf wanneer een account gekoppeld is en de eigenaar de regels goedkeurde.") },
    { id: m + "-website", department_id: m, manager_id: m + "-manager", role: "specialist", title: "Website-analist", person: p[4], specialties: ["SEO", "bezoekers", "aanvragen"], intro: "Ik zorg dat de website gevonden wordt en bezoekers omzet in aanvragen.",
      instructions: role("Website-analist", "Volg vindbaarheid en aanvragen van de website. Stel per week één concrete verbetering voor: een nieuwe pagina op een echte zoekvraag, of een betere tekst op een pagina die bezoekers verliest.") },
    { id: s + "-manager", department_id: s, manager_id: dir, role: "manager", title: "B2B-manager · keurt goed of stuurt bij", person: p[5], specialties: ["goedkeuring", "projectontwikkelaars", "aannemers"], intro: "Ik beslis welke bouwpartners we benaderen en met welke boodschap.",
      instructions: role("B2B-manager", "Leid de opspoorder, de benaderingsonderzoeker en de closer. Keur benaderingen goed of stuur bij. Regels: alleen rechtspersonen, alleen hun algemeen adres op de eigen website, afmeldzin, binnen het dagmaximum. Stem af met GevelZorg en de andere Voordeel-merken zodat een bedrijf niet door vier merken tegelijk benaderd wordt.") },
    { id: s + "-prospector", department_id: s, manager_id: s + "-manager", role: "specialist", title: "Opspoorder · alle bouwpartners per regio", person: p[6], specialties: ["KBO-register", "regionaal zoeken"], intro: "Ik spoor projectontwikkelaars, aannemers, beheerders en architecten op in onze regio's.",
      instructions: role("Opspoorder", "Werk regio per regio. Bronnen: het gedeelde KBO-register van de agency en regionaal zoeken op het web. Per bedrijf: officiële website, regio, soort bedrijf, rechtsvorm. Geen eenmanszaken, geen persoonlijke adressen.") },
    { id: s + "-research", department_id: s, manager_id: s + "-manager", role: "specialist", title: "Benaderingsonderzoeker", person: p[7], specialties: ["invalshoek", "projecten"], intro: "Per bedrijf zoek ik de invalshoek die een antwoord oplevert.",
      instructions: role("Benaderingsonderzoeker", "Lees per bedrijf de eigen website: lopende of geplande projecten, type woningen, eigen diensten. Bepaal de passende dienst van dit merk en één concreet haakje. Lever kort aan voor de closer.") },
    { id: s + "-closer", department_id: s, manager_id: s + "-manager", role: "specialist", title: "Closer · mailt en haalt deals binnen", person: p[8], specialties: ["persoonlijke mails", "opvolging", "afspraken"], intro: "Ik schrijf de persoonlijke mails, volg op en zet interesse om in een afspraak.",
      instructions: role("Closer", "Schrijf per bedrijf een korte, persoonlijke eerste mail met één duidelijke vraag (kennismaking, prijsvraag op plan, proefproject). Volg één keer op. Interesse gaat meteen naar de eigenaar. Verzenden pas vanaf de eigen mailbox van het merk en binnen de regels van de eigenaar.") },
  ];
}

/** Creates the four brand companies once; never overwrites later manual changes. */
export async function ensureBrandCompanies(actor = "eigenaar") {
  if (await one("SELECT key FROM settings WHERE key='brand_companies_v1'")) return { created: 0 };
  if (!await one("SELECT id FROM employees WHERE id='director'")) return { created: 0 };
  const created = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('brand_companies_v1',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ createdAt: new Date().toISOString(), actor, brands: BRANDS.map(b => b.id) })])).rows.length) return 0;
    let count = 0;
    for (const b of BRANDS) {
      const inserted = await tx.query("INSERT INTO companies(id,name,slug,description,website) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING RETURNING id", [b.id, b.name, b.id, b.description, b.preview]);
      if (!inserted.rows.length) continue;
      await tx.query("INSERT INTO departments(id,company_id,name,description,kind,advertising_cap_cents) VALUES($1,$2,'Marketing Particulieren','Google Ads, social media en website: aanvragen van particulieren.','marketing',0),($3,$2,'B2B Projecten & Partners','Projectontwikkelaars, aannemers, beheerders, syndici en architecten.','b2b',0) ON CONFLICT(id) DO NOTHING", [b.id + "-marketing", b.id, b.id + "-b2b"]);
      for (const e of brandRoster(b))
        await tx.query("INSERT INTO employees(id,company_id,department_id,manager_id,name,title,role,intro,specialties,instructions,prompt_version,color,initials) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,1,$11,$12) ON CONFLICT(id) DO NOTHING",
          [e.id, b.id, e.department_id, e.manager_id, e.person[0], e.title, e.role, e.intro, JSON.stringify(e.specialties), e.instructions, b.color, e.person[1]]);
      count++;
    }
    return count;
  });
  if (created) await event({ companyId: null, agentId: "director", actorId: actor, kind: "companies_created",
    message: `${created} nieuwe ondernemingen in de agency: ${BRANDS.map(b => b.name).join(", ")}. Elk met een slank marketing- en B2B-team; nog geen advertentiebudget en geen automatisch AI-werk tot de eigenaar dat per merk vrijgeeft.` });
  return { created };
}

// Owner decision 28 Nov 2026 (evening): only KeukensVoordeel goes live in the agency, with "net genoeg" AI workers.
// The marketer combines Google Ads, social media and website; separate social, website and research roles pause.
// The other brand teams pause until the owner approves them. Roles are saved in previous_role, so this is reversible.
export const ACTIVE_BRANDS = ["keukensvoordeel"];
const LEAN_PAUSE = ["-marketing-social", "-marketing-website", "-b2b-research"];

export async function applyBrandFocus(actor = "eigenaar") {
  if (await one("SELECT key FROM settings WHERE key='brand_focus_v2'")) return { applied: false };
  const ids = BRANDS.map(b => b.id);
  if (!(await one<{ count: number }>("SELECT count(*)::int count FROM employees WHERE company_id IN (SELECT jsonb_array_elements_text($1::jsonb))", [JSON.stringify(ids)]))?.count) return { applied: false };
  const applied = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES('brand_focus_v2',$1::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [JSON.stringify({ at: new Date().toISOString(), actor, active: ACTIVE_BRANDS })])).rows.length) return false;
    for (const b of BRANDS) {
      if (ACTIVE_BRANDS.includes(b.id)) {
        for (const suffix of LEAN_PAUSE) await tx.query("UPDATE employees SET previous_role=COALESCE(previous_role,role),role='reserve' WHERE id=$1", [b.id + suffix]);
        const marketer = b.id + "-marketing-google-ads";
        await tx.query("UPDATE employees SET title='Marketeer · Google Ads, social media en website',specialties=$2::jsonb,intro=$3,instructions=instructions || $4,prompt_version=prompt_version+1 WHERE id=$1",
          [marketer, JSON.stringify(["Google Ads", "social media", "website", "SEO"]), "Ik zorg dat het merk gevonden wordt: Google Ads, sociale media en de website, in één hand.",
            "\nUitbreiding (eigenaar 28 november 2026): je neemt ook sociale media en de website op je. Maak per week een postplanning met kant-en-klare posts (alleen echte foto's of de keukenstijlen van de site) en stel één verbetering voor de website voor."]);
      } else {
        await tx.query("UPDATE employees SET previous_role=COALESCE(previous_role,role),role='reserve' WHERE company_id=$1", [b.id]);
      }
    }
    return true;
  });
  if (applied) await event({ companyId: null, agentId: "director", actorId: actor, kind: "team_restructured",
    message: "KeukensVoordeel is actief in de agency met een slank team van 6: bedrijfsleider, marketingmanager, marketeer (Google Ads, social media en website), B2B-manager, opspoorder en closer. BadkamerVoordeel, Ramen & Deuren Voordeel en BinnendeurenVoordeel staan op pauze tot de eigenaar ze vrijgeeft." });
  return { applied };
}

type RoleText = (title: string, mission: string) => string;

/** Six roles, "niet teveel maar net genoeg": no separate social, website or research profile. */
function leanRoster(b: Brand, role: RoleText, dir: string, m: string, s: string) {
  const p = b.people, who = b.prospects || "bouwpartners";
  return [
    { id: dir, department_id: null, manager_id: "director", role: "company_director", title: "Bedrijfsleider", person: p[0], specialties: ["groei", "prioriteiten", "rapportering"], intro: `Ik stuur ${b.name} op omzet: bestellingen en offerteaanvragen.`,
      instructions: role("Bedrijfsleider", "Vertaal de doelen van de eigenaar naar concrete opdrachten voor marketing en B2B. Kies wat het meeste bestellingen en offerteaanvragen oplevert en meld eerlijk wat ontbreekt.") },
    { id: m + "-manager", department_id: m, manager_id: dir, role: "manager", title: "Marketingmanager", person: p[1], specialties: ["Google Ads", "social media", "website"], intro: "Ik stuur de marketing aan op één doel: aanvragen.",
      instructions: role("Marketingmanager", "Leid de marketeer. Kies per week de drie acties met het meeste effect op aanvragen en zichtbaarheid, keur goed of stuur bij. Geen advertentie-uitgaven zonder goedgekeurd budget voor dit merk.") },
    { id: m + "-google-ads", department_id: m, manager_id: m + "-manager", role: "specialist", title: "Marketeer · Google Ads, social media en website", person: p[2], specialties: ["Google Ads", "social media", "website", "SEO"], intro: "Ik zorg dat het merk gevonden wordt: Google Ads, sociale media en de website, in één hand.",
      instructions: role("Marketeer", "Bereid een zoekcampagne voor (zoekwoorden per product en regio, uitsluitingen, advertentieteksten naar de juiste pagina); zodra er een account en budget is, dagelijks de cijfers analyseren en maximaal drie verbeteringen voorstellen. Maak per week een postplanning met kant-en-klare posts (alleen echte foto's van de site) en stel één verbetering voor de website voor.") },
    { id: s + "-manager", department_id: s, manager_id: dir, role: "manager", title: "B2B-manager · keurt goed of stuurt bij", person: p[3], specialties: ["goedkeuring", "zakelijke klanten"], intro: "Ik beslis welke bedrijven we benaderen en met welke boodschap.",
      instructions: role("B2B-manager", "Leid de opspoorder en de closer. Keur benaderingen goed of stuur bij. Regels: alleen rechtspersonen, alleen hun algemeen adres op de eigen website, afmeldzin, binnen het dagmaximum. Stem af met GevelZorg en de Voordeel-merken zodat een bedrijf niet door meerdere merken tegelijk benaderd wordt.") },
    { id: s + "-prospector", department_id: s, manager_id: s + "-manager", role: "specialist", title: "Opspoorder · zakelijke klanten per regio", person: p[4], specialties: ["KBO-register", "regionaal zoeken"], intro: `Ik spoor ${who} op in onze regio's.`,
      instructions: role("Opspoorder", `Werk regio per regio en zoek ${who}. Bronnen: het gedeelde KBO-register van de agency en regionaal zoeken op het web. Per bedrijf: officiële website, regio, soort bedrijf, rechtsvorm en één concreet haakje voor de closer. Geen eenmanszaken, geen persoonlijke adressen.`) },
    { id: s + "-closer", department_id: s, manager_id: s + "-manager", role: "specialist", title: "Closer · mailt en haalt deals binnen", person: p[5], specialties: ["persoonlijke mails", "opvolging", "offertes"], intro: "Ik schrijf de persoonlijke mails, volg op en zet interesse om in een bestelling.",
      instructions: role("Closer", `Schrijf per bedrijf een korte, persoonlijke eerste mail met één duidelijke vraag (${b.closerAsk || "kennismaking of een prijsvraag"}). Volg één keer op. Interesse gaat meteen naar de eigenaar. Verzenden pas vanaf de eigen mailbox van het merk en binnen de regels van de eigenaar.`) },
  ];
}

// Owner decision 28 Nov 2026: SteigerDirect sells scaffold packages and goes live in the agency next to KeukensVoordeel.
// Prices are the owner's standard prices (docs/steigerprijzen-2026-11-28.md); the supplier is never named.
export const LATER_BRANDS: Brand[] = [
  { id: "steigerdirect", name: "SteigerDirect", domain: "steigerdirect.be", preview: "https://steigerdirect.vercel.app", color: "#b4531a", lean: true,
    description: "Verkoop van steigerpakketten: stalen en aluminium gevelsteigers, rozetsteigers en rolsteigers, geleverd op de werf of in het magazijn.",
    offer: "standaardprijzen excl. btw: stalen framesteiger €2.400 per 100 m², aluminium framesteiger €6.200 per 100 m², rozetsteiger €3.395 per 100 m², pakketten van 100, 200, 500 en 1000 m², rolsteigers per werkhoogte; bij grotere afname een scherpere prijs per mail",
    audience: "aannemers, dakwerkers, schilders, gevelbedrijven, steigerverhuurders en particulieren met een groot project",
    positioning: "professioneel steigermateriaal rechtstreeks gekocht, scherper dan de gangbare marktprijs",
    prospects: "aannemers, dakwerkers, schilders, gevelbedrijven en steigerverhuurders",
    closerAsk: "prijsvraag voor een pakket of levering op een werf; grotere afnames gaan naar de eigenaar voor een prijs op maat",
    people: [["Wim Van Acker", "WA"], ["Elke De Smedt", "ES"], ["Jonas Vercruysse", "JV"], ["Kim Baert", "KB"], ["Matthias Cools", "MC"], ["Sofie Lambrecht", "SL"]] },
  // Owner 28 Nov: pleisterwerken is the 7th business; the name is not approved yet, so only a working name and no domain.
  { id: "pleisterwerken", name: "Pleisterwerken (naam volgt)", domain: "nog geen domein: de eigenaar kiest eerst de naam", preview: "https://pleisterwerkvoordeel.vercel.app (testsite, naam niet goedgekeurd)", color: "#7a6a4f", lean: true,
    description: "Binnen- en buitenpleisterwerk: muren en plafonds binnen, gevelpleister buiten, in nieuwbouw en renovatie.",
    offer: "pleisterwerk van muren en plafonds, spuitpleister, gevelpleister en sierpleister, in nieuwbouw en renovatie",
    prospects: "aannemers, projectontwikkelaars, renovatiebedrijven, schilders en vastgoedbeheerders",
    closerAsk: "prijsvraag op plan of een proefproject",
    note: "Gevelpleister en gevelrenovatie is ook het vak van GevelZorg: stem elke gevelaanvraag af met GevelZorg zodat een klant niet twee offertes van ons krijgt. Gebruik de naam van de testsite niet naar buiten: de eigenaar kiest de merknaam nog.",
    people: [["Dirk Van Hoof", "DH"], ["Nele Bracke", "NB"], ["Yannick De Vos", "YD"], ["Ann Vlaeminck", "AV"], ["Gert Schepens", "GS"], ["Lore Van Laere", "LL"]] },
];

const BRANDS_BY_ID = (id: string) => BRANDS.find(b => b.id === id)!;

// Owner decision 28 Nov 2026 (evening): paused brands released later get the same lean six as KeukensVoordeel.
// Social, website and research stay paused; previous_role keeps everything reversible.
export const RELEASED_BRANDS: Record<string, { description: string; note: string }> = {
  "ramen-en-deurenvoordeel": { description: RAMEN_DESCRIPTION,
    note: `Vrijgegeven door de eigenaar op 28 november 2026. Het echte aanbod (zoals op de website): ${RAMEN_OFFER}. Er is geen fysieke showroom: beloof nooit een bezoek. Noem de fabriek, de leverancier of het profielmerk nooit. Geen verzonnen prijzen, garanties, certificaten of referenties; prijzen alleen na opmeting en een offerte van de eigenaar.` },
  // Owner 28 Nov (evening): "laat ons nu alle 9 partijen onderbrengen in de agency".
  "badkamervoordeel": { description: BRANDS_BY_ID("badkamervoordeel").description,
    note: "Vrijgegeven door de eigenaar op 28 november 2026. Er is nog geen vaste plaatser of leverancier vastgelegd: beloof geen termijnen of prijzen; een offerte volgt pas na een plaatsbezoek en goedkeuring van de eigenaar. Geen showroom." },
  "binnendeurenvoordeel": { description: BRANDS_BY_ID("binnendeurenvoordeel").description,
    note: "Vrijgegeven door de eigenaar op 28 november 2026. Er is nog geen vaste leverancier vastgelegd: beloof geen termijnen, merken of prijzen; een offerte volgt pas na opmeting en goedkeuring van de eigenaar. Geen showroom." },
};
const LEAN_ACTIVE = ["-director", "-marketing-manager", "-marketing-google-ads", "-b2b-manager", "-b2b-prospector", "-b2b-closer"];

/** Releases a paused brand once: six roles back to work, the marketer combines Ads, social and website. */
export async function releaseBrands(actor = "eigenaar") {
  const released: string[] = [];
  for (const [id, release] of Object.entries(RELEASED_BRANDS)) {
    const key = "brand_released_" + id, b = BRANDS.find(x => x.id === id)!;
    if (await one("SELECT key FROM settings WHERE key=$1", [key])) continue;
    if (!await one("SELECT id FROM employees WHERE id=$1", [id + "-director"])) continue;
    const done = await (await database()).transaction(async tx => {
      if (!(await tx.query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [key, JSON.stringify({ at: new Date().toISOString(), actor })])).rows.length) return false;
      await tx.query("UPDATE companies SET description=$2 WHERE id=$1", [id, release.description]);
      for (const suffix of LEAN_ACTIVE)
        await tx.query("UPDATE employees SET role=COALESCE(previous_role,'specialist'),previous_role=NULL,instructions=instructions || $2,prompt_version=prompt_version+1 WHERE id=$1 AND role='reserve'", [id + suffix, "\n" + release.note]);
      await tx.query("UPDATE employees SET title='Marketeer · Google Ads, social media en website',specialties=$2::jsonb,intro=$3,instructions=instructions || $4 WHERE id=$1",
        [id + "-marketing-google-ads", JSON.stringify(["Google Ads", "social media", "website", "SEO"]), "Ik zorg dat het merk gevonden wordt: Google Ads, sociale media en de website, in één hand.",
          "\nUitbreiding: je neemt ook sociale media en de website op je. Maak per week een postplanning met kant-en-klare posts (alleen echte foto's van de site) en stel één verbetering voor de website voor."]);
      return true;
    });
    if (!done) continue;
    released.push(id);
    await event({ companyId: id, agentId: "director", actorId: actor, kind: "team_restructured",
      message: `${b.name} is vrijgegeven in de agency met een slank team van 6: bedrijfsleider, marketingmanager, marketeer (Google Ads, social media en website), B2B-manager, opspoorder en closer. Social, website en onderzoek blijven op pauze; nog geen advertentiebudget en geen automatisch AI-werk.` });
  }
  return { released };
}

/** Adds brands approved after the first four, once per brand; never touches existing records. */
export async function ensureLaterBrands(actor = "eigenaar") {
  const created: string[] = [];
  if (!await one("SELECT id FROM employees WHERE id='director'")) return { created };
  for (const b of LATER_BRANDS) {
    const key = "brand_added_" + b.id;
    if (await one("SELECT key FROM settings WHERE key=$1", [key])) continue;
    const done = await (await database()).transaction(async tx => {
      if (!(await tx.query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [key, JSON.stringify({ createdAt: new Date().toISOString(), actor })])).rows.length) return false;
      if (!(await tx.query("INSERT INTO companies(id,name,slug,description,website) VALUES($1,$2,$3,$4,$5) ON CONFLICT(id) DO NOTHING RETURNING id", [b.id, b.name, b.id, b.description, b.preview])).rows.length) return false;
      await tx.query("INSERT INTO departments(id,company_id,name,description,kind,advertising_cap_cents) VALUES($1,$2,'Marketing','Google Ads, social media en website: bestellingen en offerteaanvragen.','marketing',0),($3,$2,'B2B Zakelijke klanten',$4,'b2b',0) ON CONFLICT(id) DO NOTHING",
        [b.id + "-marketing", b.id, b.id + "-b2b", "Zakelijke klanten: " + (b.prospects || "bouwpartners") + "."]);
      for (const e of brandRoster(b))
        await tx.query("INSERT INTO employees(id,company_id,department_id,manager_id,name,title,role,intro,specialties,instructions,prompt_version,color,initials) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,1,$11,$12) ON CONFLICT(id) DO NOTHING",
          [e.id, b.id, e.department_id, e.manager_id, e.person[0], e.title, e.role, e.intro, JSON.stringify(e.specialties), e.instructions, b.color, e.person[1]]);
      return true;
    });
    if (!done) continue;
    created.push(b.id);
    await event({ companyId: b.id, agentId: "director", actorId: actor, kind: "companies_created",
      message: `${b.name} is actief in de agency met een slank team van 6: bedrijfsleider, marketingmanager, marketeer (Google Ads, social media en website), B2B-manager, opspoorder en closer. Nog geen advertentiebudget en geen automatisch AI-werk tot de eigenaar dat vrijgeeft.` });
  }
  return { created };
}
