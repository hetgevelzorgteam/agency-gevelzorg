// Masterprompt 30 nov 2026, punt 4: één herbruikbare zoekworkflow voor alle merken.
//
// Oorzaak (gemeten op de lokale kopie van 29 nov): alle 27 leads staan bij GevelZorg. research.ts weigert elk ander
// merk ("nog geen bron goedgekeurd"), kbo.ts schrijft vondsten alleen naar GevelZorg en de unieke sleutel op leads is
// (company_id, domein), dus hetzelfde bedrijf kan per merk opnieuw opduiken. De merkrondes (brand-rounds.ts) maken
// alleen managerteksten, geen wachtrij. Nul leads bij de merken komt dus door nul runs, niet door filters of resultaten.
//
// Deze module: per merk een zoekprofiel (doelgroep, NACE-codes, trefwoorden, regio, verzendadres, introconcept), één
// deterministische kwalificatie zonder AI-kosten, een eigen wachtrij per merk en een organisatietabel over merken heen:
// een bedrijf mag bij meerdere merken passen, maar slechts één merk benadert het. Er wordt niets verstuurd; een
// gekwalificeerd contact gaat naar stap 2 (contactverificatie, stroom A) met de status 'te_controleren'.
import { randomUUID } from "node:crypto";
import { query, database, type SqlClient } from "./db";
import { detectLegalForm, legalPersonForm } from "./legal-form";

export type SearchProfile = {
  brand: string; companyId: string; name: string;
  /** Doelgroep in woorden, zoals de eigenaar ze voorstelde. */
  audience: string[];
  /** NACE-BEL-prefixen (alleen cijfers) die bij de doelgroep horen. */
  nace: string[];
  /** Woorden in naam, categorie of omschrijving die bij de doelgroep horen. */
  keywords: RegExp;
  /** Wat het merk nooit benadert (concurrent, verkeerde markt). */
  exclude?: RegExp;
  /** Regio's (KBO-indeling) of landen; leeg = geen regiobeperking. */
  regions: string[]; countries: ("BE" | "NL")[];
  /** Algemeen adres waarvan het merk later verzendt; status komt uit agency_mailboxes. */
  sender: string;
  /** Wat het echte aanbod is, om het profiel aan te toetsen. */
  offer: string;
  /** Kort introductieconcept: geen streepjes, geen telefoonnummer, met afmeldzin. */
  intro: (company: string) => { subject: string; body: string };
  /** PunchSite zoekt zaken met een verouderde website; andere merken niet. */
  needsOutdatedSite?: boolean;
};

const FIVE_REGIONS = ["Oost-Vlaanderen", "Antwerpen", "West-Vlaanderen", "Brussel", "Henegouwen"];
const optOut = "Liever geen berichten meer van ons? Antwoord dan met 'afmelden' en we schrijven u niet meer.";
const close = "Interesse? Antwoord gewoon op deze mail.";
const letter = (company: string, lines: string[], signature: string) =>
  ["Beste " + company + ",", "", ...lines, "", close, "", "Met vriendelijke groet,", signature, "", optOut].join("\n");

/** Volgorde = voorrang bij een bedrijf dat bij meerdere merken past (B2B eerst, GevelZorg is het kernmerk). */
export const SEARCH_PROFILES: SearchProfile[] = [
  { brand: "gevelzorg", companyId: "gevelzorg", name: "GevelZorg", audience: ["syndici", "vastgoedbeheerders", "algemene aannemers", "totaalrenovatie", "renovatiepartners", "architecten", "projectontwikkelaars", "facility managers"],
    // Owner 8 Dec 2026: every type of prospect in our regions (target-segments.ts); 7111 = architecten, 4391/4334 = dak/schilder.
    nace: ["6832", "68321", "68322", "4331", "4333", "4339", "4334", "4391", "412", "41", "7111"], keywords: /\b(syndic\w*|vastgoedbeheer\w*|patrimonium\w*|renovatie\w*|totaalrenovatie|algemene aannemer\w*|vme|architect\w*|projectontwikkel\w*|facility)\b/i,
    regions: FIVE_REGIONS, countries: ["BE"], sender: "victor@gevelzorg-b2b.com",
    offer: "gevelreiniging, gevelrenovatie, gevelisolatie en onderhoud van gevels voor gebouwen in beheer",
    intro: c => ({ subject: "Gevelonderhoud voor de gebouwen van " + c, body: letter(c, ["Wij zijn GevelZorg. We reinigen, herstellen en isoleren gevels van appartementsgebouwen en bedrijfspanden.", "Beheert u gebouwen waar de gevel dit jaar aandacht vraagt? Dan maken we graag een vrijblijvende prijs op basis van foto's of een plaatsbezoek."], "Victor, GevelZorg") }) },
  { brand: "keukensvoordeel", companyId: "keukensvoordeel", name: "KeukensVoordeel", audience: ["keukenplaatsers", "projectontwikkelaars"],
    nace: ["41101", "41102", "4332", "412", "41"], keywords: /\b(keuken\w*|projectontwikkel\w*|appartementsbouw|nieuwbouwproject\w*)\b/i, exclude: /\b(keukenwinkel|keukenzaak|keukenstudio)\b/i,
    regions: FIVE_REGIONS, countries: ["BE"], sender: "info@keukensvoordeel.be",
    offer: "keukens op maat, projectkeukens voor appartementen, levering en plaatsing",
    intro: c => ({ subject: "Projectkeukens voor " + c, body: letter(c, ["Wij zijn KeukensVoordeel. We leveren en plaatsen keukens op maat, ook in reeksen voor appartementsprojecten.", "Heeft u een project waarvoor u een prijs op plan wil? Stuur gerust het plan mee en we rekenen het na."], "KeukensVoordeel") }) },
  { brand: "badkamervoordeel", companyId: "badkamervoordeel", name: "BadkamerVoordeel", audience: ["installateurs", "badkamerrenoveerders"],
    nace: ["4322", "4333", "4339"], keywords: /\b(badkamer\w*|sanitair\w*|installateur\w*|loodgiet\w*|tegel\w*)\b/i,
    regions: FIVE_REGIONS, countries: ["BE"], sender: "info@badkamervoordeel.be",
    offer: "volledige badkamerrenovatie, inloopdouches, toegankelijke badkamers, projectbadkamers",
    intro: c => ({ subject: "Badkamers in onderaanneming voor " + c, body: letter(c, ["Wij zijn BadkamerVoordeel. We renoveren badkamers van afbraak tot oplevering, ook als onderaannemer in grotere projecten.", "Zoekt u extra capaciteit voor badkamers? Dan bekijken we graag een eerste opdracht samen."], "BadkamerVoordeel") }) },
  { brand: "binnendeurenvoordeel", companyId: "binnendeurenvoordeel", name: "BinnendeurenVoordeel", audience: ["schrijnwerkers", "interieuraannemers", "projectbouwers"],
    nace: ["4332", "41101", "41102", "412", "41"], keywords: /\b(schrijnwerk\w*|interieur\w*|binnenafwerking|projectbouw\w*|deuren)\b/i,
    regions: FIVE_REGIONS, countries: ["BE"], sender: "info@binnendeurenvoordeel.be",
    offer: "binnendeuren op maat, schuif-, taats- en brandwerende deuren voor projecten, plaatsing",
    intro: c => ({ subject: "Binnendeuren voor de projecten van " + c, body: letter(c, ["Wij zijn BinnendeurenVoordeel. We leveren binnendeuren op maat, schuifdeuren, taatsdeuren en brandwerende deuren voor projecten.", "Heeft u een project met een deurenlijst? Stuur ze gerust en we maken een prijs."], "BinnendeurenVoordeel") }) },
  { brand: "ramen-en-deurenvoordeel", companyId: "ramen-en-deurenvoordeel", name: "Ramen & Deuren Voordeel", audience: ["schrijnwerkers", "renovatieaannemers", "ontwikkelaars met buitenschrijnwerk"],
    nace: ["4332", "4331", "4339", "41101", "41102", "412", "41"], keywords: /\b(schrijnwerk\w*|ramen|buitenschrijnwerk|renovatie\w*|projectontwikkel\w*)\b/i,
    regions: FIVE_REGIONS, countries: ["BE"], sender: "info@ramen-en-deurenvoordeel.be",
    offer: "pvc-ramen, ramen met aluminium buitenkant, schuifdeuren en voordeuren op maat uit de fabriek; geen houten of volledig aluminium ramen",
    intro: c => ({ subject: "PVC-ramen op maat voor " + c, body: letter(c, ["Wij zijn Ramen & Deuren Voordeel. We leveren pvc-ramen, ramen met aluminium buitenkant, schuifdeuren en voordeuren op maat, rechtstreeks uit de fabriek.", "Heeft u een renovatie of nieuwbouw met buitenschrijnwerk? Na een opmeting krijgt u een offerte."], "Ramen & Deuren Voordeel") }) },
  { brand: "steigerdirect", companyId: "steigerdirect", name: "SteigerDirect", audience: ["aannemers", "dakwerkers", "schilders", "gevelbedrijven", "steigerverhuurders"],
    nace: ["4391", "4334", "4399", "412", "41", "7732"], keywords: /\b(dakwerk\w*|schilder\w*|gevel\w*|steiger\w*|aannemer\w*)\b/i,
    regions: FIVE_REGIONS, countries: ["BE"], sender: "info@steigerdirect.be",
    offer: "steigerpakketten: stalen en aluminium framesteigers, rozetsteigers en rolsteigers",
    intro: c => ({ subject: "Eigen steigermateriaal voor " + c, body: letter(c, ["Wij zijn SteigerDirect. We verkopen stalen en aluminium gevelsteigers, rozetsteigers en rolsteigers in pakketten van 100 tot 1000 m².", "Huurt u nu steigers? Dan rekenen we graag voor u uit wanneer een eigen pakket goedkoper uitkomt."], "SteigerDirect") }) },
  { brand: "punchsite", companyId: "punchsite", name: "PunchSite", audience: ["zaken met een verouderde website (horeca, kappers, bouw)"],
    nace: ["56", "9602", "43", "41"], keywords: /\b(restaurant|caf[eé]|brasserie|kapper\w*|kapsalon|bouw\w*|aannemer\w*)\b/i,
    regions: [], countries: ["BE", "NL"], sender: "info@punchsite.be", needsOutdatedSite: true,
    offer: "nieuwe website (Basic, Professional, Ultra) met websitecopy als optie, eerst betalen, daarna voorbeeld en correcties",
    intro: c => ({ subject: "Een frisse website voor " + c, body: letter(c, ["Wij zijn PunchSite. Uw huidige website oogt verouderd en werkt niet goed op een telefoon.", "We maken graag gratis een voorbeeld van hoe uw nieuwe site eruit kan zien. U beslist pas daarna."], "PunchSite") }) },
  { brand: "irondeal", companyId: "irondeal", name: "IronDeal", audience: ["bedrijven met restvoorraad, machines of stock om te verkopen"],
    nace: ["46", "47", "2822", "2849"], keywords: /\b(stock|restpartij\w*|overschot|machines?|groothandel\w*|liquidatie)\b/i,
    regions: [], countries: ["BE", "NL"], sender: "info@irondeal.eu",
    offer: "inkoop en doorverkoop van partijen, machines en stock; geen aankoop of belofte zonder akkoord van de eigenaar",
    intro: c => ({ subject: "Stock or machines to sell, " + c + "?", body: letter(c, ["We are IronDeal. We buy and resell stock lots, machines and surplus goods.", "If you have goods you want to sell, send us a short list and we come back with an indicative offer."], "IronDeal") }) },
];
export const profileOf = (brand: string) => SEARCH_PROFILES.find(p => p.brand === brand);

/** One candidate from a source. orgKey is stable across sources: KBO-nummer first, else the website domain. */
export type Candidate = {
  orgKey: string; name: string; domain: string | null; legalForm: string; region: string | null; country: "BE" | "NL";
  nace: string[]; categories: string[]; description: string; source: "kbo" | "lead" | "test"; sourceRef: string; outdatedSite?: boolean;
};
export type Qualification = { decision: "qualified" | "rejected"; reasons: string[] };

/** Deterministic check of one candidate against one profile. Every outcome carries readable reasons. */
export function qualify(p: SearchProfile, c: Candidate): Qualification {
  const reject: string[] = [], why: string[] = [];
  const form = c.legalForm || detectLegalForm(c.name);
  if (!form) reject.push("rechtsvorm onbekend: geen rechtspersoon aangetoond");
  else if (!(legalPersonForm(form) || c.country === "NL" && ["BV", "NV"].includes(form))) reject.push("rechtsvorm " + form + " is geen rechtspersoon die zonder toestemming gemaild mag worden");
  if (!c.domain) reject.push("geen eigen website: er is geen algemeen adres te controleren");
  if (!p.countries.includes(c.country)) reject.push("land " + c.country + " valt buiten het werkgebied");
  else if (p.regions.length && (!c.region || !p.regions.includes(c.region))) reject.push("regio " + (c.region || "onbekend") + " valt buiten het werkgebied");
  const text = [c.name, c.description, ...c.categories].join(" ");
  if (p.exclude?.test(text)) reject.push("valt onder de uitsluiting van " + p.name + " (" + text.match(p.exclude)![0] + ")");
  const nace = c.nace.find(code => p.nace.some(prefix => code.replace(/\D/g, "").startsWith(prefix)));
  const word = text.match(p.keywords)?.[0];
  if (nace) why.push("NACE " + nace + " hoort bij de doelgroep");
  if (word) why.push("'" + word + "' in naam, categorie of omschrijving");
  if (!nace && !word) reject.push("geen activiteit van de doelgroep (" + p.audience.join(", ") + ") gevonden");
  if (p.needsOutdatedSite && c.outdatedSite !== true) reject.push("website niet als verouderd vastgesteld");
  return reject.length ? { decision: "rejected", reasons: reject } : { decision: "qualified", reasons: [...why, "rechtsvorm " + form, c.region ? "regio " + c.region : "land " + c.country] };
}

/**
 * Which brand may approach a company that fits several brands: an earlier contact of the agency wins (no second
 * approach of an existing relation), otherwise the profile order above. Pure, so the rule is tested on its own.
 */
export function contactBrand(fits: string[], earlier: string | null): string | null {
  if (earlier) return earlier;
  return SEARCH_PROFILES.map(p => p.brand).find(b => fits.includes(b)) || null;
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS prospect_organisations(
 org_key text PRIMARY KEY, name text NOT NULL, domain text, contact_brand text, reason text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE IF NOT EXISTS brand_prospect_queue(
 brand text NOT NULL, org_key text NOT NULL REFERENCES prospect_organisations(org_key), run_id text NOT NULL,
 source text NOT NULL, source_ref text NOT NULL, decision text NOT NULL CHECK(decision IN ('qualified','rejected')),
 reasons jsonb NOT NULL, verification text NOT NULL DEFAULT 'n.v.t.' CHECK(verification IN ('n.v.t.','te_controleren','andere_merk','bestaand_contact')),
 draft_subject text NOT NULL DEFAULT '', draft_body text NOT NULL DEFAULT '', test_data boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(), PRIMARY KEY(brand, org_key));
CREATE TABLE IF NOT EXISTS brand_prospect_runs(
 id text PRIMARY KEY, brand text NOT NULL, source text NOT NULL, candidates integer NOT NULL, found integer NOT NULL,
 qualified integer NOT NULL, rejected integer NOT NULL, to_verify integer NOT NULL, explanation text NOT NULL DEFAULT '',
 test_data boolean NOT NULL DEFAULT false, started_at timestamptz NOT NULL DEFAULT now());`;
export async function ensureProspecting() { await query("SELECT 1"); await (await database()).exec(SCHEMA); }

/** Earlier contact of the agency with this domain, from the CRM of any company (status beyond 'found'/'researched'). */
async function earlierContact(tx: SqlClient, domain: string | null) {
  if (!domain) return null;
  const row = (await tx.query<{ company_id: string }>("SELECT company_id FROM leads WHERE canonical_domain=$1 AND status NOT IN ('found','researched') ORDER BY created_at LIMIT 1", [domain])).rows[0];
  return row ? (SEARCH_PROFILES.find(p => p.companyId === row.company_id)?.brand || row.company_id) : null;
}

/**
 * One controlled round for one brand over the given candidates. Idempotent: a candidate already in this brand's queue
 * is counted as found but not added again. Nothing is sent; qualified contacts wait for contact verification (step 2).
 */
export async function runBrandRound(brand: string, candidates: Candidate[], options: { source: string; testData?: boolean } ) {
  const p = profileOf(brand);
  if (!p) throw new Error("Onbekend merk: " + brand);
  await ensureProspecting();
  const runId = "zoekronde-" + brand + "-" + randomUUID().slice(0, 8);
  let found = 0, qualified = 0, rejected = 0, toVerify = 0;
  const reasons = new Map<string, number>();
  for (const c of candidates) {
    const result = qualify(p, c);
    const db = await database();
    const added = await db.transaction(async tx => {
      await tx.query("INSERT INTO prospect_organisations(org_key,name,domain) VALUES($1,$2,$3) ON CONFLICT(org_key) DO NOTHING", [c.orgKey, c.name, c.domain]);
      const org = (await tx.query<{ contact_brand: string | null }>("SELECT contact_brand FROM prospect_organisations WHERE org_key=$1 FOR UPDATE", [c.orgKey])).rows[0];
      let verification = "n.v.t.", draft = { subject: "", body: "" };
      if (result.decision === "qualified") {
        const earlier = await earlierContact(tx, c.domain);
        const owner = org.contact_brand || contactBrand([brand], earlier);
        if (!org.contact_brand) await tx.query("UPDATE prospect_organisations SET contact_brand=$2,reason=$3,updated_at=now() WHERE org_key=$1", [c.orgKey, owner, owner === brand ? "eerste merk dat dit bedrijf kwalificeerde" : "bestaand contact via " + owner]);
        if (owner === brand) { verification = "te_controleren"; draft = p.intro(c.name); }
        else { verification = earlier === owner ? "bestaand_contact" : "andere_merk"; result.reasons.push("past ook bij " + brand + ", maar " + owner + " benadert dit bedrijf al: geen tweede benadering"); }
      }
      const row = await tx.query("INSERT INTO brand_prospect_queue(brand,org_key,run_id,source,source_ref,decision,reasons,verification,draft_subject,draft_body,test_data) VALUES($1,$2,$3,$4,$5,$6,$7::jsonb,$8,$9,$10,$11) ON CONFLICT(brand,org_key) DO NOTHING RETURNING verification",
        [brand, c.orgKey, runId, c.source, c.sourceRef, result.decision, JSON.stringify(result.reasons), verification, draft.subject, draft.body, Boolean(options.testData)]);
      return row.rows[0] as { verification: string } | undefined;
    });
    found++;
    if (result.decision === "qualified") qualified++; else { rejected++; for (const r of result.reasons) { const k = r.replace(/ \(.*\)$/, ""); reasons.set(k, (reasons.get(k) || 0) + 1); } }
    if (added?.verification === "te_controleren") toVerify++;
  }
  const top = [...reasons.entries()].sort((a, b) => b[1] - a[1])[0];
  const explanation = !candidates.length ? "Nul kandidaten: de bron (" + options.source + ") leverde niets voor dit merk."
    : !qualified ? "Nul gekwalificeerd: meest voorkomende reden is '" + top?.[0] + "' (" + top?.[1] + " van " + found + ")." : "";
  await query("INSERT INTO brand_prospect_runs(id,brand,source,candidates,found,qualified,rejected,to_verify,explanation,test_data) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)",
    [runId, brand, options.source, candidates.length, found, qualified, rejected, toVerify, explanation, Boolean(options.testData)]);
  return { runId, brand, found, qualified, rejected, toVerify, explanation };
}

/** Per brand: found, qualified, rejected, waiting for contact verification, and other-brand matches. Test rows apart. */
export async function brandCounts(testData = false) {
  await ensureProspecting();
  const rows = await query<{ brand: string; found: number; qualified: number; rejected: number; to_verify: number; other_brand: number; verified: number }>(
    `SELECT brand, count(*)::int found, count(*) FILTER (WHERE decision='qualified')::int qualified, count(*) FILTER (WHERE decision='rejected')::int rejected,
      count(*) FILTER (WHERE verification='te_controleren')::int to_verify, count(*) FILTER (WHERE verification IN ('andere_merk','bestaand_contact'))::int other_brand, 0 verified
     FROM brand_prospect_queue WHERE test_data=$1 GROUP BY brand`, [testData]);
  const last = await query<{ brand: string; explanation: string }>("SELECT DISTINCT ON (brand) brand,explanation FROM brand_prospect_runs WHERE test_data=$1 ORDER BY brand,started_at DESC", [testData]);
  return SEARCH_PROFILES.map(p => {
    const r = rows.find(x => x.brand === p.brand);
    const why = last.find(x => x.brand === p.brand)?.explanation || (r ? "" : "Nog geen zoekronde gedraaid voor dit merk.");
    return { brand: p.brand, name: p.name, found: r?.found || 0, qualified: r?.qualified || 0, rejected: r?.rejected || 0, toVerify: r?.to_verify || 0, otherBrand: r?.other_brand || 0, explanation: why };
  });
}

/** Candidates from what the agency already holds: the KBO register and the CRM of every company. Read only. */
export async function agencyCandidates(): Promise<Candidate[]> {
  const kbo = await query<{ enterprise_number: string; name: string; legal_form: string; region: string; nace_codes: string[]; categories: string[]; canonical_domain: string | null }>(
    "SELECT enterprise_number,name,legal_form,region,nace_codes,categories,canonical_domain FROM kbo_companies WHERE status<>'excluded'").catch(() => []);
  const leads = await query<{ id: string; name: string; canonical_domain: string | null; legal_form: string; regions: string[]; categories: string[]; partner_type: string; interest_reason: string }>(
    "SELECT id,name,canonical_domain,legal_form,regions,categories,partner_type,interest_reason FROM leads");
  const seen = new Set<string>(), out: Candidate[] = [];
  for (const k of kbo) {
    const key = "kbo:" + k.enterprise_number; seen.add(k.canonical_domain || key);
    out.push({ orgKey: key, name: k.name, domain: k.canonical_domain, legalForm: k.legal_form, region: k.region, country: "BE", nace: k.nace_codes, categories: k.categories, description: "", source: "kbo", sourceRef: k.enterprise_number });
  }
  for (const l of leads) {
    const key = l.canonical_domain ? "domein:" + l.canonical_domain : "lead:" + l.id;
    if (seen.has(l.canonical_domain || key)) continue; seen.add(l.canonical_domain || key);
    out.push({ orgKey: key, name: l.name, domain: l.canonical_domain, legalForm: l.legal_form, region: l.regions[0] || null, country: "BE", nace: [], categories: [...l.categories, l.partner_type], description: l.interest_reason, source: "lead", sourceRef: l.id });
  }
  return out;
}
