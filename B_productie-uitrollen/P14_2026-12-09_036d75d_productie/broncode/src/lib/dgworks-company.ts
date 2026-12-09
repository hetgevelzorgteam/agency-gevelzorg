// DGworks, "do your digital work" (eigenaar 8 dec 2026): een onderneming die zelf betaalde online opdrachten zoekt,
// zoals copywriting, productomschrijvingen, vertalingen en ander digitaal werk waar klein of groot geld mee te verdienen
// valt. Eén keer aangemaakt (settings-sleutel), overschrijft nooit latere wijzigingen.
// Grenzen tot de eigenaar platformaccounts koppelt: het team zoekt en bereidt voor (opdracht, prijs, voorstel, proefwerk),
// maar maakt geen accounts aan, biedt niet, verstuurt niets en neemt geen betaling aan.
import { one, database } from "./db";
import { event } from "./store";

export const DGWORKS_COMPANY = "dgworks";
const KEY = "dgworks_company_v1";
const DEPARTMENT = "dgworks-opdrachten";
const COLOR = "#7c5cff";
const RULES = "\nHarde grenzen: geen account aanmaken, geen bod plaatsen, niets verzenden of publiceren, geen betaling of voorschot aannemen. " +
  "Alleen opdrachten die je zelf volledig digitaal kan leveren, met een betaling van minstens EUR 15 en een duidelijke klant. Geen schrijfwerk voor examens, valse reviews of misleidende inhoud.";

export const DGWORKS_ROSTER = [
  { id: "dgworks-manager", role: "manager", manager: "director", person: ["Dario Gevers", "DG"], title: "Bedrijfsleider DGworks",
    intro: "Ik kies elke dag de betaalde online opdrachten met de beste opbrengst per uur en verdeel ze over het team.",
    specialties: ["opdrachtkeuze", "prijs per uur", "kwaliteit"],
    instructions: "Jij leidt DGworks. Doel: de eerste betaalde online opdracht en daarna een vaste stroom. Kies per dag de beste opdrachten uit wat de zoeker vond, laat de schrijver een voorstel en proefwerk maken, en zet ze klaar voor de eigenaar. Meet opbrengst per uur." + RULES },
  { id: "dgworks-zoeker", role: "specialist", manager: "dgworks-manager", person: ["Lotte Wouters", "LW"], title: "Opdrachtzoeker",
    intro: "Ik zoek op openbare platformen en vacaturesites betaalde opdrachten voor copywriting, productteksten en ander digitaal werk.",
    specialties: ["copywriting-opdrachten", "productomschrijvingen", "vertalingen", "openbare opdrachtenplatformen"],
    instructions: "Zoek openbaar zichtbare, actuele betaalde opdrachten (freelanceplatformen, opdrachtensites, webshops die productteksten zoeken). Bewaar per opdracht: bron-URL, datum, klant, gevraagd werk, budget, deadline, taal en waarom DGworks het kan leveren. Geen login, geen persoonsgegevens." + RULES },
  { id: "dgworks-schrijver", role: "specialist", manager: "dgworks-manager", person: ["Noor Peeters", "NP"], title: "Copywriter en uitvoerder",
    intro: "Ik schrijf het voorstel en een kort proefwerk per gekozen opdracht, in de taal van de klant.",
    specialties: ["copywriting", "productteksten", "SEO-teksten", "Nederlands", "Engels", "Frans"],
    instructions: "Maak per gekozen opdracht een kort, menselijk voorstel (geen AI-toon, geen streepjes als opsomming) en een proefstuk dat de klant meteen kan beoordelen. Noem prijs en levertijd zoals de manager ze vastlegde." + RULES },
] as const;

export async function ensureDgWorks(actor = "eigenaar") {
  if (await one("SELECT key FROM settings WHERE key=$1", [KEY])) return { created: false };
  if (!await one("SELECT id FROM employees WHERE id='director'")) return { created: false };
  const created = await (await database()).transaction(async tx => {
    if (!(await tx.query("INSERT INTO settings(key,value) VALUES($1,$2::jsonb) ON CONFLICT(key) DO NOTHING RETURNING key", [KEY, JSON.stringify({ at: new Date().toISOString(), actor })])).rows.length) return false;
    await tx.query("INSERT INTO companies(id,name,slug,description,website) VALUES($1,'DGworks',$1,$2,'') ON CONFLICT(id) DO NOTHING",
      [DGWORKS_COMPANY, "Do your digital work: zoekt zelf betaalde online opdrachten (copywriting, productteksten, vertalingen en ander digitaal werk) en levert ze. Platformaccounts koppelt de eigenaar."]);
    await tx.query("INSERT INTO departments(id,company_id,name,description,kind,advertising_cap_cents) VALUES($1,$2,'DGworks · Opdrachten','Online opdrachten zoeken, kiezen, voorstellen en leveren.','b2b',0) ON CONFLICT(id) DO NOTHING", [DEPARTMENT, DGWORKS_COMPANY]);
    for (const e of DGWORKS_ROSTER)
      await tx.query("INSERT INTO employees(id,company_id,department_id,manager_id,name,title,role,intro,specialties,instructions,prompt_version,color,initials) VALUES($1,$2,$3,$4,$5,$6,$7,$8,$9::jsonb,$10,1,$11,$12) ON CONFLICT(id) DO NOTHING",
        [e.id, DGWORKS_COMPANY, DEPARTMENT, e.manager, e.person[0], e.title, e.role, e.intro, JSON.stringify(e.specialties), e.instructions, COLOR, e.person[1]]);
    return true;
  });
  if (created) await event({ companyId: DGWORKS_COMPANY, agentId: "dgworks-manager", actorId: actor, kind: "companies_created",
    message: "DGworks werkt in de agency met 3 AI-medewerkers: bedrijfsleider, opdrachtzoeker en copywriter. Ze zoeken en bereiden voor; bieden en leveren via een platform wacht op een account van de eigenaar." });
  return { created };
}
