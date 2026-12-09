// Gedeelde gegevens voor alle merken. De merken zijn handelsnamen, geen aparte vennootschappen.
// GROUP_NAME: eigenaar twijfelt nog tussen "Agency De Lille" en "Aannemingen De Lille" (28 nov 2026) — hier één keer aanpassen.
export const GROUP_NAME = "Agency De Lille";
export const PARTNER_NAME = "Tali Group Sh.p.K.";
export const GROUP_LINE = (brand) => `${brand} is onderdeel van ${GROUP_NAME} en ${PARTNER_NAME}`;
// Wettelijke identificatie (WER boek XII): naam en ondernemingsnummer van de onderneming die offreert en uitvoert.
// Zolang LEGAL leeg is, blijven alle sites op "noindex" en tonen ze "Ondernemingsgegevens volgen".
export const LEGAL = { entity: "", enterpriseNumber: "", address: "" };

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

export const SEGMENTS = [
  { slug: "aannemers", name: "Aannemers en renovatiebedrijven", short: "Betrouwbare onderaanneming die uw planning volgt." },
  { slug: "projectontwikkelaars", name: "Projectontwikkelaars", short: "Seriematige levering en plaatsing per project of per fase." },
  { slug: "vastgoedbeheerders-syndici", name: "Vastgoedbeheerders en syndici", short: "Vervanging en onderhoud in beheerde gebouwen, met duidelijke offertes." },
  { slug: "architecten", name: "Architecten en studiebureaus", short: "Technische informatie en realistische prijzen in de ontwerpfase." },
];

export const STEPS = [
  ["Aanvraag", "U beschrijft kort wat u zoekt. Een foto of plan helpt, maar is niet verplicht."],
  ["Bezoek of bespreking", "We bekijken de situatie ter plaatse of bespreken plannen en aantallen bij een project."],
  ["Duidelijke offerte", "U krijgt een offerte met materialen, afmetingen, planning en wat inbegrepen is."],
  ["Levering en plaatsing", "Na akkoord plannen we levering en plaatsing en spreken we de oplevering samen af."],
];
