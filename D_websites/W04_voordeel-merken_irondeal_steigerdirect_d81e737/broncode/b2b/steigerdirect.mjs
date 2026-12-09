// B2B-aanbod SteigerDirect. Wordt door template/build.mjs samengevoegd met brands/steigerdirect.mjs.
// SteigerDirect verkoopt steigerpakketten; de standaardprijzen staan in de webwinkel (merkbestand). Projectpakketten: prijs op maat.
export default {
  project: {
    title: "Steigerpakket per project", unit: "pakket", units: "m² gevel", dienst: "stalen-kadersteiger",
    priceNote: "Standaardpakketten hebben een vaste prijs in onze webwinkel. Voor projectpakketten en grotere afname maken we een prijs op maat.",
    intro: "We stellen het pakket samen op basis van de gevels of de oppervlakte van uw project. Groeit het werk, dan breidt u uit met losse onderdelen.",
    perUnit: [
      ["Samenstelling op maat", "Alle onderdelen in de juiste aantallen voor de opgegeven oppervlakte. U krijgt de exacte samenstelling bij de offerte."],
      ["Type naar keuze", "Stalen of aluminium kadersteiger, of rozetsteiger voor complexe gevels."],
      ["Levering op werf of magazijn", "Geleverd waar u het nodig hebt, in heel België."],
      ["Uitbreidbaar", "Later bijkopen met losse onderdelen die op uw pakket passen."],
    ],
    options: ["Rolsteiger erbij", "Extra vloeren of leuningen", "Uitbreiding per 100 m²"],
    needs: ["Gevelplannen of de afmetingen van de gevels", "Gewenst type steiger, als dat al vastligt", "Leveradres of postcode", "Gewenste leverdatum"],
    steps: [
      ["Afmetingen of plannen", "U stuurt de gevelafmetingen, plannen of een korte beschrijving van het werk."],
      ["Voorstel van pakket", "We stellen het type en de samenstelling voor die bij uw gevels passen."],
      ["Prijs en leverdatum", "U krijgt een prijs voor het pakket en een leverdatum."],
      ["Levering", "Op uw werf of in uw magazijn, op de afgesproken dag."],
      ["Uitbreiden", "Later aanvullen met losse onderdelen wanneer het werk groeit."],
    ],
  },
  segments: {
    "aannemers": { title: "Steigerpakketten kopen voor aannemers en renovatiebedrijven", unitHeading: "Wat u per pakket krijgt" },
    "projectontwikkelaars": { title: "Steigers kopen voor bouwprojecten en projectontwikkelaars", unitHeading: "Wat u per pakket krijgt" },
    "vastgoedinvesteerders": { title: "Steiger kopen voor vastgoedinvesteerders met renovatieprojecten", h1: "Een eigen steiger voor uw renovatieprojecten", unitHeading: "Wat u per pakket krijgt",
      meta: "Renoveert u meerdere panden? Met een eigen steigerpakket van SteigerDirect werkt u van pand naar pand op uw eigen planning.",
      body: ["Renoveert u meerdere panden na elkaar, dan loopt steigerhuur snel op. Met een eigen pakket werkt u van pand naar pand en bepaalt u zelf de planning.",
        "We adviseren welk type en welke oppervlakte past bij uw panden."],
      points: ["Pakketten van 100 tot 1000 m²", "Van pand naar pand inzetbaar", "Uitbreidbaar met losse onderdelen"] },
    "vastgoedbeheerders-syndici": { title: "Steigerpakketten voor vastgoedbeheerders en verhuurders", unitHeading: "Wat u per pakket krijgt" },
    "architecten": { title: "Steigerinfo voor architecten: kadersteiger, rozetsteiger, rolsteiger", unitHeading: "Wat u per pakket krijgt" },
  },
};
