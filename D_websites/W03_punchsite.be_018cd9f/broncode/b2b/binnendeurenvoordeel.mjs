// B2B-aanbod BinnendeurenVoordeel. Wordt door template/build.mjs samengevoegd met brands/binnendeurenvoordeel.mjs.
// Brandwerende deuren enkel met het attest van de fabrikant, zoals in het merkbestand. Geen prijzen, referenties of garanties.
export default {
  project: {
    title: "Binnendeuren per wooneenheid", unit: "wooneenheid", units: "wooneenheden", dienst: "binnendeuren-op-maat",
    intro: "Per type eenheid stellen we een deurenlijst op: elke deur met opening, draairichting, type en afwerking.",
    perUnit: [
      ["Deurenlijst per type", "Elke deur apart: opening, draairichting, type en afwerking."],
      ["Deur en kader samen", "Deurblad en kader samen geleverd, in één afwerking over het hele project."],
      ["Beslag in één lijn", "Kruk, scharnieren en slot in dezelfde uitvoering voor alle eenheden."],
      ["Brandwerende deuren waar nodig", "Voor de inkom van appartementen en gemeenschappelijke delen, met het attest van de fabrikant."],
      ["Plaatsing per verdieping", "Geplaatst, afgesteld en afgewerkt per verdieping of per fase."],
    ],
    options: ["Schuifdeur in de wand", "Glazen deur", "Andere afwerking per type", "Verdekte scharnieren", "Magneetslot"],
    needs: ["Grondplannen met de deuren per type", "Aantal eenheden per type", "Welke deuren brandwerend moeten zijn, volgens uw architect of veiligheidsadviseur", "Gewenste timing en fasering"],
  },
  segments: {
    "aannemers": { title: "Binnendeuren in onderaanneming voor aannemers en renovatiebedrijven" },
    "projectontwikkelaars": { title: "Binnendeuren en brandwerende deuren voor projectontwikkelaars" },
    "vastgoedinvesteerders": { title: "Binnendeuren vernieuwen voor vastgoedinvesteerders en verhuurders", h1: "Binnendeuren voor uw beleggingsvastgoed",
      meta: "Nieuwe binnendeuren voor huurwoningen en panden die u opwaardeert, met een deurenlijst en een vaste prijs per eenheid.",
      body: ["Nieuwe binnendeuren geven een woning snel een frissere uitstraling, zonder grote werken. Voor investeerders maken we per eenheid een deurenlijst en een vaste prijs.",
        "Zijn de kaders nog goed, dan volstaat soms het vervangen van de deurbladen. Dat bekijken we per pand."],
      points: ["Vaste prijs per eenheid", "Deurenlijst per pand", "Zelfde afwerking over meerdere panden", "Plaatsing tussen twee huurders"],
      faq: [["Kunnen enkel de deurbladen vervangen worden?", "Soms wel, als de kaders nog goed zijn en de maten kloppen. Dat beoordelen we bij het bezoek."]] },
    "vastgoedbeheerders-syndici": { title: "Deuren vervangen in gemeenschappelijke delen, offerte voor syndici" },
    "architecten": { title: "Binnendeuren in uw ontwerp: technische info en richtprijs" },
  },
};
