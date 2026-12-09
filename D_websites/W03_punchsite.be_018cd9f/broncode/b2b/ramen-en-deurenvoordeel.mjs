// B2B-aanbod Ramen & Deuren Voordeel. Wordt door template/build.mjs samengevoegd met brands/ramen-en-deurenvoordeel.mjs.
// Gamma zoals in het merkbestand (pvc 76/88 mm, pvc met aluminium buitenkant, hef-schuifdeuren, voordeuren).
// Geen leverancier of profielmerk, geen prijzen, referenties of garanties.
export default {
  project: {
    title: "Ramen en deuren per wooneenheid", unit: "wooneenheid", units: "wooneenheden", dienst: "renovatieplaatsing",
    intro: "Per wooneenheid maken we een raamstaat: elk raam en elke deur met maat, type en afwerking. Daarop rust de prijs per eenheid.",
    perUnit: [
      ["Raamstaat per eenheid", "Elk raam en elke deur apart: afmetingen, opendraaiende delen, glas en kleur."],
      ["Eén profielsysteem", "PVC 76 of 88 mm, of pvc met aluminium buitenkant, gelijk over het hele project."],
      ["Ramen, schuifdeuren en buitendeuren", "Uit hetzelfde systeem, rechtstreeks uit de fabriek, zonder tussenhandel."],
      ["Opmeting op de werf", "Na de ruwbouw of de afbraak meten we elke opening op, zodat elk raam past."],
      ["Levering en plaatsing per fase", "Per bouwlaag of fase, afgestemd op uw werfplanning en de ploegen voor isolatie en afwerking."],
    ],
    options: ["Kleur buiten, wit binnen", "Driedubbel glas", "Aluminium buitenkant", "Hef-schuifdeur", "Voordeur met zijlicht"],
    needs: ["Gevelplannen of een raamstaat", "Aantal eenheden per type", "Gewenst profielsysteem, als dat al vastligt", "Gewenste timing en fasering"],
  },
  segments: {
    "aannemers": { title: "PVC-ramen en deuren voor aannemers en renovatiebedrijven" },
    "projectontwikkelaars": { title: "Ramen en deuren voor projectontwikkelaars, per bouwlaag of fase" },
    "vastgoedinvesteerders": { title: "Ramen vervangen voor vastgoedinvesteerders en verhuurders", h1: "Ramen en deuren voor uw beleggingsvastgoed",
      meta: "Nieuwe pvc-ramen en deuren voor huurwoningen en panden die u opwaardeert, met een raamstaat en een vaste prijs per woning.",
      body: ["Nieuwe ramen verbeteren comfort en isolatie van een woning. Voor investeerders maken we per woning een raamstaat en een vaste prijs, zodat u vooraf weet waar u aan toe bent.",
        "Hebt u meerdere panden, dan plannen we ze na elkaar, met hetzelfde profielsysteem."],
      points: ["Vaste prijs per woning", "Raamstaat per pand", "Eén profielsysteem voor al uw panden", "Planning per pand of per fase"],
      faq: [["Kunnen de ramen vervangen worden terwijl er huurders wonen?", "Ja, met goede afspraken. We plannen per woning en spreken vooraf de toegang en de werkdagen af."]] },
    "vastgoedbeheerders-syndici": { title: "Ramen vervangen in appartementsgebouwen, offerte voor syndici" },
    "architecten": { title: "Ramen en deuren in uw ontwerp: technische info en richtprijs" },
  },
};
