// BadkamerVoordeel — badkamerrenovatie, particulier en projecten.
// Eigen startpagina (geen kopie van de keukensite): home() hieronder + brands/badkamervoordeel.css.
// Nog geen eigen badkamerfoto's: de pagina werkt met technische tekeningen (SVG) en typografie.
// Geen verzonnen prijzen, doorlooptijden, garanties, certificaten of referenties.

const I = {
  check: '<path d="M4 12.5l5 5L20 6.5"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  badkamerrenovatie: '<path d="M3 12.5h18v2.5a5 5 0 0 1-5 5H8a5 5 0 0 1-5-5z"/><path d="M6 12.5V6.2a2.2 2.2 0 0 1 4.2-.9"/><path d="M7.5 20l-1 1.8M16.5 20l1 1.8"/>',
  inloopdouche: '<path d="M5 2.5V7h8"/><path d="M9.5 7h8"/><path d="M11 10.5v2M14 10.5v2M17 10.5v2M12.5 15v2M15.5 15v2"/><path d="M3 21.5h18"/>',
  "toegankelijke-badkamer": '<path d="M6 5h9a3 3 0 0 1 3 3v9"/><circle cx="6" cy="5" r="1.3"/><circle cx="18" cy="18.5" r="1.3"/><path d="M3 13h7v2.5H3z"/><path d="M3 21.5h18"/>',
  tegelwerk: '<rect x="3" y="3" width="8" height="8" rx="1"/><rect x="13" y="3" width="8" height="8" rx="1"/><rect x="3" y="13" width="8" height="8" rx="1"/><rect x="13" y="13" width="8" height="8" rx="1"/>',
  "sanitair-meubels": '<path d="M3 10h18"/><path d="M5 10v8h14v-8"/><path d="M12 13v5"/><path d="M8.5 10a3.5 2.3 0 0 0 7 0"/><path d="M12 4v3.5M12 4h2.5"/>',
  projectbadkamers: '<rect x="4" y="2.5" width="16" height="19" rx="1"/><path d="M8 6.5h2M14 6.5h2M8 10.5h2M14 10.5h2M8 14.5h2M14 14.5h2"/><path d="M10 21.5v-3h4v3"/>',
};
const ic = (n, s = 22) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${I[n]}</svg>`;
const pin = (x, y, n) => `<g class="bk-pin"><circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y + 4.5}" text-anchor="middle">${n}</text></g>`;

// Doorsnede: wat zit er achter de tegels in de natte zone.
const section = () => `<svg class="bk-sect" viewBox="0 0 520 380" role="img" aria-labelledby="bk-sect-t"><title id="bk-sect-t">Doorsnede van wand en vloer in een douchezone: muur, waterdichting, tegellijm, tegel, afdichtingsband in de hoek, dekvloer op afschot en lijngoot</title>
<defs><pattern id="bk-hatch" width="10" height="10" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="10" height="10" fill="#e4ddd2"/><path d="M0 0V10" stroke="#bfb3a3" stroke-width="2"/></pattern></defs>
<rect x="20" y="20" width="60" height="300" fill="url(#bk-hatch)"/>
<rect x="20" y="320" width="480" height="40" fill="url(#bk-hatch)"/>
<polygon points="80,284 410,294 410,320 80,320" fill="#d6ccbe"/>
<rect x="80" y="20" width="5" height="262" fill="var(--accent)"/><polygon points="80,280 410,290 410,295 80,285" fill="var(--accent)"/>
<rect x="85" y="20" width="4" height="252" fill="#bdb3a5"/><polygon points="85,276 410,286 410,290 85,280" fill="#bdb3a5"/>
<rect x="89" y="20" width="12" height="250" fill="#f6f3ee" stroke="#cfc6b9"/><polygon points="101,264 406,273 406,284 101,275" fill="#f6f3ee" stroke="#cfc6b9"/>
<path d="M86 246V281H112" fill="none" stroke="#17313d" stroke-width="4" stroke-linejoin="round" opacity=".75"/>
<rect x="410" y="270" width="44" height="40" fill="#4b5a62"/><rect x="408" y="268" width="48" height="6" fill="#8e9ba1"/>
<rect x="425" y="310" width="14" height="50" fill="#4b5a62"/>
<polygon points="456,273 500,272 500,284 456,285" fill="#f6f3ee" stroke="#cfc6b9"/>
<path d="M160 236C230 238 320 242 388 250" fill="none" stroke="#5aa2c2" stroke-width="2.5" stroke-dasharray="6 5"/><path d="M380 243l10 7-12 4" fill="none" stroke="#5aa2c2" stroke-width="2.5" stroke-linecap="round"/>
<text x="196" y="226" class="bk-svg-note">afschot naar de afvoer</text>
${pin(50, 120, 1)}${pin(126, 150, 2)}<path d="M113 150H86" stroke="#17313d" stroke-width="1.5"/>
${pin(140, 200, 3)}<path d="M127 200H96" stroke="#17313d" stroke-width="1.5"/>
${pin(150, 250, 4)}<path d="M138 255L104 274" stroke="#17313d" stroke-width="1.5"/>
${pin(250, 306, 5)}${pin(470, 236, 6)}<path d="M462 246L440 268" stroke="#17313d" stroke-width="1.5"/></svg>`;

// Grondplan van een toegankelijke badkamer.
const plan = () => `<svg class="bk-plan" viewBox="0 0 360 380" role="img" aria-labelledby="bk-plan-t"><title id="bk-plan-t">Grondplan van een toegankelijke badkamer met inloopdouche, opklapbaar zitje, steungrepen, toilet, lavabo, vrije draaicirkel en een deur die naar buiten draait</title>
<rect x="26" y="26" width="124" height="120" fill="#dcebf1"/><path d="M40 132h96" stroke="#4b5a62" stroke-width="4" stroke-linecap="round"/>
<rect x="26" y="56" width="26" height="44" rx="3" fill="#fff" stroke="#4b5a62" stroke-width="2"/><path d="M60 40v46" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/>
<rect x="312" y="44" width="22" height="48" rx="3" fill="#fff" stroke="#4b5a62" stroke-width="2"/><ellipse cx="292" cy="68" rx="22" ry="17" fill="#fff" stroke="#4b5a62" stroke-width="2"/>
<path d="M262 40v56M322 112h-40" stroke="var(--accent)" stroke-width="4" stroke-linecap="round"/>
<rect x="26" y="196" width="40" height="64" rx="3" fill="#fff" stroke="#4b5a62" stroke-width="2"/><ellipse cx="48" cy="228" rx="12" ry="18" fill="#eef3f5" stroke="#4b5a62" stroke-width="1.5"/>
<circle cx="200" cy="190" r="75" fill="none" stroke="var(--accent)" stroke-width="2" stroke-dasharray="7 6"/><text x="200" y="186" text-anchor="middle" class="bk-svg-note">vrije draaicirkel</text><text x="200" y="206" text-anchor="middle" class="bk-svg-note b">Ø 150 cm</text>
<path d="M20 20H340V280H310M230 280H20V20" fill="none" stroke="#17313d" stroke-width="7" stroke-linejoin="round"/>
<path d="M230 283V363" stroke="#17313d" stroke-width="4"/><path d="M230 363A80 80 0 0 0 310 283" fill="none" stroke="#17313d" stroke-width="1.5" stroke-dasharray="5 5"/>
<text x="88" y="90" text-anchor="middle" class="bk-svg-note">douche</text><text x="292" y="140" text-anchor="middle" class="bk-svg-note">toilet</text><text x="100" y="232" class="bk-svg-note">lavabo</text></svg>`;

const PHASES = [
  ["Ontwerp en opmeting", "We bekijken de ruimte, bespreken uw wensen en meten alles op."],
  ["Afbraak", "Oude tegels, sanitair en meubels eruit, puin netjes afgevoerd."],
  ["Leidingen", "Water, afvoer en waar nodig elektriciteit op de nieuwe plaats."],
  ["Waterdichting", "Een doorlopende waterdichte laag in de natte zone, met banden in de hoeken."],
  ["Tegelwerk", "Wand- en vloertegels op een vlakke, correct voorbereide ondergrond."],
  ["Sanitair en meubel", "Douche, toilet, lavabomeubel en kranen geplaatst en aangesloten."],
  ["Oplevering", "Samen nakijken, uitleg over onderhoud en een propere badkamer."],
];
const LAYERS = [
  ["Muur", "Stabiel, droog en vlak gemaakt voor er iets op komt."],
  ["Waterdichting", "Een doorlopende waterdichte laag op wand en vloer. Tegels en voegen zelf zijn niet waterdicht."],
  ["Tegellijm en tegel", "Vol verlijmd, zodat er geen holtes achter de tegel zitten."],
  ["Afdichtingsband", "In de hoeken en rond doorvoeren, waar scheurtjes het eerst ontstaan."],
  ["Dekvloer op afschot", "De vloer helt licht naar de afvoer, zodat er geen water blijft staan."],
  ["Afvoer", "Lijngoot of putje, op de juiste hoogte aangesloten op de bestaande afvoer."],
];

// Beelden: sfeerbeelden van onze badkamerleverancier (toestemming eigenaar 28 nov), zonder logo, tekst of personen.
// Leverancier en merken worden nergens genoemd. Het zijn geen eigen realisaties en zo staan ze ook op de site.
const HERO = { src: "bk-badkamer-compleet.webp", alt: "Lichte badkamer met inloopdouche, vrijstaand bad, zwevend houten meubel en grote tegels in marmerlook",
  spots: [[19, 74, "Zwevend meubel, vrije vloer"], [45, 60, "Inloopdouche zonder drempel"], [76, 30, "Grote tegels, weinig voegen"], [88, 80, "Vrijstaand bad"]] };
const INSPIRATION = ["bk-vrijstaand-bad.webp", "bk-meubel-groen.webp", "bk-hangtoilet.webp", "bk-opzetlavabo.webp"];

function home(b, h) {
  const e = h.esc;
  const wa = "https://wa.me/" + b.phone.replace(/[^0-9]/g, "");
  return `
<section class="bk-hero"><div class="wrap bk-hero-in">
<div class="bk-hero-copy"><p class="eyebrow">${e(b.eyebrow)}</p><h1>${e(b.h1)}</h1><p class="lead">${e(b.intro)}</p>
<div class="bk-ctas"><a class="button" href="/offerte">Gratis offerte aanvragen</a><a class="button secondary" href="#werkwijze">Zo pakken we het aan</a></div>
<ul class="bk-trust">${b.usps.map((u) => `<li>${ic("check", 16)}${e(u)}</li>`).join("")}</ul></div>
<figure class="bk-hero-fig"><div class="bk-hot"><img src="/img/${HERO.src}" alt="${e(HERO.alt)}" fetchpriority="high">${HERO.spots.map(([x, y], i) => `<span class="bk-spot" style="left:${x}%;top:${y}%" aria-hidden="true">${i + 1}</span>`).join("")}</div><figcaption><ol class="bk-legend">${HERO.spots.map(([, , t]) => `<li>${e(t)}</li>`).join("")}</ol></figcaption></figure>
</div></section>
<section class="section"><div class="wrap"><div class="bk-head"><div><p class="eyebrow">Wat we doen</p><h2>${e(b.servicesHeading)}</h2></div><a class="bk-link" href="/diensten">Alle diensten ${ic("arrow", 16)}</a></div>
<div class="bk-services">${b.services.map((s, i) => `<a class="bk-svc" href="/diensten/${s.slug}"><span class="bk-svc-img"><img src="/img/${s.image}" alt="" loading="lazy" decoding="async"></span><span class="bk-svc-body"><span class="bk-svc-ic">${ic(s.slug, 24)}</span><span class="bk-svc-n">${String(i + 1).padStart(2, "0")}</span><h3>${e(s.title)}</h3><p>${e(s.short)}</p><span class="bk-link">Meer info ${ic("arrow", 15)}</span></span></a>`).join("")}</div></div></section>
<section class="section bk-behind"><div class="wrap bk-behind-in"><div><p class="eyebrow">Achter de tegels</p><h2>Wat u niet ziet, bepaalt hoe lang uw badkamer meegaat</h2><p class="lead">Een lek in de douche ziet u pas wanneer de tegels al liggen. Daarom besteden we de meeste aandacht aan de lagen eronder.</p>
<ol class="bk-layers">${LAYERS.map(([t, d]) => `<li><b>${e(t)}</b><span>${e(d)}</span></li>`).join("")}</ol></div>
<figure class="bk-card-fig">${section()}<figcaption>Doorsnede van wand en vloer in de douchezone, schematisch.</figcaption></figure></div></section>
<section class="bk-phases" id="werkwijze"><div class="wrap"><div class="bk-phases-head"><div><p class="eyebrow">Werkwijze</p><h2>Zeven vakken, één aanspreekpunt</h2><p>Een badkamer vraagt vaklui die elkaar opvolgen. Wij zetten ze in de juiste volgorde en houden u op de hoogte. U belt één nummer.</p></div><a class="button bk-light" href="/offerte">Bezoek aanvragen</a></div>
<ol class="bk-timeline">${PHASES.map(([t, d], i) => `<li><span>${i + 1}</span><b>${e(t)}</b><p>${e(d)}</p></li>`).join("")}</ol></div></section>
<section class="section"><div class="wrap"><div class="bk-head"><div><p class="eyebrow">Inspiratie</p><h2>Stijlen en materialen uit ons aanbod</h2></div><a class="bk-link" href="/${b.galleryPath}">Alle sfeerbeelden ${ic("arrow", 16)}</a></div>
<div class="bk-insp">${INSPIRATION.map((src) => b.photos.find((p) => p.src === src)).map((p) => `<a href="/${b.galleryPath}"><img src="/img/${p.src}" alt="${e(p.alt)}" loading="lazy" decoding="async"><span>${e(p.alt.split(": ")[0])}</span></a>`).join("")}</div>
<p class="note">Sfeerbeelden van producten uit ons aanbod, geen eigen realisaties. Wat bij uw ruimte past, bekijken we bij het bezoek.</p></div></section>
<section class="section"><div class="wrap bk-duo">
<article class="bk-panel"><p class="eyebrow">Inloopdouche</p><h2>Kan er bij u een inloopdouche?</h2><p>Een douche zonder opstap is ruim en makkelijk schoon te houden. Ze vraagt wel vier dingen. Bij het bezoek kijken we ze samen na.</p>
<ul class="bk-checks"><li>${ic("check", 18)}<span><b>Afvoer.</b> Kan de afvoer laag genoeg en met genoeg verval aangesloten worden?</span></li><li>${ic("check", 18)}<span><b>Vloer.</b> Is er ruimte om de vloer op afschot te leggen, of de dekvloer te verlagen?</span></li><li>${ic("check", 18)}<span><b>Waterdichting.</b> Wand en vloer in de natte zone volledig waterdicht.</span></li><li>${ic("check", 18)}<span><b>Ruimte.</b> Genoeg plaats voor een open douche zonder dat het water de badkamer in spat.</span></li></ul>
<a class="bk-link" href="/diensten/inloopdouche">Meer over inloopdouches ${ic("arrow", 16)}</a></article>
<article class="bk-panel bk-panel-plan"><p class="eyebrow">Toegankelijke badkamer</p><h2>Veilig blijven douchen, ook later</h2>
<figure>${plan()}</figure>
<ul class="bk-tags"><li>Geen drempels</li><li>Steungrepen</li><li>Opklapbaar zitje</li><li>Verhoogd toilet</li><li>Antislip tegels</li><li>Deur draait naar buiten</li></ul>
<p class="note">Ø 150 cm is een gangbare richtwaarde voor wie met een rolstoel of rollator draait. We passen het plan aan uw ruimte aan.</p>
<a class="bk-link" href="/diensten/toegankelijke-badkamer">Meer over toegankelijke badkamers ${ic("arrow", 16)}</a></article>
</div></section>
<section class="section bk-prep"><div class="wrap"><p class="eyebrow">Sneller een prijs</p><h2>Stuur ons dit, dan kunnen we gericht kijken</h2>
<ol class="bk-prep-list"><li><b>Foto's</b><span>Van elke wand en van de vloer van uw huidige badkamer.</span></li><li><b>Afmetingen</b><span>Lengte, breedte en hoogte, en waar de afvoer nu zit. Ruwe maten volstaan.</span></li><li><b>Uw wensen</b><span>Bad of douche, enkele of dubbele lavabo, de stijl die u mooi vindt.</span></li></ol>
<div class="bk-ctas"><a class="button" href="${wa}">Via WhatsApp sturen</a><a class="button secondary" href="/offerte">Offerteformulier</a></div></div></section>
<section class="section alt"><div class="wrap bk-two"><div><p class="eyebrow">Particulieren</p><h2>${e(b.privateHeading)}</h2><p>${e(b.privateText)}</p><a class="button" href="/offerte">Vraag uw offerte</a></div>
<div><p class="eyebrow">Projecten en verhuur</p><h2>${e(b.b2bHeading)}</h2><p>${e(b.b2bText)}</p><ul class="bk-checks small">${b.b2bWhy.map((w) => `<li>${ic("check", 16)}<span>${e(w)}</span></li>`).join("")}</ul><a class="button secondary" href="/bedrijven">Samenwerken</a></div></div></section>
<section class="section"><div class="wrap prose"><p class="eyebrow">Veelgestelde vragen</p><h2>Goed om te weten</h2>${h.faqBlock(b.faq)}</div></section>${h.cta(b, "Klaar voor een nieuwe badkamer?")}`;
}

export default {
  home, css: "brands/badkamervoordeel.css",
  icon: "badkamer", wordmark: ["Badkamer","Voordeel"], logoStyle: "elegant", id: "badkamervoordeel", name: "BadkamerVoordeel", domain: "badkamervoordeel.be", mark: "B", short: "Badkamerrenovatie",
  tagline: "Kwaliteit aan een voordelige prijs.", color: "#2f6d8f", tint: "#e7f0f5", live: true,
  phone: "+32470987076", phoneLabel: "0470 98 70 76", email: "info@badkamervoordeel.be",
  description: "BadkamerVoordeel renoveert badkamers van begin tot einde: inloopdouches, toegankelijke badkamers, tegelwerk en sanitair, voor particulieren en projecten.",
  homeTitle: "Badkamer renoveren | Inloopdouche, tegelwerk, sanitair | BadkamerVoordeel",
  homeDescription: "Uw badkamer volledig laten renoveren? Eén aanspreekpunt van afbraak tot oplevering, in Oost- en West-Vlaanderen, Antwerpen, Brussel en Henegouwen. Vrijblijvende offerte.",
  eyebrow: "Badkamerrenovatie · inloopdouche · tegelwerk", h1: "Uw badkamer vernieuwd, van afbraak tot oplevering",
  intro: "Een badkamerrenovatie raakt veel vakken: afbraak, leidingen, waterdichting, tegelwerk en sanitair. BadkamerVoordeel regelt het geheel, met één aanspreekpunt en een duidelijke planning.",
  usps: ["Eén aanspreekpunt voor alle werken", "Bezoek en advies ter plaatse", "Duidelijke offerte en planning", "Ook toegankelijke badkamers"],
  servicesHeading: "Alles voor uw nieuwe badkamer",
  privateHeading: "Een badkamer die bij u past", privateText: "Van een kleine opfrisbeurt tot een volledig nieuwe badkamer: we bespreken uw wensen, uw budget en wat haalbaar is in uw ruimte.",
  b2bHeading: "Badkamers voor projecten en beheerd vastgoed", b2bText: "Voor appartementsprojecten, verhuurders en beheerders leveren en plaatsen we badkamers per eenheid, met vaste afspraken over materialen, prijs en planning.",
  b2bWhy: ["Vaste badkamer per type eenheid", "Prijs per eenheid en per fase", "Planning afgestemd op de afwerking", "Eén aanspreekpunt"],
  regionIntro: (r) => `BadkamerVoordeel renoveert badkamers in ${r.name}, onder meer in ${r.towns.slice(0, 5).join(", ")}.`,
  b2bRegion: (r) => `Heeft u als ontwikkelaar, aannemer of beheerder projecten in ${r.name}? We werken per eenheid of per fase, met vaste afspraken.`,
  // Sfeerbeelden, zie de opmerking bij HERO. Op /inspiratie met uitleg dat het geen eigen realisaties zijn.
  galleryPath: "inspiratie", galleryLabel: "Inspiratie", galleryHeading: "Inspiratie voor uw badkamer",
  galleryIntro: "Sfeerbeelden van badkamers en producten uit ons aanbod. Het zijn geen eigen realisaties. Bij het bezoek bekijken we wat in uw ruimte past.",
  galleryDescription: "Sfeerbeelden van inloopdouches, badkamermeubels, baden en tegels uit het aanbod van BadkamerVoordeel.",
  storyLine: "Iets in deze stijl voor uw badkamer? We bekijken wat in uw ruimte past en maken een voorstel op maat.",
  photos: [
    { src: "bk-badkamer-compleet.webp", alt: "Complete badkamer: inloopdouche, vrijstaand bad en zwevend houten meubel met grote tegels in marmerlook" },
    { src: "bk-inloopdouche-nis.webp", alt: "Inloopdouche: glazen wand, lijngoot en een verlichte nis in de wand" },
    { src: "bk-inloopdouche-zwart.webp", alt: "Inloopdouche met zwart profiel: rookglas, regendouche en grijze tegels" },
    { src: "bk-tegelwerk-groot-formaat.webp", alt: "Tegelwerk in groot formaat: douche met zitbank, lavabomeubel en hangtoilet" },
    { src: "bk-toegankelijk.webp", alt: "Toegankelijke badkamer: lavabo met steungrepen, kantelspiegel en hangtoilet met opklapbare beugel" },
    { src: "bk-compacte-badkamer.webp", alt: "Compacte badkamer: lavabomeubel in houtlook, spiegelkast en douche" },
    { src: "bk-meubel-dubbele-lavabo.webp", alt: "Dubbel lavabomeubel: twee opzetkommen en ovale spiegels" },
    { src: "bk-meubel-groen.webp", alt: "Badkamermeubel in groen: visgraattegels en ronde verlichte spiegel" },
    { src: "bk-vrijstaand-bad.webp", alt: "Vrijstaand bad: met vrijstaande badkraan en houten wand" },
    { src: "bk-bad-donker.webp", alt: "Vrijstaand bad in donkere kleur: warme sfeer met indirecte verlichting" },
    { src: "bk-hangtoilet.webp", alt: "Hangtoilet: met inbouwreservoir en zwarte bedieningsplaat" },
    { src: "bk-opzetlavabo.webp", alt: "Opzetlavabo: op een marmerlook blad met inbouwkraan" },
  ],
  services: [
    { slug: "badkamerrenovatie", image: "bk-meubel-dubbele-lavabo.webp", imageAlt: "Sfeerbeeld: vernieuwde badkamer met dubbel lavabomeubel", title: "Volledige badkamerrenovatie", seoTitle: "Badkamer volledig laten renoveren", short: "Van afbraak tot oplevering, met één aanspreekpunt.",
      body: ["Bij een volledige renovatie breken we de oude badkamer uit, vernieuwen we waar nodig leidingen en waterdichting, en plaatsen we tegels, sanitair en meubels.", "U heeft één aanspreekpunt en één planning, ook als er meerdere vaklui aan te pas komen."],
      includes: ["Afbraak en afvoer", "Leidingen en waterdichting", "Tegelwerk", "Sanitair en meubels", "Oplevering"],
      faq: [["Hoe lang duurt een badkamerrenovatie?", "Dat hangt af van de omvang en de levertijden. In de offerte staat een realistische planning voor uw badkamer."], ["Kan ik de badkamer tijdens de werken gebruiken?", "Meestal niet. We bespreken vooraf hoe u die periode het best overbrugt."]] },
    { slug: "inloopdouche", image: "bk-inloopdouche-nis.webp", imageAlt: "Sfeerbeeld: inloopdouche met glazen wand, lijngoot en nis", title: "Inloopdouche", seoTitle: "Inloopdouche laten plaatsen", short: "Ruim, gelijkvloers en makkelijk te onderhouden.",
      body: ["Een inloopdouche zonder opstap is comfortabel en geeft ruimte. Een correcte afwatering en waterdichting zijn daarbij essentieel.", "We bekijken of de vloer en afvoer geschikt zijn en stellen de beste oplossing voor."],
      includes: ["Controle afvoer en vloer", "Waterdichting", "Tegelwerk of douchepaneel", "Glazen wand"] },
    { slug: "toegankelijke-badkamer", image: "bk-toegankelijk.webp", imageAlt: "Sfeerbeeld: lavabo en toilet met steungrepen", title: "Toegankelijke badkamer", seoTitle: "Badkamer aanpassen voor senioren", short: "Veilig en comfortabel, ook op latere leeftijd.",
      body: ["Een badkamer zonder drempels, met steungrepen, een verhoogd toilet en een inloopdouche maakt zelfstandig wonen langer mogelijk.", "We passen bestaande badkamers aan of ontwerpen een nieuwe, met aandacht voor veiligheid en comfort."],
      includes: ["Inloopdouche zonder drempel", "Steungrepen en zitje", "Aangepast sanitair", "Antislip vloer"] },
    { slug: "tegelwerk", image: "bk-tegelwerk-groot-formaat.webp", imageAlt: "Sfeerbeeld: badkamer in grote tegels met douchezitbank", title: "Tegelwerk", seoTitle: "Badkamer betegelen", short: "Wand- en vloertegels, strak geplaatst en waterdicht.",
      body: ["Tegelwerk bepaalt het uitzicht van de badkamer. We helpen bij de keuze van formaat en kleur en plaatsen op een correct voorbereide, waterdichte ondergrond."],
      includes: ["Voorbereiding en waterdichting", "Wand- en vloertegels", "Voegwerk en afwerking"] },
    { slug: "sanitair-meubels", image: "bk-meubel-groen.webp", imageAlt: "Sfeerbeeld: badkamermeubel met verlichte spiegel", title: "Sanitair en badkamermeubels", seoTitle: "Badkamermeubel en sanitair vervangen", short: "Lavabomeubel, toilet, bad en kranen vervangen.",
      body: ["Soms volstaat het om het meubel, het toilet of de kranen te vervangen. We adviseren over degelijke, onderhoudsvriendelijke keuzes binnen uw budget."],
      includes: ["Advies en keuze", "Plaatsing en aansluiting", "Afwerking"] },
    { slug: "projectbadkamers", image: "bk-compacte-badkamer.webp", imageAlt: "Sfeerbeeld: compacte badkamer zoals in een appartement", title: "Badkamers voor projecten", seoTitle: "Badkamers voor appartementen en projecten", short: "Vaste badkamer per type eenheid, met prijs per eenheid.",
      body: ["Voor appartementen, studentenhuisvesting en woonprojecten werken we met een vaste badkamer per type eenheid, met duidelijke opties.", "Zo blijven kwaliteit en prijs voorspelbaar over het hele project."],
      includes: ["Standaardbadkamer per type", "Prijs per eenheid", "Plaatsing per fase"], who: "Voor projectontwikkelaars, aannemers, verhuurders en beheerders." },
  ],
  b2b: {
    "aannemers": { h1: "Badkamers in onderaanneming", meta: "BadkamerVoordeel neemt badkamers in onderaanneming voor aannemers en renovatiebedrijven.",
      body: ["Als aannemer kunt u de volledige badkamer aan ons uitbesteden: van waterdichting tot sanitair, volgens uw werfplanning."],
      points: ["Vaste prijs per badkamer", "Werken volgens uw planning", "Eén aanspreekpunt"] },
    "projectontwikkelaars": { h1: "Badkamers voor projectontwikkeling", meta: "Badkamers per type appartement, met koperopties en prijs per eenheid.",
      body: ["We werken met een standaardbadkamer per type appartement en een optielijst voor kopers. U kent vooraf de prijs per eenheid."],
      points: ["Standaard per type", "Koperopties", "Levering en plaatsing per fase"] },
    "vastgoedbeheerders-syndici": { h1: "Badkamers in beheerd en verhuurd vastgoed", meta: "Degelijke badkamers voor verhuurders en vastgoedbeheerders, snel geplaatst tussen huurders.",
      body: ["Voor verhuurde eenheden plaatsen we degelijke, onderhoudsvriendelijke badkamers en werken we snel tussen twee huurperiodes."],
      points: ["Robuuste materialen", "Prijs per type eenheid", "Korte doorlooptijd"] },
    "architecten": { h1: "Badkamers in uw ontwerp", meta: "Advies en indicatieve prijzen voor badkamers in de ontwerpfase.",
      body: ["We geven in de ontwerpfase advies over afvoer, waterdichting en een realistische prijs per badkamer."],
      points: ["Indicatieve prijs op plan", "Technisch advies", "Overleg met bouwheer"] },
  },
  faq: [["Regelen jullie ook loodgieter- en elektriciteitswerk?", "We coördineren de nodige vaklui, zodat u één aanspreekpunt heeft."], ["Werken jullie ook voor bedrijven?", "Ja, voor projectontwikkelaars, aannemers, verhuurders en architecten."], ["Is de offerte vrijblijvend?", "Ja."], ["In welke regio's werken jullie?", "In Oost-Vlaanderen, Antwerpen, West-Vlaanderen, Brussel en Henegouwen."]],
  articles: [
    { slug: "badkamer-renoveren-stappen", title: "Badkamer renoveren: de stappen op een rij", meta: "Van ontwerp tot oplevering: zo verloopt een badkamerrenovatie.",
      sections: [[null, ["Een goede badkamerrenovatie volgt een vaste volgorde: ontwerp, afbraak, leidingen, waterdichting, tegelwerk, sanitair en afwerking."]],
        ["Waarom de volgorde telt", ["Fouten in waterdichting of afvoer ziet u pas later, wanneer de tegels al liggen. Daarom besteden we veel aandacht aan wat achter de tegels zit."]]] },
    { slug: "inloopdouche-voor-en-nadelen", title: "Inloopdouche: voor- en nadelen", meta: "Is een inloopdouche iets voor uw badkamer? Comfort, onderhoud en technische voorwaarden.",
      sections: [[null, ["Een inloopdouche is ruim, toegankelijk en makkelijk schoon te houden. Ze vraagt wel een goede afwatering en een correcte helling van de vloer."]],
        ["Waar let u op?", ["De afvoer moet laag genoeg kunnen liggen en de waterdichting moet zorgvuldig gebeuren. Bij een bezoek kijken we of dat in uw badkamer kan."]]] },
  ],
  about: ["BadkamerVoordeel is het badkamermerk binnen dezelfde familie als GevelZorg en de andere Voordeel-merken. We nemen de zorg van een badkamerrenovatie over: één aanspreekpunt, één planning, een duidelijke prijs.", "We werken voor particulieren en voor ontwikkelaars, aannemers en verhuurders."],
};
