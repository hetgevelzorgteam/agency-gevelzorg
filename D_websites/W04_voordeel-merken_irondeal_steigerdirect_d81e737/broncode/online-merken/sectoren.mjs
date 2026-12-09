// Sectorpagina's van PunchSite (eigenaar 30 nov 2026: "doe wat je kan doen om bestellingen te gaan ontvangen").
// Teksten uit werving/sectorpaginas.md (sessie punch-instagram), prijzen nagekeken tegen PAKKETTEN en DIENSTEN.
// Geen telefoon, geen adres, geen streepjes, geen verzonnen klanten of beloften buiten de site.
import { kop, sectie, kaarten, band } from "./blokken.mjs";
import { showreel } from "./showreel.mjs";
import { LEVERTIJD } from "./bestel.mjs";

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
};

const zoWerktHet = `<p class="lead">U kiest uw pakket, beschrijft uw zaak en betaalt bij het bestellen. Wij bouwen uw site en sturen u een testversie. U hebt twee correctierondes. Na uw akkoord gaat uw site online. We werken met AI; een mens controleert alles voor u het krijgt.</p><p class="klein"><strong>${LEVERTIJD}</strong></p>`;

// De kop krijgt het bewegende voorbeeld van die sector op de achtergrond.
const sectorKop = (s) => kop(s.h1, s.intro, "Websites per sector").replace('<section class="paginakop">', '<section class="paginakop met-showreel">').replace('<div class="wrap">', showreel("", s.reel) + '<div class="wrap">');

export const sectorRoutes = () => Object.fromEntries(Object.entries(SECTOREN).map(([id, s]) => ["/websites/" + id, { title: s.title, description: s.description, body: `${sectorKop(s)}
${sectie("Wat u krijgt", kaarten(s.voordelen.map(([t, d]) => [t, d])))}
${sectie("Welk pakket past", `<p class="lead">${s.pakket}</p><p><a class="button" href="/bestellen?pakket=${s.knop[1]}">${s.knop[0]}</a></p>`)}
${sectie("Zo werkt het", zoWerktHet, "donker")}
${band("Klaar om te bestellen?", s.knop[0], "/bestellen?pakket=" + s.knop[1])}` }]));

// Kaartjes op /websites die naar de sectorpagina's leiden.
export const sectorKaarten = () => kaarten([["Bouw en renovatie", "Voor aannemers en bouwbedrijven.", "/websites/bouw"], ["Horeca", "Voor restaurants en cafés.", "/websites/horeca"], ["Kappers en schoonheid", "Voor kapsalons en schoonheidssalons.", "/websites/kappers"]], "Bekijk");
