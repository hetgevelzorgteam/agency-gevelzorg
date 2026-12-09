// IronDeal (internationaal handelskantoor, Engels, irondeal.eu) en PunchSite (websites en teksten).
// Namen gekozen door de eigenaar op 28 november 2026.
// Na aankoop van domein en mailbox past u alleen dit blok aan (zie README.md):
//   mailboxKlaar: true            -> de site toont en gebruikt info@<domein>
//   legal.entity + enterpriseNumber -> ondernemingsgegevens op de site
//   live: true                    -> Google mag de site tonen (alleen als de twee hierboven ingevuld zijn)
import irondeal from "./irondeal.mjs";
import { lijst, kaarten, stappen, sectie, vragen, band, kop, veld, formulierPagina } from "./blokken.mjs";
import { film, STAPPEN } from "./film.mjs";
import { bestelPagina, bedanktPagina, voorwaardenPagina, prijslijst, adsVragen, LEVERTIJD } from "./bestel.mjs";
import { showreel } from "./showreel.mjs";
import { sectorRoutes, sectorKaarten, prijsRoute } from "./sectoren.mjs";
import { metSeo } from "./seo.mjs";
import { gidsRoutes } from "./gids.mjs";
import { voorbeeldRoutes, galerij, VOORBEELDEN, AANTAL } from "./voorbeeldsites.mjs";
// Bewegende voorbeeldsites achter een sectie (eigenaar 29 nov 2026); de inhoud blijft bovenop.
const metShowreel = (html) => html.replace('<section class="sectie ', '<section class="sectie met-showreel ').replace('<div class="wrap">', showreel("licht") + '<div class="wrap">');

export const INSTELLINGEN = {
  // Eigenaar 30 nov 2026: handelsnaam van de eenmanszaak, geen "Gevelzorg bv". Nooit een adres online.
  irondeal: { domain: "irondeal.eu", mailboxKlaar: true, live: true, legal: { tradeName: "IronDeal", entity: "Brecht De Lille (eenmanszaak)", entityEn: "Brecht De Lille (sole proprietorship, Belgium)", enterpriseNumber: "BE 0799.832.009", address: "" } },
  // Eigenaar 29 nov 2026: nooit adressen online. address blijft leeg.
  // Eigenaar 30 nov 2026: handelsnaam van een eenmanszaak (KBO), geen "Gevelzorg bv". Nooit een adres online.
  punchsite: { domain: "punchsite.be", mailboxKlaar: true, live: true, legal: { tradeName: "PunchSite", entity: "Brecht De Lille (eenmanszaak)", enterpriseNumber: "BE 0799.832.009", address: "" } },
};

// Bestaand contactpunt zolang de eigen mailbox er niet is.
export const TIJDELIJK = { email: "info@gevelzorg.be", phone: "+32470987076", phoneLabel: "0470 98 70 76", phoneLabelInternationaal: "+32 470 98 70 76" };

// Pakketten en prijzen van de eigenaar, 29 november 2026. Bedragen zonder btw.
export const PAKKETTEN = [
  { id: "basic", naam: "Basic", paginas: "4 pagina's", prijs: 175,
    inbegrepen: ["4 pagina's met teksten", "Contactformulier", "Werkt op gsm", "Twee correctierondes"], extra: [["3D animatie", 50, "3d"], ["Bewegende film", 49, "film"]] },
  { id: "professional", naam: "Professional", paginas: "7 tot 12 pagina's", prijs: 219,
    inbegrepen: ["7 tot 12 pagina's met teksten", "Contactformulier", "Werkt op gsm", "Basis voor vindbaarheid", "Twee correctierondes"], extra: [["3D animatie", 50, "3d"], ["Bewegende film", 49, "film"]] },
  { id: "ultra", naam: "Ultra", paginas: "tot 35 pagina's", prijs: 299, top: true,
    inbegrepen: ["Tot 35 pagina's met teksten", "3D animatie gratis", "Contactformulier", "Werkt op gsm", "Basis voor vindbaarheid", "Twee correctierondes"], extra: [["Bewegende film zoals de onze, met uw naam, kleuren en foto's", 49, "film"]] },
];
// Bij elk pakket te kiezen (eigenaar, 29 november 2026). Bedragen zonder btw.
export const DIENSTEN = [
  { id: "ads", naam: "Google Ads optimalisatie", prijs: 179, per: "eenmalig" },
  { id: "regio", naam: "Extra SEO regiopagina", prijs: 19, per: "per pagina", perStuk: true },
  // Eigenaar 29 nov 2026 (later op de dag): extra's bij elk pakket.
  { id: "spoed", naam: "Spoed: eerste voorbeeld binnen 1 werkdag", prijs: 39, per: "eenmalig" },
  { id: "gbp", naam: "Google Bedrijfsprofiel instellen", prijs: 39, per: "eenmalig" },
  { id: "taal", naam: "Extra taal", prijs: 49, per: "per taal" },
  { id: "pagina", naam: "Extra pagina", prijs: 19, per: "per pagina", aantal: true },
];
export const PRIJZEN = [175, 219, 299, 50, 49, 179, 19, 39];
const euro = (n) => "€" + n;
const [ADS, REGIO] = DIENSTEN;

const ONLINE = [["basic", "Basic (4 pagina's)"], ["professional", "Professional (7 tot 12 pagina's)"], ["ultra", "Ultra (tot 35 pagina's)"], ["teksten", "Teksten"], ["google-ads", "Google Ads optimalisatie"], ["regio", "SEO regiopagina's"], ["seo", "SEO instellingen"]];
const EXTRAS = [["extra_3d", "3D animatie"], ["extra_film", "Bewegende film"], ["extra_ads", `Google Ads optimalisatie (${euro(ADS.prijs)} eenmalig)`], ["extra_seo", "SEO instellingen"]];
const extraVelden = `<fieldset class="extras"><legend>Extra's</legend>${EXTRAS.map(([n, t]) => `<label><input type="checkbox" name="${n}" value="Ja"> ${t}</label>`).join("")}</fieldset>
${adsVragen()}
<label>Extra SEO regiopagina's (${euro(REGIO.prijs)} per pagina): welke regio's?<input name="seo_regios" maxlength="150" placeholder="bv. Gent, Aalst, Dendermonde"></label>`;

const kiesKnop = (b, p) => b.bestellen
  ? `<a class="button" href="/bestellen?pakket=${p.id}">Bestel ${p.naam}</a><a class="eerst" href="/aanvraag?dienst=${p.id}">Liever eerst een voorstel</a>`
  : `<a class="button" href="/aanvraag?dienst=${p.id}">Kies ${p.naam}</a>`;
const pakketKaarten = (b) => `<div class="pakketten">${PAKKETTEN.map((p) => `<div class="pakket${p.top ? " top" : ""}">${p.top ? '<span class="lint">Meest compleet</span>' : ""}<h3>${p.naam}</h3><p class="aantal">${p.paginas}</p><p class="prijs"><strong>${euro(p.prijs)}</strong> <span>excl. btw</span></p>${lijst(p.inbegrepen)}${p.extra.map(([t, n, soort]) => `<p class="meer"><b>Extra voor ${euro(n)}</b><br>${t}${soort === "film" && b.film ? '<br><a href="/websites#film">Bekijk zo\'n film</a>' : ""}</p>`).join("")}<div class="erbij"><b>Bij te kiezen</b>${DIENSTEN.map((d) => `<p><span>${d.naam}</span><strong>${euro(d.prijs)} <small>${d.per}</small></strong></p>`).join("")}</div>${kiesKnop(b, p)}</div>`).join("")}</div>`;

// Lopende band onder de film (knal); de inhoud staat er twee keer in zodat hij naadloos rondloopt.
const bandItems = [...PAKKETTEN.map((p) => `${p.naam} ${euro(p.prijs)}`), "3D animatie", "Bewegende film", `Google Ads ${euro(ADS.prijs)}`, `Regiopagina ${euro(REGIO.prijs)}`, "Teksten"].map((t) => `<span>${t}</span>`).join("");
const lopendeBand = `<div class="k-bandvak" aria-hidden="true"><div class="k-band"><div>${bandItems}${bandItems}</div></div></div>`;

// Draaiende 3D voorstelling van wat de 3D animatie kan zijn; puur met CSS.
const demo3d = `<div class="demo3d" aria-hidden="true"><div class="draai">${["voor", "rechts", "achter", "links"].map((z) => `<div class="vlak ${z}"><i></i><b></b><b></b><span></span><span></span><span></span></div>`).join("")}</div><div class="vloer"></div></div>`;

const punchsite = {
  // Eigenaar 30 nov 2026: geen telefoonnummer tonen, contact via mail (zoals IronDeal).
  id: "punchsite", name: "PunchSite", thema: "punch", geenTelefoon: true,
  // Eigenaar 30 nov 2026 ("Ja, start Meta-test"): Meta-pixel, alleen na toestemming (meting.js).
  metaPixel: "3789101751245581",
  // Eigenaar 8 dec 2026: Vercel Web Analytics, zonder cookies (geen toestemming nodig).
  webAnalytics: true,
  // Gestructureerde gegevens voor Google (merken.mjs pages() vult ze aan per pagina).
  seo: true, color: "#12102b",
  // Film online na akkoord van de eigenaar (29 nov 2026).
  film: true,
  // Zonder stem: de eigenaar vond de AI-stem niet goed (29 nov 2026). Met stem: true komt de geluidsknop terug.
  stem: false,
  // Drukkere versie met opening en meer beweging, online na akkoord van de eigenaar (29 nov 2026).
  // Terug naar de rustige versie: knal: false (die is ook bewaard als git-tag punchsite-film-v1).
  knal: true,
  // Online bestellen staat aan sinds het akkoord van de eigenaar (29 nov 2026, "zet alles active").
  // Online betalen werkt zodra MOLLIE_API_KEY in Vercel staat; tot dan stuurt de zaak een betaalverzoek en start pas na betaling.
  bestellen: true,
  // Eigenaar 8 dec 2026: veel meer voorbeeldsites op punchsite.be.
  voorbeeldsites: true,
  description:"PunchSite maakt websites en teksten voor zelfstandigen en kleine bedrijven, met vooraf een duidelijk voorstel.",
  tagline: "Websites en teksten die raak zijn.",
  logo: `<span class="logo-a">Punch</span><span class="logo-b">Site</span>`,
  icon: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#12102b"/><path d="M37 6 14 36h15l-4 22 25-32H34z" fill="#ff4f6d"/></svg>`,
  nav: [["/websites", "Websites"], ["/teksten", "Teksten"], ["/werkwijze", "Werkwijze"], ["/voorbeelden", "Voorbeelden"], ["/vragen", "Vragen"]],
  knop: ["/aanvraag", "Vraag een voorstel"],
  voetnoot: "Voor zelfstandigen en kleine bedrijven.",
  prijslijst: (b) => prijslijst(b, PAKKETTEN, DIENSTEN),
  pages(b) {
    const stap = [["Intake", "U vertelt wat u doet en wat de site moet opleveren."], ["Voorstel", "Wat we maken, wat u aanlevert, wat het kost en wanneer het klaar is."], ["Testversie", "U bekijkt alles op uw gsm en computer. Twee correctierondes zijn inbegrepen."], ["Oplevering", "Na uw akkoord en de afgesproken betaling zetten we de site online."]];
    const bestelRoutes = b.bestellen ? {
      "/bestellen": { title: "Bestel uw website online | PunchSite", description: "Kies uw websitepakket en betaal veilig online.", body: bestelPagina(b, PAKKETTEN, DIENSTEN) },
      "/bedankt": { title: "Bedankt voor uw bestelling | PunchSite", description: "Bevestiging van uw bestelling bij PunchSite.", body: bedanktPagina(b) },
      "/voorwaarden": { title: "Voorwaarden | PunchSite", description: "Voorwaarden voor online bestellingen bij PunchSite.", body: voorwaardenPagina(b) },
    } : {};
    const alle = {
      ...bestelRoutes,
      // Eigenaar 30 nov 2026: landingspagina's per sector voor Google, werving en advertenties.
      ...sectorRoutes(),
      ...prijsRoute(b, PAKKETTEN, DIENSTEN),
      // 8 dec 2026: gidsartikels voor vindbaarheid.
      ...gidsRoutes(b),
      ...voorbeeldRoutes(),
      "/": { title: "Website laten maken vanaf €175 | PunchSite", description: "PunchSite maakt websites en teksten voor zelfstandigen en kleine bedrijven in België. Vaste prijs vooraf, betalen bij het bestellen, eerste voorbeeld binnen 2 werkdagen.", body: `
${b.film ? film(b) : `<section class="hero"><div class="wrap"><p class="eyebrow">${this.tagline}</p><h1>Uw website en teksten, klaar om te gebruiken</h1>
<p class="lead">Voor zelfstandigen en kleine bedrijven. U krijgt vooraf een duidelijk voorstel: wat we maken, wat u aanlevert, wat het kost en wanneer het klaar is.</p>
<div class="ctas"><a class="button" href="/aanvraag">Vraag een voorstel</a><a class="button tweede" href="/websites">Bekijk de pakketten</a></div></div></section>`}
${b.knal ? lopendeBand : ""}
${(b.knal ? metShowreel : (h) => h)(sectie("Pakketten", pakketKaarten(b) + `<p class="klein">${LEVERTIJD}</p><p class="klein">Extra's en voorwaarden staan bij <a href="/websites">de pakketten</a>.</p>`))}
${sectie(AANTAL + " voorbeeldsites", `<p class="lead">Zo kan uw site eruitzien. Elk voorbeeld is een volledige, bewegende site: klik erop en kijk rond.</p>${galerij(VOORBEELDEN.filter((v) => ["kapsalon", "hotel", "aannemer", "nagelstudio", "garage", "bistro"].includes(v.slug)), false)}<p class="vb-meer"><a class="button" href="/voorbeelden">Bekijk alle ${AANTAL} voorbeelden</a></p>`)}
${sectie("Meer dan een website", kaarten([["Google Ads optimalisatie", `We stellen uw advertentiecampagne scherp. ${euro(ADS.prijs)} eenmalig.`, "/websites#extras"], ["SEO regiopagina's", `Een eigen pagina per regio waar u werkt. ${euro(REGIO.prijs)} per pagina.`, "/websites#extras"], ["SEO instellingen", "We zetten uw site klaar voor zoekmachines. Prijs in uw voorstel.", "/websites#extras"], ["Teksten", "Websiteteksten, advertentieteksten of een offertesjabloon.", "/teksten"]]))}
${b.film ? sectie("Zeven stappen, u beslist mee", `<ol class="rol">${STAPPEN.map(([t, u]) => `<li><strong>${t}</strong><span>${u}</span></li>`).join("")}</ol><p class="klein">Twee correctierondes zijn inbegrepen. Online na uw akkoord en de afgesproken betaling.</p>`, "donker rol-sectie") : sectie("Zo verloopt het", stappen(stap), "donker")}
${sectie("Eerlijk over AI", "<p class=\"lead\">We werken met AI. Een mens controleert uw website en teksten vóór u ze krijgt.</p>")}
${band("Klaar voor een site die raak is?", "Vraag een voorstel", "/aanvraag")}` },
      "/websites": { title: "Website laten maken: pakketten vanaf €175 | PunchSite", description: "Drie websitepakketten voor zelfstandigen en kleine bedrijven: Basic €175, Professional €219 en Ultra €299 excl. btw. Vaste prijs vooraf, bestel online.", body: `${kop("Websites vanaf €175", "Drie pakketten met een vaste prijs. U weet vooraf wat u krijgt.")}${sectie("Websites per sector", sectorKaarten())}${sectie("Kies uw pakket", pakketKaarten(b) + `<p class="klein"><strong>${LEVERTIJD}</strong></p><p class="klein">Alle prijzen zijn excl. btw. Niet inbegrepen: webwinkel, fotografie en onderhoud. Domeinnaam en hosting staan apart in uw voorstel.</p>`)}
${b.film ? `<div id="film">${sectie("Zo'n bewegende film", `<p class="film-prijs"><strong>${euro(49)}</strong>extra bij elk pakket, excl. btw. Een film zoals deze, met uw naam, kleuren en foto's.</p>${film(b, { demo: true })}<p style="text-align:center;margin-top:24px"><a class="button" href="${b.bestellen ? "/bestellen?pakket=ultra&amp;extra=film" : "/aanvraag?dienst=ultra"}">Ik wil zo'n film</a></p>`)}</div>` : ""}
${sectie("3D animatie", `<div class="twee"><div><p class="lead">Beeld dat draait en diepte geeft, zodat bezoekers blijven kijken. Gratis in Ultra, als extra voor ${euro(50)} bij Basic en Professional.</p><a class="button" href="/aanvraag?dienst=ultra">Vraag uw voorstel</a></div>${demo3d}</div>`, "donker")}
<div id="extras">${sectie("Extra's bij elk pakket", kaarten([[`Google Ads optimalisatie: ${euro(ADS.prijs)} eenmalig`, "We kijken uw campagne na en stellen zoekwoorden en advertenties scherp. We vragen u vooraf uw maandbudget, wat u wilt promoten, in welke regio en wat uw doel is. Uw advertentiebudget betaalt u zelf aan Google."], [`Extra SEO regiopagina: ${euro(REGIO.prijs)} per pagina`, "Een eigen pagina voor een regio waar u werkt, met inhoud over uw werk daar. U kiest zelf hoeveel en welke regio's. Een plaats in de zoekresultaten kan niemand beloven."], ["SEO instellingen", "Paginatitels, omschrijvingen, structuur, sitemap en aanmelding bij Google Search Console. Prijs in uw voorstel."]]) + (b.bestellen ? `<p><a class="button" href="/bestellen?extra=ads">Bestel bij uw pakket</a> <a class="button tweede" href="/aanvraag?dienst=google-ads">Alleen een extra aanvragen</a></p>` : `<p><a class="button" href="/aanvraag?dienst=google-ads">Vraag Google Ads aan</a> <a class="button tweede" href="/aanvraag?dienst=regio">Vraag regiopagina's aan</a></p>`))}</div>${band("Niet zeker welk pakket past?", "Vraag het ons", "/aanvraag")}` },
      "/teksten": { title: "Teksten laten schrijven | PunchSite", description: "Websiteteksten, advertentieteksten en offertesjablonen in gewone taal.", body: `${kop("Teksten", "In gewone taal, met alleen feiten die kloppen.")}${sectie("Wat u kunt vragen", kaarten([["Websiteteksten", "Per pagina, afgestemd op wat uw klant wil weten."], ["Advertentieteksten", "Korte teksten voor zoek en sociale media."], ["Offertesjabloon", "Een duidelijk document dat u zelf kunt invullen."]]) + "<p class=\"klein\">We verzinnen geen klantenreacties, cijfers of referenties.</p>")}${band("Hebt u teksten nodig?", "Vraag een voorstel", "/aanvraag?dienst=teksten")}` },
      "/werkwijze": { title: "Zo werkt het: van bestelling tot online | PunchSite", description: "Van bestelling tot online: u betaalt bij het bestellen, krijgt een voorbeeld, twee correctierondes en daarna gaat uw website online.", body: `${kop("Werkwijze", "Vier stappen, zonder verrassingen.")}${sectie("Van vraag tot oplevering", stappen(stap))}${sectie("Afspraken", lijst(["Uw domeinnaam en uw inhoud blijven van u", "We gebruiken alleen foto's en gegevens die u mag gebruiken", "Wijzigingen buiten het voorstel spreken we eerst af"]))}${band("Starten?", "Vraag een voorstel", "/aanvraag")}` },
      "/voorbeelden": { title: "Voorbeelden van websites per sector | PunchSite", description: `${AANTAL} voorbeeldsites voor kappers, horeca, bouw, zorg, winkels en meer. Zo kan uw website eruitzien, vanaf €175 excl. btw.`, body: `${kop("Voorbeelden", "Zo kan uw website eruitzien. Kies een sector en klik op een voorbeeld om rond te kijken.", "Voorbeeldsites")}${sectie(AANTAL + " voorbeeldsites", galerij() + '<p class="klein">Dit zijn voorbeelden, geen klantenprojecten. Prijzen en teksten zijn bedacht om te tonen wat mogelijk is. Uw site krijgt uw eigen naam, kleuren, teksten en foto\'s.</p>')}${sectie("Eigen merken", `<div class="grid"><a class="card" href="https://www.gevelzorg.be" rel="noopener"><h3>GevelZorg</h3><p>Eigen merk. Gevelwerken.</p><span class="pijl">Open de site</span></a><a class="card" href="https://ramen-en-deurenvoordeel.vercel.app" rel="noopener"><h3>Ramen &amp; Deuren Voordeel</h3><p>Eigen merk.</p><span class="pijl">Open de site</span></a></div>`)}${band("Een stijl gevonden die u bevalt?", "Bestel online", "/bestellen")}` },
      "/vragen": { title: "Veelgestelde vragen over een website laten maken | PunchSite", description: "Wat kost een website, van wie is ze, gebruiken jullie AI en doen jullie onderhoud? Korte antwoorden van PunchSite.", body: `${kop("Veelgestelde vragen", "Kort en duidelijk.")}${sectie("Goed om te weten", vragen([["Wat kost een website?", `Basic ${euro(175)}, Professional ${euro(219)} en Ultra ${euro(299)}, telkens excl. btw. Extra's staan bij de pakketten. Meer uitleg leest u op <a href="/websites/prijs">wat een website kost</a>.`], ["Wat kost Google Ads optimalisatie?", `${euro(ADS.prijs)} eenmalig, excl. btw. Uw advertentiebudget komt daar niet bij in: dat betaalt u zelf aan Google.`], ["Wat is een SEO regiopagina?", `Een extra pagina over uw werk in een bepaalde regio. Ze kost ${euro(REGIO.prijs)} per pagina, excl. btw.`], ["Van wie is de website?", "Uw domeinnaam en uw inhoud blijven van u."],["Gebruiken jullie AI?", "Ja. Een mens controleert het resultaat vóór u het krijgt."], ["Doen jullie onderhoud?", "Onderhoud zit niet standaard in de pakketten. Vraag het in uw aanvraag."], ["Hoe snel is mijn website klaar?", "Uw eerste voorbeeld krijgt u binnen 2 werkdagen na uw betaling en uw gegevens, met spoed binnen 1 werkdag. Wanneer de site online staat, hangt af van de correcties en uw akkoord."], ["Hoe betaal ik?", "Online bij het bestellen, veilig via Mollie, bijvoorbeeld met Bancontact of uw kaart."], ["Wat moet ik zelf aanleveren?", "Uw logo, foto's en uitleg over uw zaak. Dat kan ook na de betaling, via het formulier dat u dan krijgt."], ["Doen jullie boekhouding?", "Nee."]]))}<p class="klein" style="text-align:center">Meer uitleg vindt u in onze <a href="/gids">gids</a>.</p>${band("Nog een vraag?", "Stel ze hier", "/aanvraag")}` },
      "/aanvraag": { title: "Vraag een voorstel | PunchSite", description: "Vraag vrijblijvend een voorstel voor uw website of teksten.", body: formulierPagina(b, "Vraag een voorstel", "Vertel kort wat u nodig hebt. U zit nergens aan vast.", { soort: "Voorstel", diensten: ONLINE, extra: extraVelden + veld("Onderneming", "onderneming", 'required autocomplete="organization"') + veld("Gemeente", "gemeente", 'required autocomplete="address-level2"') + veld("Huidige website", "website") + veld("Gewenste datum", "termijn"), vraagLabel: "Wat wilt u bereiken", knop: "Verstuur uw aanvraag" }, "<h3>Wat u krijgt</h3><p>Een voorstel met inhoud, prijs en planning.</p>") },
    };
    return this.seo ? metSeo(b, alle, PAKKETTEN) : alle;
  },
};

export default [irondeal, punchsite];
