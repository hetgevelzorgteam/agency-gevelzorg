// BinnendeurenVoordeel — binnendeuren op maat, particulier en projecten.
// Eigen startpagina (geen kopie van de keukensite): home() hieronder + brands/binnendeurenvoordeel.css.
// Architecturale stijl: antraciet en notelaar, deuren als aanzichttekening (SVG). Nog geen eigen foto's.
// Geen verzonnen prijzen, maten, garanties, certificaten of referenties; geen merk of leverancier.

const I = {
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  scharnier: '<rect x="8" y="3" width="8" height="18" rx="2"/><path d="M12 3v18M8 8h8M8 16h8"/>',
  slot: '<rect x="7" y="3" width="10" height="18" rx="2"/><path d="M12 8v3"/><circle cx="12" cy="15" r="1.6"/>',
  kruk: '<circle cx="7" cy="12" r="3.2"/><path d="M10 12h10.5"/>',
  kader: '<path d="M5 21V3h14v18"/><path d="M8 21V6h8v15"/><path d="M3 21h18"/>',
};
const ic = (n, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;

// Aanzichttekening van één deur in een vak van 120 (of 170 bij schuifdeuren) breed en 210 hoog.
const LIGHT = { frame: "#d8d0c4", leaf: "#f6f2ec", line: "#a89d8e", dark: "#1e1e21", glass: "#cfdde0", beyond: "#efe7da", wood: "#b78c5f" };
function door(type, c = LIGHT) {
  const handle = (x, y, left) => `<circle cx="${x}" cy="${y}" r="3.2" fill="${c.dark}"/><path d="M${x} ${y}h${left ? -14 : 14}" stroke="${c.dark}" stroke-width="3.2" stroke-linecap="round"/>`;
  const slot = (x) => `<rect x="${x}" y="96" width="5" height="30" rx="2.5" fill="${c.dark}" opacity=".8"/>`;
  const floor = (w) => `<path d="M0 201H${w}" stroke="${c.line}" stroke-width="2"/>`;
  const frame = `<rect x="10" y="10" width="100" height="191" fill="${c.frame}"/>`;
  const leaf = (fill = c.leaf) => `<rect x="16" y="16" width="88" height="185" fill="${fill}" stroke="${c.line}" stroke-width="1.2"/>`;
  const grain = [30, 44, 61, 77, 90].map((x) => `<path d="M${x} 20C${x + 3} 80 ${x - 3} 140 ${x + 1} 198" stroke="#8e6a45" stroke-width="1" fill="none" opacity=".35"/>`).join("");
  switch (type) {
    case "draai": return { w: 120, g: `${frame}${leaf()}<path d="M104 16L16 108L104 201" fill="none" stroke="${c.line}" stroke-width="1.2" stroke-dasharray="5 5"/>${handle(92, 110, true)}${floor(120)}` };
    case "groef": return { w: 120, g: `${frame}${leaf()}${[62, 108, 154].map((y) => `<path d="M24 ${y}H96" stroke="${c.line}" stroke-width="2"/>`).join("")}${handle(92, 112, true)}${floor(120)}` };
    case "eik": return { w: 120, g: `${frame}${leaf(c.wood)}${grain}${handle(92, 110, true)}${floor(120)}` };
    case "glas": return { w: 120, g: `${frame}${leaf(c.dark)}<rect x="24" y="24" width="72" height="169" fill="${c.glass}" opacity=".75"/><path d="M24 80H96M24 137H96" stroke="${c.dark}" stroke-width="4"/><path d="M34 60l20-20M36 120l36-36" stroke="#fff" stroke-width="2.5" opacity=".6" stroke-linecap="round"/>${handle(92, 110, true).replace(/fill="[^"]+"/, 'fill="#c9c3b8"').replace(/stroke="[^"]+"/, 'stroke="#c9c3b8"')}${floor(120)}` };
    case "taats": return { w: 120, g: `<rect x="16" y="16" width="88" height="185" fill="${c.beyond}"/><path d="M16 16H104V201" fill="none" stroke="${c.line}" stroke-width="1.2"/><ellipse cx="50" cy="201" rx="40" ry="7" fill="none" stroke="${c.line}" stroke-width="1.2" stroke-dasharray="4 4"/><polygon points="30,10 78,24 78,190 30,206" fill="${c.wood}" stroke="${c.line}" stroke-width="1.2"/><path d="M40 14V204" stroke="#8e6a45" stroke-width="1" opacity=".35"/><path d="M56 18V200" stroke="#8e6a45" stroke-width="1" opacity=".35"/><path d="M68 21V195" stroke="#8e6a45" stroke-width="1" opacity=".35"/><rect x="72" y="80" width="3" height="54" rx="1.5" fill="${c.dark}"/><circle cx="44" cy="12" r="3" fill="${c.dark}"/>${floor(120)}` };
    case "schuif": return { w: 170, g: `<rect x="12" y="16" width="88" height="185" fill="${c.beyond}" stroke="${c.line}" stroke-width="1.2" stroke-dasharray="5 4"/><path d="M6 9H164" stroke="${c.dark}" stroke-width="4" stroke-linecap="round"/><circle cx="74" cy="12" r="3" fill="${c.dark}"/><circle cx="138" cy="12" r="3" fill="${c.dark}"/><rect x="60" y="15" width="92" height="186" fill="${c.leaf}" stroke="${c.line}" stroke-width="1.2"/>${slot(68)}${floor(170)}` };
    case "wand": return { w: 170, g: `<rect x="12" y="16" width="80" height="185" fill="${c.beyond}"/><rect x="92" y="12" width="70" height="189" fill="${c.frame}" opacity=".55"/><rect x="92" y="12" width="70" height="189" fill="none" stroke="${c.line}" stroke-width="1.2" stroke-dasharray="5 4"/><rect x="56" y="16" width="36" height="185" fill="${c.leaf}" stroke="${c.line}" stroke-width="1.2"/><rect x="92" y="16" width="56" height="185" fill="none" stroke="${c.line}" stroke-width="1.2" stroke-dasharray="2 4"/><path d="M12 16H92" stroke="${c.line}" stroke-width="1.2"/>${slot(62)}${floor(170)}` };
    case "brand": return { w: 120, g: `${frame}${leaf()}<rect x="24" y="22" width="34" height="9" rx="2" fill="${c.dark}"/><path d="M58 26L80 14H100" fill="none" stroke="${c.dark}" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><path d="M16 16H104V201H16Z" fill="none" stroke="#c4572e" stroke-width="2.2" stroke-dasharray="7 5" opacity=".85"/>${handle(92, 110, true)}${floor(120)}` };
  }
}
const doorSvg = (type, label, c) => { const d = door(type, c); return `<svg viewBox="0 0 ${d.w} 210" class="bd-door" role="img" aria-label="${label}">${d.g}</svg>`; };

const TYPES = [
  ["draai", "Draaideur", "binnendeuren-op-maat", "De klassieker. Sluit goed af tegen geluid en geur."],
  ["schuif", "Schuifdeur vóór de muur", "schuifdeuren", "Glijdt langs de muur. Geen draairuimte nodig."],
  ["wand", "Schuifdeur in de wand", "schuifdeuren", "Verdwijnt volledig in de muur. Strak en ruimtebesparend."],
  ["taats", "Taatsdeur", "taatsdeuren", "Draait om een as. Een blikvanger in hal of leefruimte."],
  ["glas", "Glazen deur", "glazen-deuren", "Laat licht door tussen keuken, leefruimte en hal."],
  ["brand", "Brandwerende deur", "brandwerende-deuren", "Voor appartementen, gemeenschappelijke delen en kantoren."],
];
const DETAILS = [
  ["scharnier", "Scharnieren", "Zichtbaar of verdekt in de deur en het kader. Verdekte scharnieren geven een vlak, strak beeld."],
  ["slot", "Slot", "Een magneetslot sluit stil en zonder uitstekende schoot. Of een klassiek slot, met of zonder sleutel."],
  ["kruk", "Kruk en beslag", "Kruk, rozet en scharnieren in dezelfde kleur, afgestemd op uw interieur."],
  ["kader", "Kader en omlijsting", "Een kader dat de muurdikte volgt en netjes aansluit op muur en vloer."],
];
const STEPS = [
  ["Aanvraag", "Hoeveel deuren, welke ruimtes, welke stijl. Een foto helpt."],
  ["Bezoek en opmeting", "We meten elke opening apart: breedte, hoogte, muurdikte en vloer."],
  ["Keuze en offerte", "Deurtype, afwerking, beslag en kader, per deur in één offerte."],
  ["Bestelling en levering", "Na akkoord bestellen we en spreken we een plaatsingsdag af."],
  ["Plaatsing en afwerking", "Waterpas geplaatst, afgesteld en netjes afgewerkt."],
];

// Opmeetschema: aanzicht van een deuropening + bovenaanzicht van de muurdikte.
const measure = () => `<svg class="bd-measure-svg" viewBox="0 0 470 320" role="img" aria-labelledby="bd-m-t"><title id="bd-m-t">Opmeetschema van een deuropening: dagbreedte, daghoogte vanaf de afgewerkte vloer, muurdikte en kader in bovenaanzicht</title>
<defs><pattern id="bd-hatch" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="9" height="9" fill="#e7e0d6"/><path d="M0 0V9" stroke="#c3b7a7" stroke-width="2"/></pattern></defs>
<rect x="20" y="30" width="270" height="250" fill="#ece6dd"/><rect x="100" y="70" width="110" height="210" fill="#fbf8f3" stroke="#bcb1a2"/>
<rect x="20" y="280" width="270" height="10" fill="#cbbfae"/><path d="M20 280H290" stroke="#8d8273" stroke-width="2"/>
<path d="M100 52H210M100 46v12M210 46v12" stroke="var(--accent)" stroke-width="2"/><text x="155" y="42" text-anchor="middle" class="bd-svg-note">dagbreedte</text>
<path d="M232 70V280M226 70h12M226 280h12" stroke="var(--accent)" stroke-width="2"/><text x="250" y="175" class="bd-svg-note" text-anchor="middle" transform="rotate(-90 250 175)">daghoogte</text>
<text x="30" y="306" class="bd-svg-note muted">afgewerkte vloer: tegel, parket of vinyl</text>
<rect x="320" y="140" width="40" height="44" fill="url(#bd-hatch)"/><rect x="424" y="140" width="40" height="44" fill="url(#bd-hatch)"/>
<rect x="356" y="134" width="10" height="56" fill="var(--accent)"/><rect x="418" y="134" width="10" height="56" fill="var(--accent)"/>
<rect x="366" y="158" width="52" height="8" fill="#3b3a3e"/><path d="M366 166A52 52 0 0 1 418 214" fill="none" stroke="#8d8273" stroke-dasharray="4 4"/>
<path d="M310 140v44M304 140h12M304 184h12" stroke="var(--accent)" stroke-width="2"/>
<text x="392" y="118" text-anchor="middle" class="bd-svg-note">bovenaanzicht</text><text x="392" y="244" text-anchor="middle" class="bd-svg-note">muurdikte = kaderdiepte</text></svg>`;

function home(b, h) {
  const e = h.esc;
  const DARK = { frame: "#3a383c", leaf: "#ece6dc", line: "#5b575e", dark: "#141416", glass: "#c6d6da", beyond: "#f0d9ad", wood: "#b78c5f" };
  const lineup = [["vlak", "draai"], ["groeven", "groef"], ["glas", "glas"], ["taats", "taats"]];
  return `
<section class="bd-hero"><div class="wrap bd-hero-in">
<div class="bd-hero-copy"><p class="eyebrow">${e(b.eyebrow)}</p><h1>${e(b.h1)}</h1><p class="lead">${e(b.intro)}</p>
<div class="bd-ctas"><a class="button" href="/offerte">Gratis opmeting en offerte</a><a class="button bd-ghost" href="#deurtypes">Deurtypes bekijken</a></div>
<ul class="bd-trust">${b.usps.map((u) => `<li>${ic("check", 16)}${e(u)}</li>`).join("")}</ul></div>
<div class="bd-lineup" aria-hidden="true">${lineup.map(([label, t]) => `<figure>${doorSvg(t, label, { ...DARK, line: "#8a8189", frame: "#4a474c" })}<figcaption>${e(label)}</figcaption></figure>`).join("")}</div>
</div></section>
<section class="section" id="deurtypes"><div class="wrap"><div class="bd-head"><div><p class="eyebrow">Deurtypes</p><h2>Welke deur past in welke opening?</h2></div><a class="bd-link" href="/diensten">Alle diensten ${ic("arrow", 16)}</a></div>
<div class="bd-types">${TYPES.map(([t, title, slug, text]) => `<a class="bd-type" href="/diensten/${slug}"><div class="bd-type-img">${doorSvg(t, title)}</div><div class="bd-type-txt"><h3>${e(title)}</h3><p>${e(text)}</p><span class="bd-link">Meer info ${ic("arrow", 15)}</span></div></a>`).join("")}</div></div></section>
<section class="section bd-measure"><div class="wrap bd-measure-in"><div><p class="eyebrow">Opmeting</p><h2>Elke opening apart opgemeten</h2><p class="lead">Zeker in oudere woningen is geen enkele deuropening standaard. Daarom meten we elke opening apart, en pas na de opmeting bestellen we.</p>
<ol class="bd-mlist"><li><b>Dagbreedte</b><span>De breedte van de opening, op meerdere hoogtes gemeten.</span></li><li><b>Daghoogte</b><span>Gemeten vanaf de afgewerkte vloer, niet vanaf de chape.</span></li><li><b>Muurdikte</b><span>Bepaalt hoe diep het kader moet zijn om de muur netjes te omlijsten.</span></li><li><b>Vloer en draairichting</b><span>Welke vloer er komt en naar welke kant de deur moet draaien.</span></li></ol></div>
<figure class="bd-fig">${measure()}</figure></div></section>
<section class="section"><div class="wrap"><p class="eyebrow">Afwerking</p><h2>Details die het verschil maken</h2><p class="lead">Een deur ziet u elke dag. Deze keuzes bespreken we per deur bij de offerte.</p>
<div class="bd-details">${DETAILS.map(([k, t, d]) => `<div class="bd-detail"><span class="bd-detail-ic">${ic(k, 26)}</span><h3>${e(t)}</h3><p>${e(d)}</p></div>`).join("")}</div>
<div class="bd-styles"><p class="bd-styles-t">Veelgevraagde stijlen</p><ul>${[["Wit gelakt", "#f4f1ec"], ["Zwart", "#1e1e21"], ["Eikenlook", "#b78c5f"], ["Greige", "#bdb3a6"], ["Helder glas", "linear-gradient(135deg,#d7e6ea,#f4f8f9)"], ["Mat glas", "#dfe3e3"]].map(([n, v]) => `<li><span style="background:${v}"></span>${e(n)}</li>`).join("")}</ul><p class="note">Welke afwerkingen mogelijk zijn, hangt af van het deurtype. Kleuren op een scherm wijken af van de werkelijkheid.</p></div></div></section>
<section class="bd-steps-band"><div class="wrap"><div class="bd-steps-head"><div><p class="eyebrow">Werkwijze</p><h2>Van opmeting tot laatste afstelling</h2></div><a class="button bd-light" href="/offerte">Opmeting aanvragen</a></div>
<ol class="bd-steps">${STEPS.map(([t, d], i) => `<li><span>${String(i + 1).padStart(2, "0")}</span><b>${e(t)}</b><p>${e(d)}</p></li>`).join("")}</ol></div></section>
<section class="section"><div class="wrap bd-two"><div class="bd-panel"><p class="eyebrow">Particulieren</p><h2>${e(b.privateHeading)}</h2><p>${e(b.privateText)}</p><p>Enkel de deurbladen vervangen kan soms, als de kaders nog goed zijn. Dat bekijken we bij het bezoek.</p><a class="button" href="/offerte">Vraag uw offerte</a></div>
<div class="bd-panel bd-panel-dark"><p class="eyebrow">Projecten</p><h2>${e(b.b2bHeading)}</h2><p>${e(b.b2bText)}</p><ul class="bd-checks">${b.b2bWhy.map((w) => `<li>${ic("check", 16)}<span>${e(w)}</span></li>`).join("")}</ul><a class="button bd-light" href="/bedrijven">Samenwerken</a></div></div></section>
<section class="section alt"><div class="wrap prose"><p class="eyebrow">Veelgestelde vragen</p><h2>Goed om te weten</h2>${h.faqBlock(b.faq)}</div></section>${h.cta(b, "Nieuwe binnendeuren laten opmeten?")}`;
}

export default {
  home, css: "brands/binnendeurenvoordeel.css",
  icon: "deur", wordmark: ["Binnendeuren","Voordeel"], logoStyle: "modern", id: "binnendeurenvoordeel", name: "BinnendeurenVoordeel", domain: "binnendeurenvoordeel.be", mark: "D", short: "Binnendeuren op maat",
  tagline: "Kwaliteit aan een voordelige prijs.", color: "#7a5a3a", tint: "#f3ede5", live: true,
  phone: "+32470987076", phoneLabel: "0470 98 70 76", email: "info@binnendeurenvoordeel.be",
  description: "BinnendeurenVoordeel levert en plaatst binnendeuren op maat: schuifdeuren, taatsdeuren, glazen deuren en brandwerende deuren, voor woningen en projecten.",
  homeTitle: "Binnendeuren op maat | Schuifdeuren, taatsdeuren, plaatsing | BinnendeurenVoordeel",
  homeDescription: "Binnendeuren op maat laten plaatsen? Schuifdeuren, taatsdeuren, glazen en brandwerende deuren in Oost- en West-Vlaanderen, Antwerpen, Brussel en Henegouwen.",
  eyebrow: "Binnendeuren · schuifdeuren · taatsdeuren", h1: "Binnendeuren op maat, strak geplaatst",
  intro: "Binnendeuren bepalen mee de sfeer van uw interieur. We meten op, helpen kiezen en plaatsen deuren die passen, voor uw woning of voor een volledig project.",
  usps: ["Opmeting op maat", "Schuif-, taats- en draaideuren", "Strakke plaatsing met afwerking", "Voor woningen én projecten"],
  servicesHeading: "Binnendeuren voor elke ruimte",
  privateHeading: "Een interieur dat klopt", privateText: "Nieuwe binnendeuren geven uw woning meteen een frissere uitstraling. We helpen u kiezen tussen stijlen, afwerkingen en ophangsystemen.",
  b2bHeading: "Binnendeuren voor projecten", b2bText: "Voor appartementsgebouwen, kantoren en woonprojecten leveren en plaatsen we binnendeuren per verdieping of per fase, inclusief brandwerende deuren waar de regelgeving dat vraagt.",
  b2bWhy: ["Uniforme deuren over het hele project", "Brandwerende deuren met attest van de fabrikant", "Plaatsing per verdieping of fase", "Eén aanspreekpunt"],
  regionIntro: (r) => `BinnendeurenVoordeel plaatst binnendeuren op maat in ${r.name}, onder meer in ${r.towns.slice(0, 5).join(", ")}.`,
  b2bRegion: (r) => `Bouwt of renoveert u appartementen of kantoren in ${r.name}? We leveren en plaatsen binnendeuren per verdieping of per fase.`,
  services: [
    { slug: "binnendeuren-op-maat", title: "Binnendeuren op maat", seoTitle: "Binnendeuren op maat laten plaatsen", short: "Deuren en kaders die passen, ook in oudere woningen.",
      body: ["In oudere woningen zijn deuropeningen vaak niet standaard. Met deuren en kaders op maat krijgt u toch een strak resultaat.", "We bespreken stijl, afwerking, kruk en scharnieren, en plaatsen deur en kader samen."],
      includes: ["Opmeting", "Deur en kader op maat", "Beslag naar keuze", "Plaatsing en afwerking"],
      faq: [["Kunnen jullie ook enkel de deurbladen vervangen?", "Soms wel, als de bestaande kaders goed zijn. We beoordelen dat bij het bezoek."]] },
    { slug: "schuifdeuren", title: "Schuifdeuren", seoTitle: "Binnenschuifdeur laten plaatsen", short: "Ruimtebesparend, voor of in de muur.",
      body: ["Een schuifdeur bespaart ruimte. U kiest tussen een systeem vóór de muur of een deur die in de wand verdwijnt.", "We bekijken wat technisch kan in uw muur en welk systeem het best past."],
      includes: ["Keuze systeem", "Plaatsing en afstelling", "Afwerking"] },
    { slug: "taatsdeuren", title: "Taatsdeuren", seoTitle: "Taatsdeur op maat", short: "Een opvallende deur die om een as draait.",
      body: ["Een taatsdeur draait om een verticale as en maakt indruk in een hal of leefruimte. Ze vraagt een nauwkeurige plaatsing en een vlakke vloer."],
      includes: ["Advies over formaat en materiaal", "Plaatsing en afstelling"] },
    { slug: "glazen-deuren", title: "Glazen binnendeuren", seoTitle: "Glazen binnendeur", short: "Meer licht tussen ruimtes.",
      body: ["Glazen deuren of deuren met glasinzet laten licht door tussen ruimtes. We adviseren over veiligheidsglas en afwerking."],
      includes: ["Keuze glas en kader", "Plaatsing"] },
    { slug: "brandwerende-deuren", title: "Brandwerende deuren", seoTitle: "Brandwerende binnendeuren voor appartementen", short: "Voor appartementen, gemeenschappelijke delen en kantoren.",
      body: ["In appartementsgebouwen en kantoren vraagt de regelgeving op bepaalde plaatsen brandwerende deuren. We leveren deuren met het attest van de fabrikant en plaatsen ze volgens de voorschriften van die fabrikant.", "Voor projecten stemmen we de keuze af met architect of veiligheidsadviseur."],
      includes: ["Deuren met fabrikantattest", "Plaatsing volgens voorschriften", "Afstemming met architect"], who: "Voor projectontwikkelaars, aannemers, syndici en beheerders." },
    { slug: "plaatsing", title: "Plaatsing en afwerking", seoTitle: "Binnendeuren laten plaatsen", short: "Ook voor deuren die u zelf kocht, na controle.",
      body: ["Een goede deur heeft een goede plaatsing nodig: waterpas, met de juiste speling en netjes afgewerkte omlijsting."],
      includes: ["Plaatsing en afstelling", "Afwerking omlijsting"] },
  ],
  b2b: {
    "aannemers": { h1: "Binnendeuren in onderaanneming", meta: "BinnendeurenVoordeel levert en plaatst binnendeuren in onderaanneming voor aannemers.",
      body: ["We nemen de binnendeuren van uw werf over: opmeting, levering en plaatsing volgens uw planning."],
      points: ["Prijs per deur of per project", "Plaatsing per fase", "Eén aanspreekpunt"] },
    "projectontwikkelaars": { h1: "Binnendeuren voor projectontwikkeling", meta: "Uniforme binnendeuren en brandwerende deuren voor appartementsprojecten.",
      body: ["Voor projecten leveren we uniforme binnendeuren per type appartement, en brandwerende deuren voor de plaatsen waar de regelgeving dat vraagt."],
      points: ["Uniforme afwerking", "Brandwerende deuren met fabrikantattest", "Plaatsing per verdieping"] },
    "vastgoedbeheerders-syndici": { h1: "Deuren in gemeenschappelijke delen", meta: "Deuren vervangen in gemeenschappelijke delen van appartementsgebouwen, met offertes voor syndici.",
      body: ["Voor gemeenschappelijke delen maken we een duidelijke offerte die u kunt voorleggen aan de algemene vergadering, en plannen we de werken met weinig hinder."],
      points: ["Offerte voor de algemene vergadering", "Brandwerende deuren waar nodig", "Planning met beheerder"] },
    "architecten": { h1: "Binnendeuren in uw ontwerp", meta: "Technische informatie en indicatieve prijzen voor binnendeuren in de ontwerpfase.",
      body: ["We geven technische informatie over deurtypes, brandwerendheid en plaatsing, en een indicatieve prijs op plan."],
      points: ["Indicatieve prijs op plan", "Technische fiches op aanvraag"] },
  },
  faq: [["Werken jullie ook voor bedrijven?", "Ja, voor aannemers, projectontwikkelaars, syndici en architecten."], ["Is de offerte vrijblijvend?", "Ja."], ["In welke regio's werken jullie?", "In Oost-Vlaanderen, Antwerpen, West-Vlaanderen, Brussel en Henegouwen."]],
  articles: [
    { slug: "schuifdeur-of-draaideur", title: "Schuifdeur of draaideur?", meta: "Wanneer kiest u voor een schuifdeur en wanneer voor een klassieke draaideur?",
      sections: [[null, ["Een schuifdeur bespaart ruimte en is ideaal in smalle gangen of tussen leefruimtes. Een draaideur sluit beter af tegen geluid en is vaak eenvoudiger te plaatsen."]],
        ["Wat past bij uw woning?", ["Kijk naar de beschikbare muurruimte naast de opening, het gewenste uitzicht en hoe belangrijk geluidsisolatie is."]]] },
    { slug: "binnendeuren-vernieuwen", title: "Binnendeuren vernieuwen: waar begint u?", meta: "Deurbladen vervangen, kaders vervangen of alles nieuw? Zo kiest u.",
      sections: [[null, ["Zijn uw kaders nog goed, dan kan het volstaan om enkel de deurbladen te vervangen. Zijn de kaders beschadigd of wilt u een andere stijl, dan kiest u beter voor deur en kader samen."]]] },
  ],
  about: ["BinnendeurenVoordeel is het merk voor binnendeuren binnen dezelfde familie als GevelZorg en de andere Voordeel-merken. We leveren en plaatsen deuren op maat voor woningen en projecten.", "Eén aanspreekpunt, een duidelijke offerte en een strakke plaatsing."],
};
