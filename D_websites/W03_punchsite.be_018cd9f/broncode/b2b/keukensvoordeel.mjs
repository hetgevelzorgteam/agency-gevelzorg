// B2B-aanbod KeukensVoordeel. Wordt door template/build.mjs samengevoegd met brands/keukensvoordeel.mjs.
// Geen prijzen, referenties of garanties: de prijs per eenheid is op aanvraag.
export default {
  project: {
    title: "Projectkeuken per wooneenheid", unit: "wooneenheid", units: "wooneenheden", dienst: "projectkeukens",
    intro: "Per type wooneenheid stellen we één keuken samen. Zo kent u vooraf de prijs per eenheid en is de afwerking over het hele project gelijk.",
    perUnit: [
      ["Ontwerp per type", "Eén keukenontwerp per type appartement of woning, afgestemd op het grondplan en de voorziene aansluitingen."],
      ["Kasten, fronten en werkblad", "Onderkasten, bovenkasten of hoge kasten volgens het ontwerp, met fronten en werkblad in de gekozen afwerking."],
      ["Inbouwtoestellen", "Kookplaat, oven, dampkap, koelkast en vaatwasser volgens het gekozen pakket, ingebouwd."],
      ["Levering en plaatsing per fase", "Levering per bouwlaag of fase en plaatsing volgens uw afwerkingsplanning."],
      ["Oplevering per eenheid", "Elke keuken wordt samen nagekeken en opgeleverd, zodat u per fase kunt afronden."],
    ],
    options: ["Koperopties met vaste meerprijs", "Andere kleur of fronten", "Ander werkblad", "Extra kasten", "Andere toestellen"],
    needs: ["Grondplannen met de keukenzone per type", "Aantal eenheden per type", "Gewenste timing en fasering", "Uw budget per eenheid, als dat al vastligt"],
  },
  segments: {
    "aannemers": { title: "Keukens in onderaanneming voor aannemers en renovatiebedrijven" },
    "projectontwikkelaars": { title: "Keukens voor projectontwikkelaars, prijs per wooneenheid",
      faq: [["Kunnen kopers zelf kiezen?", "Ja, binnen een optielijst met vaste meerprijzen. Zo blijven uw budget en uw planning onder controle."],
        ["Werken jullie per fase?", "Ja. We leveren en plaatsen per bouwlaag of per fase, volgens uw afwerkingsplanning."]] },
    "vastgoedinvesteerders": { title: "Keukens voor vastgoedinvesteerders en verhuurders", h1: "Keukens voor uw beleggingsvastgoed",
      meta: "Degelijke keukens voor huurwoningen, studio's en opbrengsteigendommen, met een vaste prijs per eenheid. Vraag een projectprijs aan bij KeukensVoordeel.",
      body: ["Koopt u woningen of appartementen om te verhuren of op te waarderen, dan wilt u vooraf weten wat een keuken per eenheid kost. We stellen per type eenheid een degelijke keuken samen en geven een vaste prijs, zodat uw berekening klopt.",
        "Bij meerdere panden houden we dezelfde keuken aan. Dat maakt vervangen en onderhoud later eenvoudiger."],
      points: ["Vaste prijs per eenheid", "Degelijke materialen voor verhuur", "Zelfde keuken over meerdere panden", "Plaatsing tussen twee huurders"],
      faq: [["Kunnen jullie werken in een verhuurd pand?", "We plannen in overleg, bij voorkeur tussen twee huurperiodes. Bij bewoning spreken we vooraf af wanneer de keuken niet bruikbaar is."]] },
    "vastgoedbeheerders-syndici": { title: "Keukens vervangen in verhuurd en beheerd vastgoed" },
    "architecten": { title: "Keukens in uw ontwerp: advies en richtprijs op plan" },
  },
};
