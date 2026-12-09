// B2B-aanbod BadkamerVoordeel. Wordt door template/build.mjs samengevoegd met brands/badkamervoordeel.mjs.
// Geen prijzen, doorlooptijden, referenties of garanties.
export default {
  project: {
    title: "Projectbadkamer per wooneenheid", unit: "wooneenheid", units: "wooneenheden", dienst: "projectbadkamers",
    intro: "Per type eenheid stellen we één badkamer samen, met vaste materialen en een duidelijke optielijst.",
    perUnit: [
      ["Ontwerp per type", "Indeling van douche of bad, lavabo en toilet per type eenheid, afgestemd op leidingen en afvoer."],
      ["Waterdichting en tegelwerk", "Waterdichting in de natte zone, wand- en vloertegels uit één vaste reeks."],
      ["Sanitair en meubel", "Douche of bad, hangtoilet, lavabomeubel, spiegel en kranen volgens het type."],
      ["Coördinatie van de vakken", "Leidingen, tegelwerk en sanitair in de juiste volgorde, met één aanspreekpunt."],
      ["Oplevering per eenheid", "Elke badkamer wordt samen nagekeken en opgeleverd."],
    ],
    options: ["Inloopdouche in plaats van bad", "Andere tegelkleur uit de reeks", "Dubbele lavabo", "Toegankelijke uitvoering"],
    needs: ["Grondplannen met de badkamers per type", "Aantal eenheden per type", "Plaats van de bestaande of voorziene afvoer", "Gewenste timing en fasering"],
  },
  segments: {
    "aannemers": { title: "Badkamers in onderaanneming voor aannemers en renovatiebedrijven" },
    "projectontwikkelaars": { title: "Badkamers voor projectontwikkelaars, prijs per wooneenheid" },
    "vastgoedinvesteerders": { title: "Badkamerrenovatie voor vastgoedinvesteerders en verhuurders", h1: "Badkamers voor uw beleggingsvastgoed",
      meta: "Badkamerrenovatie voor huurwoningen en panden die u opwaardeert, met degelijke materialen en een vaste prijs per eenheid.",
      body: ["De badkamer is een van de eerste dingen die huurders en kopers bekijken. We vernieuwen badkamers per eenheid met degelijke materialen en een vaste prijs, zodat u vooraf weet wat de renovatie kost.",
        "Bij meerdere panden kiezen we één vaste uitvoering. Dat houdt de prijs voorspelbaar en het onderhoud eenvoudig."],
      points: ["Vaste prijs per eenheid", "Degelijke, onderhoudsvriendelijke materialen", "Eén uitvoering over meerdere panden", "Eén aanspreekpunt voor alle vakken"],
      faq: [["Hoe lang staat een eenheid leeg tijdens de werken?", "Dat hangt af van de omvang. In de offerte staat per eenheid een realistische planning, zodat u de leegstand kunt inplannen."]] },
    "vastgoedbeheerders-syndici": { title: "Badkamers renoveren in verhuurd en beheerd vastgoed" },
    "architecten": { title: "Badkamers in uw ontwerp: advies en richtprijs op plan" },
  },
};
