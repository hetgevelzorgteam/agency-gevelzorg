// Gidsartikels van PunchSite (8 dec 2026, voor vindbaarheid). Eerlijk en nuttig: geen verzonnen cijfers, geen klanten,
// alleen prijzen en beloften die ook op de site staan. Geen telefoon, geen adres, geen streepjes.
import { kop, sectie, band, kaarten } from "./blokken.mjs";

const L = {
  prijs: '<a href="/websites/prijs">wat een website kost</a>',
  pakketten: '<a href="/websites">onze pakketten</a>',
  bestellen: '<a href="/bestellen">bestel online</a>',
  bouw: '<a href="/websites/bouw">bouwbedrijven</a>',
  horeca: '<a href="/websites/horeca">horeca</a>',
  kappers: '<a href="/websites/kappers">kappers</a>',
  zorg: '<a href="/websites/zorg">praktijken</a>',
  winkels: '<a href="/websites/winkels">winkels</a>',
  vrij: '<a href="/websites/vrije-beroepen">vrije beroepen</a>',
  auto: '<a href="/websites/auto-transport">garages en transport</a>',
  schoonheid: '<a href="/websites/schoonheid">schoonheidssalons</a>',
  ambacht: '<a href="/websites/ambacht">vaklui</a>',
  vragen: '<a href="/vragen">veelgestelde vragen</a>',
};

export const ARTIKELS = [
  {
    slug: "website-laten-maken-waar-op-letten",
    titel: "Website laten maken: waar moet u op letten?",
    description: "Een website laten maken als zelfstandige of kleine zaak? Deze punten helpen u kiezen: prijs, eigendom, teksten, gsm, vindbaarheid en wat u zelf aanlevert.",
    intro: "Een website laten maken lijkt eenvoudig tot u offertes naast elkaar legt. De ene vraagt een vast bedrag, de andere rekent per uur, een derde vraagt een maandelijks abonnement. Met deze punten weet u waar u op moet letten, wat u ook kiest.",
    secties: [
      ["Weet vooraf wat u betaalt", [
        "Vraag altijd een vaste prijs, met een duidelijke lijst van wat erin zit. Een prijs per uur kan oplopen zonder dat u het ziet aankomen, zeker als er onderweg wensen bijkomen. Een vaste prijs dwingt beide kanten om vooraf af te spreken wat er gemaakt wordt.",
        "Let ook op wat er niet in zit. Domeinnaam, hosting, onderhoud, fotografie en een webwinkel worden vaak apart aangerekend. Dat is niet erg, zolang u het vooraf weet. Bij PunchSite staat dat op de pagina over " + L.prijs + ".",
      ]],
      ["Zorg dat de website van u blijft", [
        "Uw domeinnaam en uw inhoud moeten van u zijn. Vraag na wie de domeinnaam registreert en op wiens naam. Stopt de samenwerking ooit, dan wilt u uw naam en uw teksten kunnen meenemen zonder discussie.",
        "Vraag ook of u na de oplevering zelf kleine dingen kunt laten aanpassen, en wat dat kost. Zo weet u of u later vastzit aan één partij.",
      ]],
      ["Teksten zijn minstens zo belangrijk als het ontwerp", [
        "Een mooie site zonder goede tekst verkoopt weinig. Bezoekers willen snel weten wat u doet, voor wie en waar, en hoe ze u bereiken. Kies een partij die ook de teksten schrijft, in gewone taal, met feiten die kloppen.",
        "Lever zelf de juiste informatie aan: wat u doet, wat u niet doet, uw werkgebied en wat u anders maakt. Hoe beter de uitleg, hoe sterker de tekst.",
      ]],
      ["De site moet goed werken op gsm", [
        "Veel mensen zoeken een zelfstandige of een zaak in de buurt op hun gsm. Een site die daar slecht leest, kost u bezoekers. Vraag om een testversie en bekijk ze zelf op uw gsm vóór alles online gaat.",
        "Kijk vooral of uw contactgegevens en het contactformulier meteen te vinden zijn, zonder te zoeken.",
      ]],
      ["Denk aan vindbaarheid, maar verwacht geen wonderen", [
        "Een site met duidelijke titels, goede teksten per dienst en een pagina per werkgebied wordt makkelijker gevonden. Niemand kan u wel een plaats in Google beloven. Wie dat toch doet, belooft iets wat hij niet in de hand heeft.",
      ]],
      ["Correctierondes en levertijd", [
        "Vraag hoeveel correctierondes inbegrepen zijn en hoe snel u een eerste voorbeeld krijgt. Bij PunchSite zijn twee correctierondes inbegrepen en krijgt u uw eerste voorbeeld binnen 2 werkdagen na uw betaling en uw gegevens, met spoed binnen 1 werkdag.",
      ]],
      ["Eenmalig of een abonnement?", [
        "Sommige partijen vragen een laag startbedrag en daarna een vast bedrag per maand. Andere rekenen één keer en laten hosting en domeinnaam apart lopen. Geen van beide is per definitie beter. Reken wel uit wat u na twee of drie jaar in totaal betaald hebt, en kijk wat er gebeurt met uw site als u het abonnement stopzet.",
        "Vraag ook wat u moet doen om later iets te laten aanpassen: een nieuwe dienst, andere openingsuren of nieuwe foto's. Hoe duidelijker dat vooraf geregeld is, hoe minder verrassingen achteraf.",
      ]],
      ["Wat u zelf aanlevert", [
        "Een goede website begint bij goede informatie. Zet vooraf op een rij wat u doet en wat u niet doet, voor welke klanten u werkt, in welk gebied, en wat klanten het vaakst vragen. Verzamel uw logo en een paar goede foto's van uw werk, uw zaak of uw team.",
        "Hoe vollediger dat pakket, hoe sneller het eerste voorbeeld klaar is en hoe minder correcties er nodig zijn. Bij PunchSite kunt u dat ook na de betaling aanvullen, via een formulier en de bevestigingsmail.",
      ]],
      ["Hoe verloopt de samenwerking?", [
        "Vraag hoe het proces eruitziet. Wanneer betaalt u, wanneer krijgt u iets te zien, hoeveel keer mag u wijzigingen vragen en wanneer gaat de site online? Een partij die dat helder kan uitleggen, heeft meestal ook een helder proces.",
        "Bij PunchSite betaalt u bij het bestellen, krijgt u daarna een eerste voorbeeld, hebt u twee correctierondes en gaat uw site online na uw akkoord. De antwoorden op de meeste vragen vindt u bij de " + L.vragen + ".",
      ]],
      ["Kort samengevat", [
        "Kies een vaste prijs, zorg dat domeinnaam en inhoud van u blijven, let op de teksten, test op gsm en wees kritisch bij beloftes over Google. Wilt u weten hoe dat bij ons werkt, bekijk dan " + L.pakketten + " of " + L.bestellen + ".",
        "Benieuwd wat er op een site voor uw sector hoort? Bekijk onze voorbeelden voor " + L.bouw + ", " + L.kappers + ", " + L.schoonheid + " en " + L.zorg + ".",
      ]],
    ],
  },
  {
    slug: "website-voor-een-zelfstandige-wat-moet-erop",
    titel: "Website voor een zelfstandige: wat moet erop?",
    description: "Wat moet er op de website van een zelfstandige staan? Een praktische lijst: wat u doet, voor wie, waar, contact, bewijs van uw werk en de wettelijke vermeldingen.",
    intro: "Een website voor een zelfstandige hoeft niet groot te zijn. Ze moet wel de vragen beantwoorden die een klant heeft voor hij u contacteert. Deze lijst helpt u bepalen wat er zeker op moet.",
    secties: [
      ["Wat u doet, in één zin", [
        "Bovenaan uw startpagina hoort een korte zin die zegt wat u doet en voor wie. Bijvoorbeeld: dakwerken voor particulieren en syndici. Een bezoeker die dat niet meteen ziet, klikt weg.",
        "Daaronder komen uw belangrijkste diensten, elk met een korte uitleg. Bied u veel verschillende diensten aan, dan verdient elke dienst een eigen pagina.",
      ]],
      ["Waar u werkt", [
        "Vermeld uw werkgebied: de gemeenten of de regio waar u klanten helpt. Zo weet een bezoeker meteen of u voor hem in aanmerking komt, en Google begrijpt beter voor welke zoekopdrachten u relevant bent. Een eigen pagina per regio kan helpen, zolang elke pagina iets eigens vertelt.",
      ]],
      ["Hoe klanten u bereiken", [
        "Maak contact zo makkelijk mogelijk: een duidelijk contactformulier, uw e-mailadres en eventueel uw openingsuren. Vraag in het formulier alleen wat u echt nodig hebt om te antwoorden. Elk extra verplicht veld doet mensen afhaken.",
      ]],
      ["Bewijs van uw werk", [
        "Klanten willen zien wat u kunt. Eigen foto's van uw werk zeggen meer dan algemene foto's van een fotobank. Hebt u nog weinig foto's, begin dan met wat u hebt en vul later aan.",
        "Gebruik alleen echte voorbeelden en echte reacties van klanten. Verzonnen getuigenissen schaden uw geloofwaardigheid.",
      ]],
      ["Wie u bent", [
        "Een korte pagina over u en uw zaak helpt. Mensen werken graag met iemand die ze een beetje kennen. Houd het eenvoudig: waarom u dit doet, hoe u werkt en wat klanten van u mogen verwachten.",
      ]],
      ["Wettelijke vermeldingen", [
        "Een Belgische onderneming vermeldt op haar website onder meer haar naam en haar ondernemingsnummer. Verwerkt uw site persoonsgegevens, bijvoorbeeld via een contactformulier, dan hoort er een privacyverklaring bij. Twijfelt u over wat voor uw zaak geldt, vraag het dan na bij uw boekhouder.",
      ]],
      ["Een duidelijke volgende stap op elke pagina", [
        "Elke pagina eindigt best met wat de bezoeker nu kan doen: een vraag stellen, een offerte vragen of langskomen. Een knop of link naar uw contactformulier volstaat. Laat bezoekers niet zelf zoeken hoe ze u bereiken.",
        "Houd die oproep eenvoudig en eerlijk. Beloof niet meer dan u kunt waarmaken, ook niet in een knop of een titel.",
      ]],
      ["Antwoord op de vragen die u vaak krijgt", [
        "Krijgt u telefonisch of per mail steeds dezelfde vragen? Zet de antwoorden op uw site. Dat bespaart u tijd en het helpt bezoekers die liever eerst zelf lezen. Denk aan vragen over uw werkgebied, hoe snel u kunt starten, hoe een offerte verloopt en wat een klant zelf moet voorzien.",
        "Een korte lijst met veelgestelde vragen helpt ook bij vindbaarheid, omdat mensen in Google vaak precies zulke vragen typen.",
      ]],
      ["Houd uw site actueel", [
        "Een site met verouderde openingsuren, diensten die u niet meer aanbiedt of een jaartal van lang geleden wekt weinig vertrouwen. Kijk uw site een paar keer per jaar na en laat aanpassen wat niet meer klopt.",
        "Spreek bij het laten maken af hoe u later kleine wijzigingen laat doen en wat dat kost. Dan blijft uw site even betrouwbaar als uw zaak.",
      ]],
      ["Hoeveel pagina's hebt u nodig?", [
        "Voor veel zelfstandigen volstaan vier pagina's: start, diensten, over ons en contact. Hebt u meerdere diensten of wilt u beter gevonden worden, dan zijn zeven tot twaalf pagina's een goede keuze. Bij PunchSite is dat het verschil tussen Basic (€175) en Professional (€219), telkens excl. btw.",
        "Per sector vindt u voorbeelden van wat er op een site hoort, bijvoorbeeld voor " + L.ambacht + ", " + L.vrij + " of " + L.winkels + ". Meer over de prijzen leest u op " + L.prijs + ". Vergelijk " + L.pakketten + " of " + L.bestellen + ".",
      ]],
    ],
  },
  {
    slug: "website-vindbaar-in-google-tips",
    titel: "Uw website goed vindbaar in Google: 7 tips",
    description: "Zeven praktische tips om de website van uw zaak beter vindbaar te maken in Google, zonder budget: titels, teksten per dienst, werkgebied, gsm, snelheid en uw Google Bedrijfsprofiel.",
    intro: "Beter gevonden worden in Google hoeft niet duur te zijn. Veel winst zit in basiswerk dat elke zaak zelf kan laten doen. Hier zijn zeven tips die werken zonder advertentiebudget. Een plaats in de zoekresultaten kan niemand garanderen, maar met deze basis geeft u uw site de beste kans.",
    secties: [
      ["1. Geef elke pagina een duidelijke titel", [
        "De titel van een pagina is wat mensen in Google zien. Zet erin wat u doet en waar, bijvoorbeeld uw dienst en uw regio, in plaats van alleen de naam van uw zaak. Elke pagina krijgt een eigen titel.",
        "Ook de korte beschrijving onder de titel telt. Die beslist mee of iemand op uw site klikt. Schrijf ze als een uitnodiging: wat vindt de bezoeker op die pagina en waarom is het de moeite?",
      ]],
      ["2. Eén pagina per dienst", [
        "Wie een specifieke dienst zoekt, landt het liefst op een pagina over precies die dienst. Een aparte pagina per dienst, met een eigen uitleg, maakt het voor Google duidelijker waarvoor u relevant bent.",
        "Leg op elke dienstpagina uit wat de dienst inhoudt, voor wie ze bedoeld is, hoe u te werk gaat en hoe iemand een prijs vraagt. Link vanuit die pagina naar uw contactformulier en naar verwante diensten.",
      ]],
      ["3. Schrijf voor mensen, niet voor zoekmachines", [
        "Herhaal geen zoekwoorden tot in het oneindige. Beantwoord de vragen die klanten echt stellen: wat doet u, hoe werkt het, wat kost het ongeveer, hoe snel kunt u starten. Teksten die helpen, worden beter gevonden.",
        "Gebruik de woorden die uw klanten zelf gebruiken. Een vakterm is voor u duidelijk, maar uw klant zoekt misschien op iets eenvoudigers.",
      ]],
      ["4. Vermeld uw werkgebied, maar kopieer geen pagina's", [
        "Een pagina per regio kan helpen, maar alleen als elke pagina iets eigens vertelt. Tien pagina's met dezelfde tekst en een andere gemeentenaam worden door Google eerder afgestraft dan beloond.",
      ]],
      ["5. Zorg dat uw site goed werkt op gsm", [
        "Google kijkt naar de gsm-versie van uw site. Leest die slecht of laadt ze traag, dan kost dat u plaatsen en bezoekers. Lees ook ons artikel over <a href=\"/gids/website-op-gsm\">waarom een slechte gsm-versie klanten kost</a>.",
      ]],
      ["6. Houd uw site snel", [
        "Grote foto's en overbodige scripts maken een site traag. Verklein foto's voor u ze op de site zet en laat alleen staan wat iets bijdraagt. Een snelle site is prettiger voor bezoekers en voor Google.",
        "Geef foto's ook een korte beschrijving van wat erop staat. Dat helpt mensen die een schermlezer gebruiken, en het vertelt Google waar de foto over gaat.",
      ]],
      ["7. Gebruik uw Google Bedrijfsprofiel", [
        "Uw gratis Google Bedrijfsprofiel verschijnt vaak bij zoekopdrachten in de buurt. Vul het volledig in, met uw diensten, openingsuren en foto's, en link naar uw website. Bij PunchSite kunnen we het voor u instellen als extra (€39 excl. btw).",
      ]],
      ["Wat u beter niet doet", [
        "Koop geen links of nepbeoordelingen en laat geen teksten kopiëren van andere sites. Google herkent dat steeds beter en het schaadt uw geloofwaardigheid bij echte klanten.",
        "Wees ook voorzichtig met wie u snelle resultaten belooft. Vindbaarheid bouwt u op met een goede site, goede teksten en tijd. Een advertentie kan sneller bezoekers brengen, maar dat is iets anders dan gevonden worden zonder te betalen.",
      ]],
      ["Meet wat het oplevert", [
        "Met de gratis Google Search Console ziet u op welke zoekopdrachten uw site verschijnt en hoe vaak erop geklikt wordt. Zo merkt u na een paar weken of uw aanpassingen effect hebben, en welke pagina's nog beter kunnen.",
      ]],
      ["Hoe PunchSite hierbij helpt", [
        "In Professional en Ultra zit een basis voor vindbaarheid: duidelijke titels, een goede opbouw en teksten per dienst. Wilt u per regio een eigen pagina, dan kan een SEO regiopagina erbij voor €19 per pagina, met een eigen tekst. Bekijk " + L.pakketten + " of de voorbeelden per sector, zoals " + L.bouw + " en " + L.horeca + ".",
        "Wat dat kost, leest u op " + L.prijs + ". Liever meteen starten? Dan " + L.bestellen + ".",
      ]],
    ],
  },
  {
    slug: "website-op-gsm",
    titel: "Website op gsm: waarom het klanten kost als het niet werkt",
    description: "Een website die slecht werkt op gsm kost klanten. Lees waar het meestal misloopt en hoe u uw eigen site in vijf minuten nakijkt.",
    intro: "Veel mensen zoeken een zaak in de buurt op hun gsm, vaak onderweg en met weinig geduld. Werkt uw site daar niet goed, dan kiezen ze de volgende in de lijst. Hier leest u waar het meestal misloopt en hoe u uw eigen site nakijkt.",
    secties: [
      ["Waar het meestal misloopt", [
        "Tekst die te klein is om te lezen, knoppen die te dicht bij elkaar staan, een menu dat niet opengaat of een pagina die opzij scrollt. Allemaal kleine dingen, maar samen genoeg om iemand te laten afhaken.",
        "Een andere klassieker: het contactformulier werkt op een computer, maar niet op gsm. Of uw contactgegevens staan pas helemaal onderaan, na lang scrollen.",
      ]],
      ["Wat een gsm-bezoeker wil", [
        "Wie u op gsm zoekt, wil meestal snel iets weten: wat u doet, waar u werkt, wanneer u open bent en hoe hij u contacteert. Zet die informatie bovenaan en maak ze groot genoeg om met één duim aan te klikken.",
        "Voor een " + L.horeca + "zaak zijn dat uw kaart en openingsuren, voor " + L.zorg + " de praktische info voor patiënten, voor " + L.auto + " uw diensten en werkgebied.",
      ]],
      ["Ook Google kijkt naar uw gsm-versie", [
        "Google beoordeelt uw site in de eerste plaats op hoe ze werkt op gsm. Een site die daar slecht werkt, heeft het moeilijker om gevonden te worden, ook voor wie op een computer zoekt.",
      ]],
      ["Kijk uw eigen site na in vijf minuten", [
        "Open uw site op uw eigen gsm en stel uzelf deze vragen. Ziet u bovenaan meteen wat u doet? Kunt u de tekst lezen zonder in te zoomen? Gaat het menu open? Vindt u uw contactgegevens zonder te zoeken? Werkt het formulier, en komt het bericht ook echt aan?",
        "Laat ook iemand anders het proberen, liefst iemand die uw site nog niet kent. Waar die persoon twijfelt, twijfelen uw klanten ook.",
      ]],
      ["Foto's en beeld op een klein scherm", [
        "Een brede foto die op een computer indrukwekkend is, wordt op gsm soms een smalle strook waarop niets te zien is. Kies foto's waarop het onderwerp ook in het midden goed zichtbaar is, en zet nooit belangrijke tekst in een afbeelding: die is op gsm vaak onleesbaar en Google kan ze niet lezen.",
      ]],
      ["Snelheid telt ook", [
        "Op gsm is het netwerk niet altijd snel. Grote foto's en zware bewegende elementen vertragen uw site. Verklein foto's en houd alleen wat iets toevoegt.",
      ]],
      ["Formulieren die op gsm werken", [
        "Een formulier op gsm moet kort zijn. Vraag alleen wat u echt nodig hebt, gebruik velden die groot genoeg zijn om met een duim aan te tikken, en zorg dat de gsm het juiste toetsenbord toont: cijfers voor een postcode, een e-mailtoetsenbord voor een e-mailadres.",
        "Na het versturen moet de bezoeker duidelijk zien dat zijn bericht goed is aangekomen. Een formulier dat niets laat merken, doet mensen twijfelen of het gelukt is.",
      ]],
      ["Knoppen en links die werken", [
        "Een knop moet groot genoeg zijn en voldoende ruimte rond zich hebben. Twee links vlak bij elkaar zorgen voor verkeerde klikken en ergernis. Laat een link naar uw e-mailadres meteen een nieuw bericht openen, zodat de bezoeker niets moet overtypen.",
      ]],
      ["Verbeteren zonder alles opnieuw te doen", [
        "Werkt uw huidige site slecht op gsm, dan is een volledig nieuwe site niet altijd nodig. Soms volstaat het om foto's te verkleinen, de belangrijkste informatie naar boven te halen en het formulier te vereenvoudigen. Is uw site oud en niet gebouwd voor gsm, dan is een nieuwe site meestal de snellere en goedkopere weg.",
      ]],
      ["Hoe PunchSite het aanpakt", [
        "Elke website van PunchSite werkt op gsm, in elk pakket. U krijgt eerst een testversie die u zelf op uw gsm en computer bekijkt, met twee correctierondes. Pas na uw akkoord gaat uw site online. Bekijk " + L.pakketten + ", lees " + L.prijs + " of " + L.bestellen + ".",
      ]],
    ],
  },
];

const woorden = (a) => [a.intro, ...a.secties.flatMap(([h, ps]) => [h, ...ps])].join(" ").replace(/<[^>]+>/g, " ").split(/\s+/).filter(Boolean).length;
export const aantalWoorden = woorden;

export const gidsRoutes = (b) => {
  const site = "https://" + b.domain;
  const routes = {};
  for (const a of ARTIKELS) {
    const lichaam = a.secties.map(([h, ps]) => `<h2>${h}</h2>${ps.map((p) => `<p>${p}</p>`).join("")}`).join("");
    const andere = ARTIKELS.filter((x) => x !== a).map((x) => `<li><a href="/gids/${x.slug}">${x.titel}</a></li>`).join("");
    routes["/gids/" + a.slug] = { title: `${a.titel} | PunchSite`, description: a.description,
      jsonld: { "@context": "https://schema.org", "@type": "Article", headline: a.titel, description: a.description, inLanguage: "nl-BE",
        mainEntityOfPage: `${site}/gids/${a.slug}`, author: { "@type": "Organization", name: b.name, url: site + "/" }, publisher: { "@type": "Organization", name: b.name, url: site + "/", logo: { "@type": "ImageObject", url: site + "/favicon.svg" } }, wordCount: woorden(a) },
      body: `${kop(a.titel, a.intro, "Gids")}<article class="sectie"><div class="wrap tekst">${lichaam}<h2>Lees ook</h2><ul>${andere}</ul></div></article>${band("Klaar voor uw eigen website?", "Bekijk de pakketten", "/websites")}` };
  }
  routes["/gids"] = { title: "Gids: een website voor uw zaak | PunchSite", description: "Praktische artikels voor zelfstandigen en kleine bedrijven over een website laten maken, wat erop moet, vindbaarheid in Google en werken op gsm.",
    body: `${kop("Gids", "Praktische uitleg voor zelfstandigen en kleine bedrijven die een website willen.")}${sectie("Artikels", kaarten(ARTIKELS.map((a) => [a.titel, a.description, "/gids/" + a.slug]), "Lees het artikel"))}${band("Liever meteen starten?", "Bestel online", "/bestellen")}` };
  return routes;
};
