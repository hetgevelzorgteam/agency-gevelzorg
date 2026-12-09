// Sectorpagina's van PunchSite (eigenaar 30 nov 2026: "doe wat je kan doen om bestellingen te gaan ontvangen").
// Teksten uit werving/sectorpaginas.md (sessie punch-instagram), prijzen nagekeken tegen PAKKETTEN en DIENSTEN.
// Geen telefoon, geen adres, geen streepjes, geen verzonnen klanten of beloften buiten de site.
import { kop, sectie, kaarten, band } from "./blokken.mjs";
import { showreel } from "./showreel.mjs";
import { LEVERTIJD } from "./bestel.mjs";
import { voorbeeldenVoor, galerij } from "./voorbeeldsites.mjs";

export const SECTOREN = {
  bouw: {
    title: "Website voor aannemers en bouwbedrijven vanaf €175 | PunchSite",
    description: "Een duidelijke website voor uw bouwbedrijf, met uw eigen realisaties. Vaste prijs vooraf, bestel online.",
    h1: "Een website voor uw bouwbedrijf",
    intro: "Opdrachtgevers willen snel zien wat u doet en waar u werkt. PunchSite maakt een duidelijke site met uw diensten, uw eigen foto's van werven en realisaties, en een contactformulier. U kiest een pakket, betaalt bij het bestellen en wij gaan aan de slag.",
    voordelen: [["Uw werk in beeld", "Uw eigen foto's van realisaties, per dienst geordend."], ["Werkt op gsm", "Ook op de werf ziet een klant meteen hoe hij u bereikt."], ["Vaste prijs vooraf", "U weet wat u betaalt, zonder verrassingen."], ["Van u", "Uw domeinnaam en uw inhoud blijven van u."]],
    pakket: "Werkt u in één vak, dan volstaat <strong>Basic</strong> (€175, 4 pagina's). Biedt u meerdere diensten aan, zoals renovatie, gevelwerk en dakwerk, kies dan <strong>Professional</strong> (€219, 7 tot 12 pagina's met een basis voor vindbaarheid). Wilt u per regio een eigen pagina, dan kan er een <strong>SEO regiopagina</strong> bij voor €19 per pagina. Alle prijzen excl. btw.",
    knop: ["Kies uw pakket en bestel online", "professional"],
    reel: ["Voorbeeld Dakwerken", "Bouwbedrijf Voorbeeld"],
  },
  horeca: {
    title: "Website voor restaurants, cafés en horeca vanaf €175 | PunchSite",
    description: "Uw zaak, uw kaart en uw openingsuren overzichtelijk op één plek. Vaste prijs vooraf, bestel online.",
    h1: "Een website voor uw horecazaak",
    intro: "Gasten kijken eerst online: wat staat er op de kaart, wanneer bent u open, hoe ziet het eruit? PunchSite zet uw zaak, uw kaart en uw openingsuren overzichtelijk op één plek, met uw eigen foto's en een contactformulier. U kiest een pakket, betaalt bij het bestellen en wij gaan aan de slag.",
    voordelen: [["Kaart en openingsuren op één plek", "Gasten vinden het meteen."], ["Uw sfeer in beeld", "Met uw eigen foto's van zaak en gerechten."], ["Werkt op gsm", "Daar kijken gasten onderweg."], ["Teksten in gewone taal", "Met alleen feiten die kloppen."]],
    pakket: "Een café of kleine zaak start met <strong>Basic</strong> (€175, 4 pagina's). Hebt u een uitgebreide kaart, zalen of feesten om voor te stellen, kies dan <strong>Professional</strong> (€219, 7 tot 12 pagina's). Alle prijzen excl. btw. Online reserveren en een webwinkel zitten niet in de pakketten.",
    knop: ["Kies uw pakket en bestel online", "basic"],
    reel: ["Restaurant Voorbeeld", "Winkel Voorbeeld"],
  },
  kappers: {
    title: "Website voor kappers en schoonheidssalons vanaf €175 | PunchSite",
    description: "Uw salon online in uw eigen stijl, met uw kleuren, foto's en behandelingen. Vaste prijs vooraf, bestel online.",
    h1: "Uw salon online, in uw eigen stijl",
    intro: "Klanten willen weten wat u doet, wat het kost en hoe ze u bereiken. PunchSite maakt een site in uw kleuren, met uw foto's, uw behandelingen en prijzen op een rij en een contactformulier. U kiest een pakket, betaalt bij het bestellen en wij gaan aan de slag.",
    voordelen: [["Uw stijl", "Uw kleuren en uw foto's, zodat de site voelt als uw salon."], ["Behandelingen en prijzen duidelijk", "Klanten vinden alles in één oogopslag."], ["Werkt op elke gsm", "Daar zoeken de meeste klanten."], ["Twee correctierondes", "U bekijkt de testversie en wij passen aan."]],
    // Film €49 bij elk pakket (eigenaar 29 nov); de tekst noemde nog de oude prijs.
    pakket: "Voor de meeste salons is <strong>Basic</strong> genoeg (€175, 4 pagina's: start, behandelingen en prijzen, over ons, contact). Wilt u meer opvallen, dan geeft <strong>Ultra</strong> (€299) 3D animatie gratis, en kan er bij elk pakket een bewegende film met uw naam, kleuren en foto's bij voor €49. Alle prijzen excl. btw.",
    knop: ["Bestel uw website online", "basic"],
    reel: ["Kapsalon Voorbeeld", "Huisartsen Voorbeeld"],
  },
  // Eigenaar 8 dec 2026: zes sectoren extra voor vindbaarheid (elk eigen tekst, geen kopie met een andere naam).
  zorg: {
    kort: "Zorg en praktijken",
    title: "Website voor dokters, kinesisten en praktijken vanaf €175 | PunchSite",
    description: "Een rustige, duidelijke website voor uw praktijk: wie u bent, wat u doet en hoe patiënten u bereiken. Vaste prijs, bestel online.",
    h1: "Een website voor uw praktijk",
    intro: "Patiënten zoeken eerst praktische dingen: waar zit u, wanneer bent u bereikbaar en hoe maken ze een afspraak? PunchSite zet dat overzichtelijk en rustig op een rij, met uw eigen foto's en een contactformulier.",
    voordelen: [["Praktische info vooraan", "Bereikbaarheid, afspraken en wat patiënten moeten meebrengen, meteen te vinden."], ["Rustig en betrouwbaar", "Een sobere opmaak in uw kleuren, zonder schreeuwerige reclame."], ["Teksten zonder beloftes", "We schrijven wat u doet, in gewone taal, zonder resultaten te beloven."], ["Werkt op gsm", "Ook een patiënt in de wachtzaal vindt alles terug."]],
    pakket: "Een praktijk met één of twee zorgverleners start met <strong>Basic</strong> (€175, 4 pagina's). Een groepspraktijk met meerdere disciplines en een pagina per zorgverlener kiest <strong>Professional</strong> (€219, 7 tot 12 pagina's). Alle prijzen excl. btw. Online afspraken boeken zit niet in de pakketten; een link naar uw bestaande afsprakensysteem kan wel.",
    knop: ["Kies uw pakket en bestel online", "basic"],
    reel: ["Huisartsen Voorbeeld"],
  },
  winkels: {
    kort: "Winkels",
    title: "Website voor winkels en boetieks vanaf €175 | PunchSite",
    description: "Laat klanten online zien wat u verkoopt, wanneer u open bent en waarom ze bij u moeten binnenstappen. Vaste prijs, bestel online.",
    h1: "Een website voor uw winkel",
    intro: "Wie een winkel zoekt, wil weten wat u verkoopt, wanneer u open bent en of het de verplaatsing waard is. PunchSite maakt een site die uw winkel toont zoals hij is, met uw foto's, uw assortiment en uw openingsuren.",
    voordelen: [["Uw assortiment in beeld", "Uw eigen foto's, per soort product geordend."], ["Openingsuren op één plek", "Ook uw uitzonderlijke sluitingsdagen, makkelijk te vinden."], ["Waarom bij u", "We schrijven wat uw winkel anders maakt: advies, merken, sfeer."], ["Werkt op gsm", "Daar zoeken de meeste mensen een winkel in de buurt."]],
    pakket: "Een kleine winkel start met <strong>Basic</strong> (€175, 4 pagina's). Hebt u veel productgroepen of merken om voor te stellen, kies dan <strong>Professional</strong> (€219, 7 tot 12 pagina's). Alle prijzen excl. btw. Een webwinkel met online betalen voor uw klanten zit niet in de pakketten.",
    knop: ["Kies uw pakket en bestel online", "basic"],
    reel: ["Winkel Voorbeeld"],
  },
  "vrije-beroepen": {
    kort: "Vrije beroepen",
    title: "Website voor boekhouders, advocaten en architecten vanaf €175 | PunchSite",
    description: "Een professionele website voor uw kantoor: uw diensten, uw werkwijze en hoe een klant u contacteert. Vaste prijs, bestel online.",
    h1: "Een website voor uw kantoor",
    intro: "Een klant kiest een boekhouder, advocaat of architect op vertrouwen. PunchSite maakt een site die uitlegt wat u doet, voor wie en hoe u werkt, helder en zonder vakjargon, met een contactformulier.",
    voordelen: [["Uw diensten helder uitgelegd", "Per dienst een duidelijke uitleg, in de taal van uw klant."], ["Uw werkwijze", "Wat een klant kan verwachten, van eerste gesprek tot opvolging."], ["Professionele uitstraling", "Een sobere opmaak die past bij uw kantoor."], ["Van u", "Uw domeinnaam en uw inhoud blijven van u."]],
    pakket: "Een kantoor met een paar diensten start met <strong>Basic</strong> (€175, 4 pagina's). Biedt u veel verschillende diensten aan of wilt u een pagina per medewerker, kies dan <strong>Professional</strong> (€219, 7 tot 12 pagina's met een basis voor vindbaarheid). Alle prijzen excl. btw.",
    knop: ["Kies uw pakket en bestel online", "professional"],
    reel: ["Bouwbedrijf Voorbeeld", "Huisartsen Voorbeeld"],
  },
  "auto-transport": {
    kort: "Auto en transport",
    title: "Website voor garages, taxi's en transportbedrijven vanaf €175 | PunchSite",
    description: "Uw garage of transportbedrijf duidelijk online: diensten, werkgebied en een contactformulier voor een prijsvraag. Vaste prijs, bestel online.",
    h1: "Een website voor uw garage of transportbedrijf",
    intro: "Klanten willen snel weten of u hun wagen kunt herstellen, of u in hun regio rijdt en hoe ze een prijs vragen. PunchSite zet uw diensten, uw werkgebied en een contactformulier overzichtelijk op één plek.",
    voordelen: [["Diensten op een rij", "Onderhoud, herstellingen, banden of vervoer: elk met een korte uitleg."], ["Uw werkgebied", "Waar u werkt of rijdt, zodat klanten meteen weten of u hen helpt."], ["Prijsvraag via het formulier", "Klanten sturen hun vraag rechtstreeks naar uw mailbox."], ["Werkt op gsm", "Ook voor wie langs de weg staat en snel iemand zoekt."]],
    pakket: "Een garage of eenmanszaak in transport start met <strong>Basic</strong> (€175, 4 pagina's). Hebt u veel diensten of meerdere vestigingen, kies dan <strong>Professional</strong> (€219, 7 tot 12 pagina's). Wilt u per regio een eigen pagina, dan kan er een <strong>SEO regiopagina</strong> bij voor €19 per pagina. Alle prijzen excl. btw.",
    knop: ["Kies uw pakket en bestel online", "basic"],
    reel: ["Bouwbedrijf Voorbeeld", "Winkel Voorbeeld"],
  },
  schoonheid: {
    kort: "Schoonheid en welzijn",
    title: "Website voor schoonheidssalons, nagelstudio's en massage vanaf €175 | PunchSite",
    description: "Uw salon of praktijk voor welzijn online: behandelingen, prijzen en sfeer in uw eigen stijl. Vaste prijs, bestel online.",
    h1: "Een website voor uw schoonheidssalon",
    intro: "Wie een behandeling zoekt, wil weten wat u aanbiedt, wat het kost en hoe het bij u voelt. PunchSite maakt een site in uw kleuren, met uw behandelingen en prijzen duidelijk op een rij en een contactformulier.",
    voordelen: [["Behandelingen en prijzen", "Overzichtelijk per soort behandeling, zonder kleine lettertjes."], ["Uw sfeer", "Uw kleuren en uw foto's, zodat de site voelt als uw salon."], ["Teksten in gewone taal", "Zonder beloftes over resultaten die we niet kunnen waarmaken."], ["Twee correctierondes", "U bekijkt de testversie en wij passen aan."]],
    pakket: "Voor de meeste salons is <strong>Basic</strong> genoeg (€175, 4 pagina's). Wilt u meer opvallen, dan geeft <strong>Ultra</strong> (€299) 3D animatie gratis, en kan er bij elk pakket een bewegende film met uw naam, kleuren en foto's bij voor €49. Alle prijzen excl. btw. Online boeken zit niet in de pakketten; een link naar uw bestaande boekingssysteem kan wel.",
    knop: ["Bestel uw website online", "basic"],
    reel: ["Kapsalon Voorbeeld"],
  },
  ambacht: {
    kort: "Ambacht en techniek",
    title: "Website voor schrijnwerkers, loodgieters en elektriciens vanaf €175 | PunchSite",
    description: "Uw vakmanschap online: uw werk, uw werkgebied en een formulier voor een offertevraag. Vaste prijs, bestel online.",
    h1: "Een website voor uw vak",
    intro: "Een klant wil zien dat u uw vak kent en dat u in zijn buurt werkt. PunchSite maakt een site met uw eigen foto's van afgewerkte opdrachten, uw diensten, uw werkgebied en een formulier voor een offertevraag.",
    voordelen: [["Uw vakwerk in beeld", "Foto's van uw eigen opdrachten, per soort werk."], ["Offertevraag via het formulier", "Met de vragen die u nodig hebt om een prijs te maken."], ["Uw werkgebied", "Duidelijk waar u werkt, zodat u geen tijd verliest."], ["Vaste prijs vooraf", "U weet wat u betaalt, zonder verrassingen."]],
    pakket: "Een vakman die één ding doet, start met <strong>Basic</strong> (€175, 4 pagina's). Doet u verschillende soorten werken, kies dan <strong>Professional</strong> (€219, 7 tot 12 pagina's met een basis voor vindbaarheid). Een <strong>SEO regiopagina</strong> per gemeente waar u werkt kost €19 per pagina. Alle prijzen excl. btw.",
    knop: ["Kies uw pakket en bestel online", "professional"],
    reel: ["Voorbeeld Dakwerken", "Bouwbedrijf Voorbeeld"],
  },
};
// Korte namen voor de eerste drie (voor de lijst met andere sectoren).
SECTOREN.bouw.kort = "Bouw en renovatie";
SECTOREN.horeca.kort = "Horeca";
SECTOREN.kappers.kort = "Kappers";

const zoWerktHet = `<p class="lead">U kiest uw pakket, beschrijft uw zaak en betaalt bij het bestellen. Wij bouwen uw site en sturen u een testversie. U hebt twee correctierondes. Na uw akkoord gaat uw site online. We werken met AI; een mens controleert alles voor u het krijgt.</p><p class="klein"><strong>${LEVERTIJD}</strong></p>`;

// De kop krijgt het bewegende voorbeeld van die sector op de achtergrond.
const sectorKop = (s) => kop(s.h1, s.intro, "Websites per sector").replace('<section class="paginakop">', '<section class="paginakop met-showreel">').replace('<div class="wrap">', showreel("", s.reel) + '<div class="wrap">');

export const sectorRoutes = () => Object.fromEntries(Object.entries(SECTOREN).map(([id, s]) => ["/websites/" + id, { title: s.title, description: s.description, body: `${sectorKop(s)}
${sectie("Wat u krijgt", kaarten(s.voordelen.map(([t, d]) => [t, d])))}
${voorbeeldenVoor(id).length ? sectie("Voorbeelden voor uw sector", galerij(voorbeeldenVoor(id), false) + '<p class="vb-meer"><a class="button tweede" href="/voorbeelden">Alle voorbeelden</a></p>') : ""}
${sectie("Welk pakket past", `<p class="lead">${s.pakket}</p><p><a class="button" href="/bestellen?pakket=${s.knop[1]}">${s.knop[0]}</a></p>`)}
${sectie("Zo werkt het", zoWerktHet, "donker")}
${sectie("Andere sectoren", andereSectoren(id))}
${band("Klaar om te bestellen?", s.knop[0], "/bestellen?pakket=" + s.knop[1])}` }]));

// Interne links: elke sectorpagina wijst naar de andere sectoren, de prijzen en de pakketten.
const andereSectoren = (huidig) => `<p class="lead">${Object.entries(SECTOREN).filter(([id]) => id !== huidig).map(([id, s]) => `<a href="/websites/${id}">${s.kort}</a>`).join(" · ")}</p><p>Benieuwd wat het kost? Lees <a href="/websites/prijs">wat een website laten maken kost in 2026</a> of bekijk <a href="/websites">alle pakketten</a>. Praktische tips leest u in onze <a href="/gids">gids</a>.</p>`;

// Kaartjes op /websites die naar de sectorpagina's leiden.
const KAART = { bouw: "Voor aannemers en bouwbedrijven.", horeca: "Voor restaurants en cafés.", kappers: "Voor kapsalons.", zorg: "Voor dokters, kinesisten en praktijken.", winkels: "Voor winkels en boetieks.", "vrije-beroepen": "Voor boekhouders, advocaten en architecten.", "auto-transport": "Voor garages, taxi's en transport.", schoonheid: "Voor schoonheidssalons en massage.", ambacht: "Voor schrijnwerkers, loodgieters en elektriciens." };
export const sectorKaarten = () => kaarten(Object.entries(SECTOREN).map(([id, s]) => [s.kort, KAART[id], "/websites/" + id]), "Bekijk");

// Eigenaar 8 dec 2026: eerlijke prijzenpagina met de echte prijzen van de site (geen prijzen van anderen, geen beloftes).
export const prijsRoute = (b, PAKKETTEN, DIENSTEN) => {
  const p = Object.fromEntries(PAKKETTEN.map((x) => [x.id, x]));
  const d = Object.fromEntries(DIENSTEN.map((x) => [x.id, x]));
  const film = PAKKETTEN.find((x) => x.id === "basic").extra.find(([, , id]) => id === "film")[1];
  const drieD = PAKKETTEN.find((x) => x.id === "basic").extra.find(([, , id]) => id === "3d")[1];
  return { "/websites/prijs": { title: "Wat kost een website laten maken in 2026? | PunchSite", description: `Wat kost een website laten maken in 2026? Bij PunchSite vanaf €${p.basic.prijs} excl. btw, met vaste prijs vooraf. Eerlijke uitleg over wat erin zit en wat niet.`, body: `${kop("Wat kost een website laten maken in 2026?", "Eerlijke uitleg, met onze echte prijzen. Alle bedragen zijn excl. btw.", "Prijzen")}
${sectie("Onze prijzen", `<p class="lead">Bij PunchSite betaalt u een vaste prijs, vooraf bekend: <strong>Basic €${p.basic.prijs}</strong> (${p.basic.paginas}), <strong>Professional €${p.professional.prijs}</strong> (${p.professional.paginas}) en <strong>Ultra €${p.ultra.prijs}</strong> (${p.ultra.paginas}). Daar komt 21% btw bij.</p><p>In elk pakket: teksten voor elke pagina, een contactformulier, een site die werkt op gsm en twee correctierondes. Professional en Ultra hebben ook een basis voor vindbaarheid. In Ultra zit 3D animatie gratis.</p><p><a class="button" href="/websites">Bekijk de pakketten</a></p>`)}
${sectie("Wat de prijs bepaalt", kaarten([["Aantal pagina's", "Meer pagina's betekent meer tekst en meer werk. Daarom verschillen de pakketten vooral in het aantal pagina's."], ["Extra's", `Een bewegende film (€${film}), 3D animatie (€${drieD}), spoed (€${d.spoed.prijs}), Google Bedrijfsprofiel (€${d.gbp.prijs}), een extra taal (€${d.taal.prijs}), een extra pagina (€${d.pagina.prijs}) of een SEO regiopagina (€${d.regio.prijs}).`], ["Wat u zelf aanlevert", "Uw logo, foto's en uitleg over uw zaak. Hoe vollediger, hoe sneller uw eerste voorbeeld klaar is."], ["Wat er niet in zit", "Een webwinkel, fotografie en onderhoud. Domeinnaam en hosting spreken we apart af."]]))}
${sectie("Waarom zo betaalbaar?", `<p class="lead">We werken met AI voor het eerste ontwerp en de eerste teksten. Een mens controleert alles vóór u het krijgt. Zo blijft de prijs laag, zonder dat u het zelf moet doen.</p><p class="klein"><strong>${LEVERTIJD}</strong></p>`, "donker")}
${sectie("Websites per sector", sectorKaarten())}
${band("Weet u welk pakket u wilt?", "Bestel online", "/bestellen")}` } };
};
