// Doelgroeplijsten per onderneming (eigenaar 8 dec 2026): "grote lijsten maken, bv. aannemers, totaalrenovatie,
// renovatiepartners, syndici, vastgoedbeheer, architecten en zo verder". Elke B2B-ronde krijgt één lijst van de dag,
// zodat elke lijst over de dagen heen echt groeit in plaats van telkens dezelfde soort bedrijven. De lijstnaam komt als
// partner_type op de lead, zodat het CRM per lijst te filteren is. Lijsten mogen overlappen tussen ondernemingen; wie
// eerst mailt, staat in prospect-pool.ts.
export type Segment = { key: string; label: string; why: string };

const s = (key: string, label: string, why: string): Segment => ({ key, label, why });

export const TARGET_SEGMENTS: Record<string, Segment[]> = {
  gevelzorg: [
    s("aannemers", "Algemene aannemers", "bouwen en renoveren, besteden gevelwerk uit"),
    s("totaalrenovatie", "Totaalrenovatie-aannemers", "nemen woningen volledig onder handen, gevel hoort erbij"),
    s("renovatiepartners", "Renovatiepartners (schilders, dakwerkers, voegers, isoleerders)", "zien gevelschade en kunnen doorverwijzen of samenwerken"),
    s("syndici", "Syndici en VME's", "beslissen over gevelonderhoud van appartementsgebouwen"),
    s("vastgoedbeheer", "Vastgoedbeheerders en patrimoniumbeheer", "beheren meerdere gebouwen met terugkerend onderhoud"),
    s("architecten", "Architecten", "schrijven gevelrenovatie voor in renovatiedossiers"),
    s("projectontwikkelaars", "Projectontwikkelaars en vastgoedinvesteerders", "renoveren panden voor verkoop of verhuur"),
    s("facility", "Facility managers van bedrijfspanden, scholen en zorginstellingen", "onderhouden grote gevels op budget"),
  ],
  keukensvoordeel: [
    s("projectontwikkelaars", "Projectontwikkelaars", "kopen keukens in reeksen voor appartementen"),
    s("aannemers", "Algemene aannemers nieuwbouw", "leveren appartementen sleutel-op-de-deur"),
    s("totaalrenovatie", "Totaalrenovatie-aannemers", "plaatsen bij renovatie een nieuwe keuken"),
    s("vastgoedinvesteerders", "Vastgoedinvesteerders en verhuurders", "vernieuwen keukens bij wissel van huurder"),
    s("interieurarchitecten", "Interieurarchitecten", "kiezen de keukenleverancier voor hun klant"),
  ],
  badkamervoordeel: [
    s("installateurs", "Installateurs en loodgieters", "hebben werk maar geen capaciteit voor volledige badkamers"),
    s("totaalrenovatie", "Totaalrenovatie-aannemers", "besteden de badkamer uit"),
    s("projectontwikkelaars", "Projectontwikkelaars", "hebben badkamers in reeksen nodig"),
    s("zorg", "Serviceflats, zorgwoningen en assistentiewoningen", "vragen toegankelijke badkamers"),
    s("vastgoedinvesteerders", "Vastgoedinvesteerders en verhuurders", "renoveren badkamers bij huurderswissel"),
  ],
  "ramen-en-deurenvoordeel": [
    s("renovatieaannemers", "Renovatieaannemers", "vervangen buitenschrijnwerk bij renovatie"),
    s("projectontwikkelaars", "Projectontwikkelaars", "kopen ramen voor nieuwbouwprojecten"),
    s("architecten", "Architecten", "schrijven buitenschrijnwerk voor"),
    s("totaalrenovatie", "Totaalrenovatie-aannemers", "nemen ramen mee in de totaalprijs"),
  ],
  binnendeurenvoordeel: [
    s("projectontwikkelaars", "Projectontwikkelaars", "hebben deurenlijsten per project"),
    s("aannemers", "Algemene aannemers", "plaatsen binnendeuren in de afwerking"),
    s("schrijnwerkers", "Schrijnwerkers en interieurbouwers", "zoeken een vaste deurenleverancier"),
    s("interieurarchitecten", "Interieurarchitecten", "kiezen deuren op maat"),
  ],
  steigerdirect: [
    s("dakwerkers", "Dakwerkers", "werken elke dag op hoogte en kopen eigen steigers"),
    s("gevelbedrijven", "Gevelbedrijven, voegers en gevelreinigers", "huren nu steigers per werf"),
    s("schilders", "Schilders", "hebben rolsteigers en gevelsteigers nodig"),
    s("aannemers", "Algemene aannemers en ruwbouw", "bouwen een eigen steigerpark op"),
    s("isolatie", "Isolatie- en crepibedrijven", "werken aan buitengevels"),
    s("verhuurders", "Steigerverhuurders", "breiden hun verhuurpark uit"),
  ],
  irondeal: [
    s("groothandels", "Groothandels met restvoorraad", "willen stock snel en discreet verkopen"),
    s("fabrikanten", "Fabrikanten met overschot of tweede keus", "zoeken een afzet buiten hun vaste kanaal"),
    s("liquidaties", "Curatoren en liquidatiekantoren", "moeten partijen en machines te gelde maken"),
    s("importeurs", "Importeurs en exporteurs", "kopen en verkopen partijen internationaal"),
    s("opkopers", "Opkopers en partijhandelaars", "zoeken nieuwe partijen om in te kopen"),
  ],
};

/** SteigerDirect (eigenaar 8 dec 2026): elke week een nieuwe weekdeal, getoond via sociale media, website en mail.
 *  "Geen verlies, wel naambekendheid": hoogstens WEEKDEAL_MAX_DISCOUNT op de standaardprijs, en alleen op een pakket. */
export const WEEKDEAL_MAX_DISCOUNT = 0.10;
export function isoWeek(day: string) {
  const d = new Date(day + "T12:00:00Z"), dow = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - dow + 3);
  const yearStart = Date.UTC(d.getUTCFullYear(), 0, 1);
  return d.getUTCFullYear() + "-W" + String(Math.ceil(((d.getTime() - yearStart) / 86_400_000 + 1) / 7)).padStart(2, "0");
}
export function weekDealInstruction(companyId: string, day: string) {
  if (companyId !== "steigerdirect") return "";
  return "Weekdeal " + isoWeek(day) + ": zorg dat er deze week precies één weekdeal is (bijvoorbeeld een kadersteigerpakket met korting). Hoogstens " + Math.round(WEEKDEAL_MAX_DISCOUNT * 100) +
    "% op de standaardprijs, alleen op een volledig pakket, nooit onder de standaardprijs min die korting: geen verlies, wel naambekendheid. Bestaat de deal van deze week nog niet, laat dan vandaag de tekst maken voor drie kanalen: " +
    "een post voor Facebook en Instagram, een banner voor de website en een korte alinea die de closer in introducties en opvolgmails gebruikt. Bestaat ze al, gebruik ze dan in het werk van vandaag.";
}

/** Pure: the list of the day for a company. Rotates daily so every list gets its turn; null without lists. */
export function segmentOfDay(companyId: string, day: string): Segment | null {
  const list = TARGET_SEGMENTS[companyId];
  if (!list?.length) return null;
  return list[Math.floor(Date.parse(day + "T12:00:00Z") / 86_400_000) % list.length];
}

/** Prompt line for a B2B round: build today's list, register each company with the list name as partner type. */
export function segmentInstruction(companyId: string, day: string) {
  const seg = segmentOfDay(companyId, day);
  if (!seg) return "";
  const all = TARGET_SEGMENTS[companyId].map(x => x.label).join("; ");
  return "Doelgroeplijst van vandaag: " + seg.label + " (" + seg.why + "). Laat je opspoorder deze lijst vandaag aanvullen met echte bedrijven uit de eigen regio's (rechtspersonen met eigen website), " +
    "partner_type = '" + seg.label + "'. Je opvolger maakt voor de beste nieuwe namen een introductie met een concreet haakje. Alle lijsten van deze onderneming, om de beurt: " + all + ". " +
    "Doel is een eerste projectaanvraag of eerste interesse, geen rapport.";
}
