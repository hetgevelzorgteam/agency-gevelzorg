// Gedeelde gegevens voor alle merken. De merken zijn handelsnamen, geen aparte vennootschappen.
// Eigenaar 30 nov 2026: geen groeps- of partnernaam meer op de sites ("Ja, weg ermee"). Alleen de handelsnaamregel (LEGAL).
// Wettelijke identificatie (WER boek XII): naam en ondernemingsnummer van de onderneming die offreert en uitvoert.
// Zolang LEGAL leeg is, blijven alle sites op "noindex" en tonen ze "Ondernemingsgegevens volgen".
// Owner 29 Nov 2026: sites must be on Google now; the brands are trade names offered by Gevelzorg bv (number as on gevelzorg.be).
// Eigenaar 30 nov 2026: elk merk is een handelsnaam van de eenmanszaak; "Gevelzorg bv" alleen nog op gevelzorg.be. Nooit een adres online.
export const LEGAL = { tradeName: true, entity: "Brecht De Lille (eenmanszaak)", enterpriseNumber: "BE 0799.832.009", address: "" };

export const REGIONS = [
  { slug: "oost-vlaanderen", name: "Oost-Vlaanderen", towns: ["Gent", "Aalst", "Sint-Niklaas", "Dendermonde", "Lokeren", "Eeklo", "Oudenaarde", "Ninove"],
    note: "In Oost-Vlaanderen werken we veel in herenhuizen, rijwoningen en appartementsgebouwen uit de jaren '60 tot '90, waar een renovatie meteen comfort en energie oplevert." },
  { slug: "antwerpen", name: "Antwerpen", towns: ["Antwerpen", "Mechelen", "Lier", "Turnhout", "Mol", "Geel", "Herentals", "Boom"],
    note: "In de provincie Antwerpen combineren we renovatie van rijwoningen en appartementen met nieuwbouwprojecten van ontwikkelaars en aannemers." },
  { slug: "west-vlaanderen", name: "West-Vlaanderen", towns: ["Brugge", "Kortrijk", "Roeselare", "Oostende", "Ieper", "Waregem", "Tielt"],
    note: "In West-Vlaanderen houden we rekening met wind en zilte lucht aan de kust, en met de vele gezinswoningen en vakantieappartementen in het binnenland en aan zee." },
  { slug: "brussel", name: "Brussel", towns: ["Brussel-Stad", "Elsene", "Etterbeek", "Schaarbeek", "Ukkel", "Anderlecht", "Sint-Lambrechts-Woluwe", "Jette"],
    note: "In Brussel werken we in appartementen, herenhuizen en kantoorpanden, vaak met beperkte toegang en strikte afspraken met syndicus of beheerder." },
  { slug: "henegouwen", name: "Henegouwen", towns: ["Bergen", "Charleroi", "Doornik", "Moeskroen", "La Louvière", "Aat", "Edingen"],
    note: "In Henegouwen werken we vanuit de grensstreek met Vlaanderen, voor particulieren en voor bouwpartners met projecten in de regio." },
];

// klant = de keuze die het offerteformulier op die segmentpagina vooraf invult (moet in KLANTEN staan).
// Een merk krijgt alleen een segmentpagina als het voor dat segment tekst heeft in b.b2b of b2b/<merk>.mjs.
export const SEGMENTS = [
  { slug: "aannemers", name: "Aannemers en renovatiebedrijven", klant: "Aannemer of renovatiebedrijf", short: "Betrouwbare onderaanneming die uw planning volgt." },
  { slug: "projectontwikkelaars", name: "Projectontwikkelaars", klant: "Projectontwikkelaar", short: "Seriematige levering en plaatsing per project of per fase." },
  { slug: "vastgoedinvesteerders", name: "Vastgoedinvesteerders", klant: "Vastgoedinvesteerder", short: "Renovatie per eenheid, met een vaste prijs voor uw berekening." },
  { slug: "vastgoedbeheerders-syndici", name: "Vastgoedbeheerders en syndici", klant: "Vastgoedbeheerder of syndicus", short: "Vervanging en onderhoud in beheerde gebouwen, met duidelijke offertes." },
  { slug: "architecten", name: "Architecten en studiebureaus", klant: "Architect of studiebureau", short: "Technische informatie en realistische prijzen in de ontwerpfase." },
];
export const KLANTEN = ["Particulier", ...SEGMENTS.map((s) => s.klant)];
export const TIMING = ["Binnen 3 maanden", "Over 3 tot 6 maanden", "Over 6 tot 12 maanden", "Later dan 12 maanden"];

export const STEPS = [
  ["Aanvraag", "U beschrijft kort wat u zoekt. Een foto of plan helpt, maar is niet verplicht."],
  ["Bezoek of bespreking", "We bekijken de situatie ter plaatse of bespreken plannen en aantallen bij een project."],
  ["Duidelijke offerte", "U krijgt een offerte met materialen, afmetingen, planning en wat inbegrepen is."],
  ["Levering en plaatsing", "Na akkoord plannen we levering en plaatsing en spreken we de oplevering samen af."],
];
