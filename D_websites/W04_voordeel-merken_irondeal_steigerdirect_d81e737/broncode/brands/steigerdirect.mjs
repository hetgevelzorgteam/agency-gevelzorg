// SteigerDirect — verkoop van steigerpakketten (eigenaar 28 nov 2026): stalen en aluminium kadersteiger,
// rozetsteiger en rolsteiger, in pakketten van 100, 200, 500 en 1000 m².
// Prijzen (eigenaar 28 nov 2026, tweede ronde): standaardprijzen excl. btw per 100 m², lineair doorgerekend.
// Staal €2.400, aluminium €6.200, rozet €3.395 per 100 m². Grotere afname: scherpere prijs per e-mail.
// Marktonderzoek: docs/steigerprijzen-2026-11-28.md in de agency.
const eur = (n) => "€ " + n.toLocaleString("nl-BE");
const per100 = (p) => [1, 2, 5, 10].map((f) => eur(p * f));
const sizes = (type, prices = []) => [
  [`${type} 100 m²`, "Startpakket voor één woning of een kleinere gevel.", prices[0]],
  [`${type} 200 m²`, "Voor grotere woningen of twee werven tegelijk.", prices[1]],
  [`${type} 500 m²`, "Voor aannemers met meerdere lopende werven.", prices[2]],
  [`${type} 1000 m²`, "Voor bouwbedrijven, appartementsprojecten en verhuurders.", prices[3]],
];
const PRICE_NOTE = "Standaardprijzen exclusief 21% btw. Bij grotere afname maken we graag een scherpere prijs: vraag ze per e-mail. Levering en exacte samenstelling bevestigen we in de offerte.";
const parts = "kaders, vloeren, leuningen, diagonalen, voetplaten en kantplanken";
export default {
  icon: "steiger", wordmark: ["Steiger","Direct"], layout: "shop", quote: {"title":"Offerte of bestelling","h1":"Offerte of bestelling","intro":"Kies uw pakket en geef de leveradres-postcode door. U krijgt snel een bevestiging met prijs, samenstelling en leverdatum. Grotere afname? Vermeld het aantal, dan maken we een scherpere prijs.","submit":"Offerte- of bestelaanvraag verzenden","extra":"<label>Pakket<select name=\"pakketgrootte\"><option>100 m²</option><option>200 m²</option><option>500 m²</option><option>1000 m²</option><option>Rolsteiger 4 m</option><option>Rolsteiger 6 m</option><option>Rolsteiger 8 m</option><option>Rolsteiger 10 m</option><option>Rolsteiger 12 m</option><option>Op maat / weet ik nog niet</option></select></label><label>Aantal pakketten<input name=\"aantal\" type=\"number\" min=\"1\" value=\"1\"></label><label>Postcode leveradres<input name=\"leverpostcode\" type=\"text\"></label><label>Gewenste leverdatum<input name=\"leverdatum\" type=\"date\"></label><label>Bedrijfsnaam (optioneel)<input name=\"bedrijf\" type=\"text\"></label><label>Btw-nummer (optioneel)<input name=\"btw\" type=\"text\"></label>"}, aboutPoints: ["Nieuw materiaal in complete pakketten","Duidelijke standaardprijzen, scherper bij grotere afname","Levering op uw werf of in uw magazijn","Advies van mensen die zelf met steigers werken","Voor aannemers, dakwerkers, schilders, verhuurders en particulieren"], logoStyle: "industrial", id: "steigerdirect", name: "SteigerDirect", domain: "steigerdirect.be", mark: "S", short: "Steigerpakketten",
  tagline: "Steigerpakketten kopen, rechtstreeks geleverd.", color: "#b4531a", tint: "#f8ede4", live: true,
  phone: "+32470987076", phoneLabel: "0470 98 70 76", email: "info@steigerdirect.be",
  servicesLabel: "Steigerpakketten", selectLabel: "Pakket", includesHeading: "Wat zit er in een pakket", secondaryCta: "Voor aannemers en verhuurders",
  description: "SteigerDirect verkoopt complete steigerpakketten: stalen en aluminium kadersteigers, rozetsteigers en rolsteigers, van 100 tot 1000 m², rechtstreeks geleverd.",
  homeTitle: "Steigerpakketten kopen | Kadersteiger, rozetsteiger, rolsteiger | SteigerDirect",
  homeDescription: "Steiger kopen? Complete pakketten van 100, 200, 500 en 1000 m² in staal of aluminium: kadersteiger, rozetsteiger en rolsteiger. Rolsteigers vanaf € 865, kadersteiger 100 m² vanaf € 2.400 excl. btw.",
  eyebrow: "Kadersteiger · rozetsteiger · rolsteiger", h1: "Steigerpakketten kopen, rechtstreeks geleverd",
  intro: "Koop uw eigen steiger in plaats van te huren. SteigerDirect levert complete pakketten van 100 tot 1000 m², in staal of aluminium, met alles wat u nodig hebt om veilig op te bouwen.",
  usps: ["Complete pakketten, 100 tot 1000 m²", "Staal of aluminium", "Rolsteigers per werkhoogte", "Levering in heel België"],
  servicesHeading: "Kies uw steigerpakket",
  // Foto's van de leverancier (eigenaar 28 nov 2026): naam van de leverancier weggesneden, eigen bijschriften.
  galleryLabel: "Steigers in beeld", galleryPath: "steigers-in-beeld", galleryHeading: "Uit ons magazijn en op de werf",
  galleryDescription: "Foto's en voorbeeldopstellingen van stalen en aluminium gevelsteigers en rolsteigers, met afmetingen.",
  galleryIntro: "Van compacte rolsteiger tot gevelsteiger van honderden vierkante meter: hier ziet u wat u krijgt, met voorbeeldopstellingen en afmetingen zodat u snel het juiste pakket kiest.",
  storyLine: "Twijfelt u welk pakket bij uw gevels past? Stuur de afmetingen door, wij rekenen het voor u uit.",
  photos: [{"src":"magazijn-voorraad.webp","alt":"Voorraad gevelsteigerkaders, klaar voor levering"},{"src":"levering-vrachtwagen.webp","alt":"Levering per vrachtwagen, rechtstreeks op de werf"},{"src":"magazijn-pakketten.webp","alt":"Steigerpakketten gestapeld op ons terrein"},{"src":"compleet-pakket.webp","alt":"Compleet pakket: kaders, vloeren en buizen"},{"src":"kaders-gestapeld.webp","alt":"Gegalvaniseerde kaders, gestapeld per pakket"},{"src":"kaders-detail.webp","alt":"Gegalvaniseerde gevelsteigerkaders"},{"src":"levering-aanhangwagen.webp","alt":"Pakket geladen op aanhangwagen"},{"src":"vloeren-antislip.webp","alt":"Steigervloeren met antislipdek"},{"src":"vloer-luik.webp","alt":"Steigervloer met doorgangsluik"},{"src":"alu-vloeren.webp","alt":"Aluminium vloeren met geperforeerd dek"},{"src":"vloeren-luik-stapel.webp","alt":"Vloeren met luik, gestapeld"},{"src":"houten-planken.webp","alt":"Houten steigerplanken met beschermlaag"},{"src":"kantplanken.webp","alt":"Kantplanken, klaar voor levering"},{"src":"koppelingen.webp","alt":"Koppelingen en klemmen in grote aantallen"},{"src":"draaikoppelingen.webp","alt":"Draaikoppelingen, detail"},{"src":"voetplaten.webp","alt":"Voetplaten en spindels in transportrek"},{"src":"voetspindels.webp","alt":"Verstelbare voetspindels"},{"src":"leuningen-buizen.webp","alt":"Leuningen en buizen op voorraad"},{"src":"diagonalen.webp","alt":"Diagonalen, gestapeld per pakket"},{"src":"kaders-pallets.webp","alt":"Kaders en leuningen op pallets"},{"src":"rekken-kaders.webp","alt":"Rekken vol steigerkaders"},{"src":"kaders-rij.webp","alt":"Kaders in rij, klaar om te laden"},{"src":"steiger-werf.webp","alt":"Gevelsteiger op de werf: stevig, veilig en snel opgebouwd"},{"src":"steiger-pakketten.webp","alt":"Steigerpakketten klaar voor levering: kaders, vloeren en buizen"},{"src":"rolsteiger-8m.webp","alt":"Rolsteiger met werkhoogte ±8,3 m en stabilisatoren"},{"src":"gevelsteiger-104m2.webp","alt":"Voorbeeldopstelling stalen gevelsteiger: 8,3 × 12,5 m ≈ 104 m²"},{"src":"gevelsteiger-180m2.webp","alt":"Voorbeeldopstelling stalen gevelsteiger: 10,3 × 17,5 m ≈ 180 m²"},{"src":"gevelsteiger-47m2.webp","alt":"Voorbeeldopstelling stalen gevelsteiger: 6,3 × 7,5 m ≈ 47 m²"},{"src":"alu-gevelsteiger-149m2.webp","alt":"Voorbeeldopstelling aluminium gevelsteiger: 8,3 × 18 m ≈ 149 m²"},{"src":"alu-gevelsteiger-204m2.webp","alt":"Voorbeeldopstelling aluminium gevelsteiger: 8,3 × 24,6 m ≈ 204 m²"},{"src":"alu-gevelsteiger-216m2.webp","alt":"Voorbeeldopstelling aluminium gevelsteiger: 10,3 × 21 m ≈ 216 m²"},{"src":"rolsteiger-6m-a.webp","alt":"Rolsteiger met werkhoogte ±6,3 m"},{"src":"rolsteiger-10m.webp","alt":"Rolsteiger met werkhoogte ±10,3 m"},{"src":"rolsteiger-12m.webp","alt":"Rolsteiger met werkhoogte ±12,2 m"}],
  privateHeading: "Eigen steiger voor uw renovatie", privateText: "Plant u een grote renovatie of werkt u regelmatig aan gevel of dak? Een eigen steiger is dan vaak voordeliger dan telkens huren. We helpen u het juiste pakket te kiezen.",
  b2bHeading: "Voor aannemers, dakwerkers en verhuurders", b2bText: "Bouwbedrijven, dakwerkers, gevelbedrijven en verhuurders kopen bij SteigerDirect steiger per pakket, en breiden uit wanneer het werk groeit.",
  b2bWhy: ["Pakketten van 100 tot 1000 m²", "Uitbreidbaar met losse onderdelen", "Prijs per pakket op aanvraag", "Levering op werf of magazijn"],
  steps: [["Aanvraag", "Kies type en grootte, of beschrijf uw werven en gevelhoogtes."], ["Advies", "We bekijken welk pakket en welke samenstelling past bij uw werk."], ["Offerte", "U krijgt een prijs per pakket, met samenstelling en levertermijn."], ["Levering", "Na akkoord leveren we op uw werf of in uw magazijn."]],
  regionIntro: (r) => `SteigerDirect levert steigerpakketten in ${r.name}, onder meer in ${r.towns.slice(0, 5).join(", ")}.`,
  b2bRegion: (r) => `Bent u aannemer, dakwerker of verhuurder in ${r.name}? We leveren pakketten op uw werf of in uw magazijn.`,
  services: [
    { slug: "stalen-kadersteiger", title: "Stalen kadersteiger", image: "gevelsteiger-104m2.webp", imageAlt: "Voorbeeldopstelling: 8,3 × 12,5 m ≈ 104 m²", seoTitle: "Stalen kadersteiger kopen per pakket", short: "Robuust en voordelig, de klassieker voor gevelwerk.",
      body: ["De stalen kadersteiger is de klassieke gevelsteiger: robuust, snel op te bouwen en geschikt voor de meeste gevel-, voeg- en schilderwerken.", `Een pakket bevat de nodige ${parts}, afgestemd op de gekozen oppervlakte.`],
      packages: sizes("Stalen kadersteiger", per100(2400)), priceNote: PRICE_NOTE, packagesHeading: "Pakketten stalen kadersteiger",
      includes: ["Kaders en vloeren", "Leuningen en kantplanken", "Diagonalen en voetplaten", "Samenstelling per pakket op aanvraag"],
      faq: [["Wat kost een stalen kadersteiger?", "€ 2.400 excl. btw per 100 m²: 200 m² € 4.800, 500 m² € 12.000 en 1000 m² € 24.000. Bij grotere afname maken we per e-mail een scherpere prijs."], ["Kan ik later uitbreiden?", "Ja, met losse onderdelen of een extra pakket."]] },
    { slug: "aluminium-kadersteiger", title: "Aluminium kadersteiger", image: "alu-gevelsteiger-149m2.webp", imageAlt: "Voorbeeldopstelling: 8,3 × 18 m ≈ 149 m²", seoTitle: "Aluminium kadersteiger kopen per pakket", short: "Lichter, sneller verplaatst en roestvrij.",
      body: ["Een aluminium kadersteiger is lichter dan staal. Dat maakt transport en opbouw sneller, ideaal voor wie vaak van werf wisselt.", `Een pakket bevat de nodige ${parts}, afgestemd op de gekozen oppervlakte.`],
      packages: sizes("Aluminium kadersteiger", per100(6200)), priceNote: PRICE_NOTE, packagesHeading: "Pakketten aluminium kadersteiger",
      includes: ["Lichte aluminium kaders", "Vloeren, leuningen en kantplanken", "Diagonalen en voetplaten", "Samenstelling per pakket op aanvraag"] },
    { slug: "rozetsteiger", title: "Rozetsteiger", seoTitle: "Rozetsteiger (modulaire steiger) kopen per pakket", short: "Modulair, voor complexe gevels en grotere projecten.",
      body: ["De rozetsteiger is een modulaire steiger met knooppunten in alle richtingen. Hij past rond hoeken, erkers en onregelmatige gevels en is geschikt voor grotere projecten.", "Een pakket bevat staanders, liggers, diagonalen, vloeren en toebehoren, afgestemd op de gekozen oppervlakte."],
      packages: sizes("Rozetsteiger", per100(3395)), priceNote: PRICE_NOTE, packagesHeading: "Pakketten rozetsteiger",
      includes: ["Staanders met rozetten", "Liggers en diagonalen", "Vloeren en randbeveiliging", "Samenstelling per pakket op aanvraag"] },
    { slug: "rolsteiger", title: "Rolsteiger", image: "rolsteiger-8m.webp", imageAlt: "Rolsteiger met werkhoogte ±8,3 m", seoTitle: "Rolsteiger kopen", short: "Verplaatsbaar, voor binnenwerk en kortere klussen.",
      body: ["Een rolsteiger is ideaal voor binnenwerk, plafonds en kortere klussen buiten. Hij verplaatst makkelijk en staat snel klaar.", "U kiest de rolsteiger per werkhoogte. Meerdere stuks voor een grotere ploeg kan uiteraard ook."],
      packages: [[4, "€ 865"], [6, "€ 1.050"], [8, "€ 1.770"], [10, "€ 1.980"], [12, "€ 3.430"]].map(([h, p]) => [`Rolsteiger werkhoogte ${h} m`, h <= 6 ? "Voor binnenwerk, plafonds en lage gevels." : h <= 8 ? "Voor gevels en dakgoten van gewone woningen." : "Voor hogere gevels en grotere gebouwen.", p]), priceNote: PRICE_NOTE, packagesHeading: "Rolsteigers per werkhoogte",
      includes: ["Frames en vloeren", "Zwenkwielen met rem", "Stabilisatoren", "Samenstelling per werkhoogte op aanvraag"] },
  ],
  b2b: {
    "aannemers": { h1: "Steigerpakketten voor aannemers", meta: "Koop uw eigen steiger per pakket: stalen of aluminium kadersteiger, rozetsteiger en rolsteiger.",
      body: ["Huurt u vaak steigers? Met een eigen pakket bent u flexibel en vaak voordeliger uit op termijn.", "We adviseren welk type en welke oppervlakte past bij uw werven."],
      points: ["Pakketten van 100 tot 1000 m²", "Uitbreidbaar", "Levering op werf of magazijn"] },
    "projectontwikkelaars": { h1: "Steigers voor bouwprojecten", meta: "Grote steigerpakketten voor projecten en bouwbedrijven.",
      body: ["Voor grotere projecten leveren we pakketten tot 1000 m² en meer, in kadersteiger of rozetsteiger."],
      points: ["Grote pakketten", "Rozetsteiger voor complexe gevels", "Prijs per project op aanvraag"] },
    "vastgoedbeheerders-syndici": { h1: "Steigers voor beheerders en verhuurders", meta: "Steigerpakketten voor vastgoedbeheerders en steigerverhuurders.",
      body: ["Voor beheerders met eigen onderhoudsploegen of voor wie zelf steigers verhuurt, leveren we pakketten die u kunt uitbreiden naarmate de vraag groeit."],
      points: ["Pakketten op maat van uw park", "Uitbreidbaar met losse onderdelen"] },
    "architecten": { h1: "Steigerinfo voor architecten", meta: "Technische informatie over kadersteiger, rozetsteiger en rolsteiger.",
      body: ["Op aanvraag geven we de technische fiches en de samenstelling van onze pakketten."],
      points: ["Technische fiches op aanvraag", "Advies over type steiger per gevel"] },
  },
  faq: [["Verkopen jullie ook aan particulieren?", "Ja, voor grote renovaties of wie regelmatig aan gevel of dak werkt."], ["Wat zit er in een pakket?", `De nodige ${parts}, afgestemd op de oppervlakte. U krijgt de exacte samenstelling bij de offerte.`], ["Kan ik een pakket uitbreiden?", "Ja, met losse onderdelen of een extra pakket."], ["Leveren jullie in heel België?", "We leveren in onze werkregio's en daarbuiten op aanvraag."]],
  articles: [
    { slug: "kadersteiger-of-rozetsteiger", title: "Kadersteiger of rozetsteiger: welke kiest u?", meta: "De verschillen tussen kadersteiger en rozetsteiger in gebruik, flexibiliteit en prijs.",
      sections: [[null, ["Een kadersteiger is eenvoudig en snel op te bouwen langs rechte gevels. Een rozetsteiger is modulair en past ook rond hoeken, erkers en onregelmatige vormen."]],
        ["Wanneer welke?", ["Voor de meeste woningen en rechte gevels volstaat een kadersteiger. Voor complexe gevels en grote projecten is een rozetsteiger vaak efficiënter."]]] },
    { slug: "staal-of-aluminium-steiger", title: "Stalen of aluminium steiger?", meta: "Staal of aluminium: gewicht, prijs en levensduur vergeleken.",
      sections: [[null, ["Staal is robuust en voordeliger in aankoop. Aluminium is lichter, wat transport en opbouw sneller maakt, en roest niet."]],
        ["Wat kiest u?", ["Wisselt u vaak van werf of bouwt u met weinig mensen op, dan loont aluminium. Staat de steiger lang op één plaats, dan is staal vaak de voordeligste keuze."]]] },
  ],
  about: ["SteigerDirect verkoopt complete steigerpakketten, binnen dezelfde familie als GevelZorg en de Voordeel-merken.", "Binnen onze groep werken we zelf met steigers op gevelwerven. We helpen u kiezen wat u echt nodig hebt, zonder overbodige onderdelen."],
};
