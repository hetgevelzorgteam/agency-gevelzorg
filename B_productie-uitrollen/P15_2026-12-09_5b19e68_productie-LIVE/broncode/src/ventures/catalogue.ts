export const company = "de-lille-ventures" as const;

export const divisions = [
  { id: "handel", name: "Handel en Marktplaatsen", director: "Elena Maes" },
  { id: "diensten", name: "Diensten en Technologie", director: "Arben Dema" },
] as const;

export type Department = {
  id: string; brand: string; name: string; division: string; manager: string;
  revenue: string; assignment: string; roles: readonly string[];
};

// Departments the owner has stopped. Their history stays visible; the worker plans no new jobs and accepts no offers for them.
// Owner decision 28 Nov 2026 (about 19.10): "dropshippen eruit halen".
export const retired: Record<string,string> = {
  market: "Gestopt op besluit van de eigenaar (28 november 2026). De geschiedenis blijft bewaard; er komt geen nieuw onderzoek bij.",
};

export const departments: Department[] = [
  { id: "trading", brand: "De Lille International Trading", name: "Internationale Handel", division: "handel", manager: "Mira De Sutter",
    revenue: "Vaste sourcingvergoeding per goedgekeurde zoekopdracht, met afzonderlijk overeengekomen succesvergoeding.",
    assignment: "Vergelijk één koopvraag met drie kandidaatleveranciers en toets de route België–Kosovo.",
    roles: ["Vraagdetectieagent", "Aanbodscanner", "Marktprijsanalist", "Leverancierscontroleur", "Handelsmatcher", "Commerciële transactieagent"] },
  { id: "connect", brand: "De Lille Connect", name: "Zakelijke Bemiddeling", division: "handel", manager: "Leon Verbeek",
    revenue: "Vaste vergoeding voor een door de opdrachtgever geaccepteerde partnerselectie.",
    assignment: "Koppel een Belgische bouwbehoefte aan uitvoerders en documenteer mandaat en capaciteit.",
    roles: ["Aanvragendetector", "Partneronderzoeker", "Kwalificatieagent", "Matchingsagent", "Contractagent", "Relatiebeheerder"] },
  { id: "market", brand: "De Lille Market", name: "Dropshipping", division: "handel", manager: "Nora Bos",
    revenue: "Bijdrage per geleverde bestelling na btw, inkoop, verzending, marketing en retouren.",
    assignment: "Screen 25 seizoenskandidaten op prijs, levering, veiligheid en bijdrage.",
    roles: ["Trendonderzoeker", "Productanalist", "Leveranciersspecialist", "Financieel productanalist", "Webshop- en marketingagent", "Order- en klantenserviceagent"] },
  { id: "compare", brand: "De Lille Compare", name: "Prijsvergelijking en Affiliate", division: "handel", manager: "Olivier Vos",
    revenue: "Betaalde prijsresearch en bevestigde commissies van erkende partnerprogramma’s.",
    assignment: "Vergelijk drie monitorstandaards op prijs, functies en ontbrekende gegevens.",
    roles: ["Marktselector", "Productonderzoeker", "Prijsmonitor", "Affiliatepartnerbeheerder", "Contentspecialist", "Conversieanalist"] },
  { id: "stock", brand: "De Lille Stock", name: "Handelsvoorraden en Overstock", division: "handel", manager: "Rita De Pauw",
    revenue: "Partijonderzoek tegen vaste vergoeding of vooraf overeengekomen bemiddeling.",
    assignment: "Screen vijf voorraadpartijen op herkomst, transport en verifieerbare afzet.",
    roles: ["Partijenscout", "Voorraadcontroleur", "Waarderingsanalist", "Logistiek onderzoeker", "Afzetonderzoeker", "Partijbemiddelaar"] },
  { id: "services", brand: "De Lille Services", name: "Bedrijfsadministratie", division: "diensten", manager: "Julie Wouters",
    revenue: "Vast tarief per gecontroleerd werfdossier of periodiek administratiepakket.",
    assignment: "Verwerk een voorbeeld van een werfdossier tot een controlelijst voor de boekhouder.",
    roles: ["Intakespecialist", "Documentbeheerder", "Offertevoorbereider", "Factuurdossiercontroleur", "Planningsmedewerker", "Kwaliteitscontroleur"] },
  { id: "online", brand: "De Lille Online", name: "Online Opdrachten", division: "diensten", manager: "Elias Van Hove",
    revenue: "Vaste projectprijs voor een afgebakende digitale oplevering met acceptatiecriteria.",
    assignment: "Onderzoek drie vaste digitale diensten, met intake, afbakening en oplevercriteria.",
    roles: ["Platformonderzoeker", "Opdrachtselecteur", "Voorstelschrijver", "Digitaal uitvoerder", "Oplevercontroleur", "Klantcoördinator"] },
  { id: "software", brand: "De Lille Software", name: "Softwareontwikkeling", division: "diensten", manager: "Anna De Clerck",
    revenue: "Betaalde haalbaarheidsstudie en afgebakend ontwikkelproject.",
    assignment: "Vergelijk drie softwareproblemen en formuleer een toetsbaar ontwikkelvoorstel.",
    roles: ["Probleemonderzoeker", "Productanalist", "Softwarearchitect", "Ontwikkelaar", "Testspecialist", "Productbeheerder"] },
  { id: "digital", brand: "De Lille Digital Products", name: "Digitale Producten", division: "diensten", manager: "Sam Willems",
    revenue: "Licentie per geleverde versie van een digitaal werfpakket.",
    assignment: "Maak een herbruikbaar werfregister en controleer de digitale levering.",
    roles: ["Nicheonderzoeker", "Productontwerper", "Inhoudsmaker", "Vormgever", "Leveringscontroleur", "Licentiebeheerder"] },
  { id: "sales", brand: "De Lille B2B Sales", name: "B2B Verkoopdiensten", division: "diensten", manager: "Idris Hermans",
    revenue: "Vaste vergoeding voor doelgroepkwalificatie en een verkooptraject in opdracht.",
    assignment: "Kwalificeer een zakelijke doelgroep en bereid een traject met contactvoorkeuren voor.",
    roles: ["Doelgroepanalist", "Prospectonderzoeker", "Kwalificatieagent", "Verkooptekstschrijver", "CRM-beheerder", "Opvolgingsspecialist"] },
];

const firstNames = ["Ada", "Niels", "Yara", "Simon", "Lina", "Jules"];
const surnames = ["Bekaert", "De Meyer", "Verhelst", "Wauters", "Michiels", "Jacobs", "Goossens", "Peeters", "Martens", "Claes"];

export type Person = { id: string; name: string; title: string; manager: string; department: string | null; instructions: string };
export const people: Person[] = [
  ...divisions.map(d => ({ id: d.id, name: d.director, title: "Directeur " + d.name, manager: "director", department: null,
    instructions: "Verdeel interne onderzoeken, bundel bewijs en rapporteer open beslissingen aan de algemene directeur." })),
  ...departments.flatMap((d, i) => {
    const manager = d.id + "-manager";
    return [
      { id: manager, name: d.manager, title: "Manager " + d.name, manager: d.division, department: d.id,
        instructions: "Beoordeel bronnen, verdeel deelopdrachten en controleer dit verdienmodel: " + d.revenue },
      ...d.roles.map((title, j) => ({ id: d.id + "-" + (j + 1), name: firstNames[j] + " " + surnames[i], title,
        manager, department: d.id, instructions: "Behandel vanuit de functie " + title + " de toegewezen stap voor " + d.brand +
        ". Leg feiten, exacte bronnen, onzekerheden en volgende verificatie vast. Interne opdracht: " + d.assignment })),
    ];
  }),
];
export const protectedInstructions = "Werk uitsluitend binnen De Lille Ventures. Bewaar bewijs en versies. Externe communicatie, contracten, publicatie en uitgaven vereisen afzonderlijke goedkeuring.";
