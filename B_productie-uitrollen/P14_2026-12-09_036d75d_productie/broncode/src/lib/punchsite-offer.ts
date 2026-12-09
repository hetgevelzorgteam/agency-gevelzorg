// Masterprompt 30 nov 2026, punt 27: één concreet, uitvoerbaar aanbod van verkoop tot oplevering.
//
// Diagnose: met bestaande middelen kan alleen de PunchSite-website van begin tot eind: vaste pakketprijzen
// (invoice-orders.ts), betaling vooraf via Mollie, een team van 16 met sectorbouwers, controleurs en 2 correctierondes
// (punchsite-team.ts, punchsite-corrections.ts). Tekstdiensten hebben nog geen prijs van de eigenaar
// (docs/online-handel/punchsite-correcties-nl.md). Daarom: Website Professional, met websitecopy als optie waarvan
// de prijs een beslissing van Brecht blijft. Geen AI-kosten in deze module: ze beschrijft het aanbod en bewaakt de
// volgorde van de stappen; de echte uitvoering loopt via de bestaande studio en de bestelketen (chat B).
export type Step = "kwalificatie" | "prijsvoorstel" | "betaling" | "intake" | "overdracht" | "bouw" | "controle" | "voorbeeld" | "wijziging" | "oplevercontrole" | "opgeleverd";

export const OFFER = {
  id: "punchsite-website-professional",
  name: "PunchSite Website Professional, websitecopy als optie",
  klantresultaat: "Een snelle, mobielvriendelijke website van 7 tot 12 pagina's die bezoekers omzet in aanvragen, met teksten die de zaak juist beschrijven.",
  scope: ["7 tot 12 pagina's volgens het sectorboek", "contactformulier naar het algemene adres van de klant", "eigen foto's of foto's die de klant aanlevert, nooit verzonnen realisaties", "2 correctierondes inbegrepen"],
  buitenScope: ["domeinregistratie en mailboxen van de klant", "webshop of betaalfunctie", "Google Ads-beheer (aparte extra)"],
  intake: ["omschrijving van de zaak", "klanten en doel van de site", "gewenste pagina's", "stijl en voorbeelden", "huidige website", "domein", "openingsuren", "wat er zeker op moet", "gewenste datum"],
  prijsbasis: { websiteCentsExclBtw: 21900, bron: "invoice-orders.ts, eigenaar 29 nov 2026", websitecopyCentsExclBtw: null as number | null, websitecopyStatus: "beslissing Brecht: prijs per pagina of vast bedrag" },
  betaalmoment: "volledig online bij bestellen via Mollie; pas na bevestiging door Mollie start de studio (eigenaar 29 nov: nooit 'na de factuur')",
  revisie: "2 correctierondes inbegrepen; een derde ronde is een betaalde extra ronde",
  verantwoordelijke: { intake: "Jules Goossens", bouw: "sectorbouwer van de klant", controle: "Elias Van Hove en Ilse Coene", eindverantwoordelijke: "Brecht" },
  acceptatie: ["alle gevraagde pagina's staan online in de testview", "geen verzonnen feiten, prijzen, garanties of realisaties (controleur)", "contactformulier getest", "geen adres of telefoonnummer van PunchSite op de klantsite", "klant keurt de testview goed of de 2 rondes zijn op"],
  voorbeeldoplevering: "testview op /site/<token> met de knop 'goedkeuren' of 'correctie vragen'",
} as const;

/** Where Brecht decides; every other step runs inside the team. */
export const BRECHT_DECIDES: Partial<Record<Step, string>> = {
  prijsvoorstel: "Websitecopy als optie: prijs nog niet vastgelegd. Zonder besluit wordt de optie niet aangeboden.",
  voorbeeld: "Eerste klantmail met de testview: concept wacht op één klik van Brecht zolang de studio niet automatisch mailt.",
  opgeleverd: "Live zetten op het domein van de klant gebeurt na Brechts akkoord.",
};
const NEXT: Record<Step, Step[]> = {
  kwalificatie: ["prijsvoorstel"], prijsvoorstel: ["betaling"], betaling: ["intake"], intake: ["overdracht"], overdracht: ["bouw"],
  bouw: ["controle"], controle: ["voorbeeld", "bouw"], voorbeeld: ["wijziging", "oplevercontrole"], wijziging: ["bouw"], oplevercontrole: ["opgeleverd", "bouw"], opgeleverd: [],
};

export type Order = { reference: string; step: Step; copyOption: boolean; correctionRounds: number; log: { step: Step; by: string; note: string }[]; waitingFor: string | null };
export function newOrder(reference: string, copyOption: boolean): Order {
  return { reference, step: "kwalificatie", copyOption, correctionRounds: 0, log: [{ step: "kwalificatie", by: "verkoop", note: "aanvraag binnen" }], waitingFor: null };
}

/**
 * Moves an order one step. Refuses skipped steps, a start without verified payment, a third free correction round and
 * the copy option while Brecht has not set its price. A step Brecht decides needs his name as actor.
 */
export function advance(o: Order, to: Step, by: string, facts: { paymentVerified?: boolean; checksPassed?: boolean; acceptance?: boolean[] } = {}): Order {
  if (!NEXT[o.step].includes(to)) throw new Error("Stap " + o.step + " → " + to + " is niet toegestaan.");
  if (to === "betaling" && o.copyOption && OFFER.prijsbasis.websitecopyCentsExclBtw === null) throw new Error("Websitecopy heeft nog geen prijs: " + BRECHT_DECIDES.prijsvoorstel);
  if (to === "intake" && !facts.paymentVerified) throw new Error("Betaling niet bevestigd door Mollie: de studio start niet.");
  if (to === "voorbeeld" && !facts.checksPassed) throw new Error("Controleurs keurden de site nog niet goed.");
  if (to === "wijziging" && o.correctionRounds >= 2) throw new Error("De 2 inbegrepen correctierondes zijn op; een extra ronde is betaald.");
  if (to === "opgeleverd" && !(facts.acceptance?.length === OFFER.acceptatie.length && facts.acceptance.every(Boolean))) throw new Error("Niet alle acceptatiecriteria zijn gehaald.");
  // The plain website has fixed prices; only the copy option needs Brecht at the price proposal.
  const brecht = BRECHT_DECIDES[to] && !(to === "prijsvoorstel" && !o.copyOption);
  if (brecht && by !== "Brecht") return { ...o, waitingFor: BRECHT_DECIDES[to]! };
  return { ...o, step: to, waitingFor: null, correctionRounds: o.correctionRounds + (to === "wijziging" ? 1 : 0), log: [...o.log, { step: to, by, note: to }] };
}

/** Commercial overview for the five original brands and PunchSite (source: brand files and owner decisions). */
export const COMMERCIAL_OVERVIEW = [
  { merk: "GevelZorg", klantvraag: "gevel reinigen, herstellen, isoleren", resultaat: "offerte na plaatsbezoek", inkomsten: "per werf, prijs na opmeting", kosten: "uitvoering door eigen ploeg of onderaannemer", verantwoordelijke: "Brecht", status: "draait", volgende: "aanvragen via formulier tot dossier bewijzen (punt 12)" },
  { merk: "KeukensVoordeel", klantvraag: "keuken op maat of projectkeukens", resultaat: "offerte op plan", inkomsten: "marge op levering en plaatsing", kosten: "leverancier en plaatser", verantwoordelijke: "Brecht", status: "team actief, geen leads", volgende: "eerste zoekronde op echte bron (punt 4)" },
  { merk: "BadkamerVoordeel", klantvraag: "badkamerrenovatie", resultaat: "offerte na plaatsbezoek", inkomsten: "per project", kosten: "nog geen vaste plaatser", verantwoordelijke: "Brecht", status: "geen plaatser vastgelegd", volgende: "beslissing Brecht: plaatser" },
  { merk: "BinnendeurenVoordeel", klantvraag: "binnendeuren voor projecten", resultaat: "offerte na opmeting", inkomsten: "marge op levering", kosten: "nog geen vaste leverancier", verantwoordelijke: "Brecht", status: "geen leverancier vastgelegd", volgende: "beslissing Brecht: leverancier" },
  { merk: "Ramen & Deuren Voordeel", klantvraag: "pvc-ramen en deuren", resultaat: "offerte na gratis opmeting", inkomsten: "marge op fabrieksprijs", kosten: "fabriek en plaatsing", verantwoordelijke: "Brecht", status: "aanbod vastgelegd", volgende: "eerste zoekronde op echte bron (punt 4)" },
  { merk: "PunchSite", klantvraag: "nieuwe website", resultaat: "website live na 2 correctierondes", inkomsten: "€175 tot €299 excl. btw per site plus extra's", kosten: "AI binnen USD 200/maand, geen andere vaste kosten", verantwoordelijke: "Elias Van Hove, eindverantwoordelijke Brecht", status: "volledig uitgewerkt aanbod (dit punt)", volgende: "Mollie-testsleutel en prijs websitecopy" },
];

/** Scores a new assignment on the six criteria of the masterprompt; 0 to 2 each, a 0 on payment stops it. */
export function judgeAssignment(s: Record<"vraag" | "vaardigheden" | "marge" | "oplevertijd" | "afhankelijkheden" | "betaalwijze", 0 | 1 | 2>) {
  const total = Object.values(s).reduce<number>((a, b) => a + b, 0);
  return { total, go: s.betaalwijze > 0 && total >= 8, reason: s.betaalwijze === 0 ? "geen betaling vooraf mogelijk" : total >= 8 ? "voldoende score" : "score te laag (" + total + " van 12)" };
}
