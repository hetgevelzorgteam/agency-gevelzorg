// Voorbeeldsites van PunchSite.
// Eigenaar 8 dec 2026: "ik wil op punchsite veel meer voorbeeld websites" en later: er moeten bewegende websites tussen zitten,
// geen naam die naar een bedrijf verwijst, geen kale voorbeelden, elk voorbeeld moet eruitzien als een echte website.
// Daarom: elke site heet "Uw <zaak>", beweegt, heeft een eigen getekende scène per sector en een volledige opbouw.
// Regels: duidelijk gemarkeerd als voorbeeld, geen telefoonnummers, geen adressen, geen klantenreacties of verzonnen cijfers,
// geen foto's van anderen (alleen HTML, CSS en eigen SVG), geen streepjes als scheiding, noindex (zie bouw.mjs en vercel.json).

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

// Lijniconen (24x24, stroke), eigen tekening.
const ICOON = {
  dak: '<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
  bouw: '<path d="M3 21h18"/><path d="M5 21V9l7-5 7 5v12"/><path d="M9 21v-5h6v5"/><path d="M9 11h6"/>',
  bord: '<circle cx="12" cy="12" r="7"/><path d="M3 4v6a2 2 0 0 0 4 0V4M5 10v10M19 4c-2 2-2 6 0 8v8"/>',
  koffie: '<path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5z"/><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17"/><path d="M8 3v3M12 3v3"/>',
  bed: '<path d="M3 18V7M3 13h18v5M21 18v-5a3 3 0 0 0-3-3h-7v3"/><circle cx="7" cy="10" r="2"/>',
  schaar: '<circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><path d="M8.5 8 20 18M8.5 16 20 6"/>',
  snor: '<path d="M12 12c-2-3-6-3-8 0 1 3 5 3 8 0 3 3 7 3 8 0-2-3-6-3-8 0z"/>',
  nagel: '<path d="M9 21V10a3 3 0 0 1 6 0v11"/><path d="M9 14h6"/><path d="M12 3v2"/>',
  lotus: '<path d="M12 20c-4 0-8-3-9-7 3 0 6 2 9 7 3-5 6-7 9-7-1 4-5 7-9 7z"/><path d="M12 20c-2-3-2-9 0-13 2 4 2 10 0 13z"/>',
  tand: '<path d="M7 3c-3 0-4 3-3 6l2 10c.5 2 2.5 2 3 0l1-5h4l1 5c.5 2 2.5 2 3 0l2-10c1-3 0-6-3-6-2 0-3 1-5 1S9 3 7 3z"/>',
  beweging: '<circle cx="14" cy="4" r="2"/><path d="m6 21 4-7 3 2 2-5M9 9l3-2 4 1 2 3"/>',
  bloem: '<circle cx="12" cy="9" r="2"/><path d="M12 7a3 3 0 1 1 3 2 3 3 0 1 1-1 3 3 3 0 1 1-4 0 3 3 0 1 1-1-3 3 3 0 1 1 3-2z"/><path d="M12 11v10M12 17c-2 0-4-1-5-3M12 19c2 0 4-1 5-3"/>',
  brood: '<path d="M4 11a8 4 0 0 1 16 0v8H4z"/><path d="M8 9v3M12 8v4M16 9v3"/>',
  map: '<path d="M4 7h16v13H4z"/><path d="M9 7V4h6v3M4 12h16"/>',
  passer: '<circle cx="12" cy="5" r="2"/><path d="M11 7 6 21M13 7l5 14M8 15h8"/>',
  auto: '<path d="M3 16v-4l2-5h14l2 5v4z"/><circle cx="7.5" cy="16.5" r="2"/><circle cx="16.5" cy="16.5" r="2"/><path d="M3 12h18"/>',
  taxi: '<path d="M4 16v-4l2-4h12l2 4v4z"/><circle cx="8" cy="16.5" r="2"/><circle cx="16" cy="16.5" r="2"/><path d="M10 5h4v3h-4z"/>',
  hamer: '<path d="M14 4 20 10l-3 3-6-6z"/><path d="M12 9 4 17l3 3 8-8"/>',
  druppel: '<path d="M12 3s6 7 6 11a6 6 0 0 1-12 0c0-4 6-11 6-11z"/><path d="M9 15a3 3 0 0 0 3 3"/>',
  bliksem: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  gewicht: '<path d="M6 7v10M18 7v10M3 10v4M21 10v4M6 12h12"/>',
  poot: '<circle cx="7" cy="9" r="2"/><circle cx="17" cy="9" r="2"/><circle cx="10" cy="5" r="2"/><circle cx="14" cy="5" r="2"/><path d="M8 17c0-3 2-5 4-5s4 2 4 5-2 3-4 3-4 0-4-3z"/>',
  camera: '<path d="M4 8h4l2-3h4l2 3h4v11H4z"/><circle cx="12" cy="13" r="4"/>',
  blad: '<path d="M5 19C5 9 11 4 20 4c0 9-5 15-15 15z"/><path d="M5 19 14 10"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  klok: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pijl: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  post: '<path d="M3 6h18v12H3z"/><path d="m3 7 9 6 9-6"/>',
  pin: '<path d="M12 21s-6-6-6-11a6 6 0 0 1 12 0c0 5-6 11-6 11z"/><circle cx="12" cy="10" r="2"/>',
  ster: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
};
const ic = (n, k = "") => `<svg class="ic ${k}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICOON[n]}</svg>`;
// Groot icoon binnen een scène (geneste svg).
const groot = (n, x, y, s, k = "") => `<svg x="${x}" y="${y}" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" class="${k}">${ICOON[n]}</svg>`;

// Scènes per thema (600x480). Kleuren via CSS-klassen: f-a accent, f-d donker, f-z zacht, f-w wit. Alles beweegt traag.
const vonk = (x, y, s, d) => `<path class="f-w vonk" style="--d:${d}s;transform-origin:${x}px ${y}px" d="M${x} ${y - s}C${x + s * .15} ${y - s * .15} ${x + s * .15} ${y - s * .15} ${x + s} ${y}C${x + s * .15} ${y + s * .15} ${x + s * .15} ${y + s * .15} ${x} ${y + s}C${x - s * .15} ${y + s * .15} ${x - s * .15} ${y + s * .15} ${x - s} ${y}C${x - s * .15} ${y - s * .15} ${x - s * .15} ${y - s * .15} ${x} ${y - s}z"/>`;
const SCENE = {
  stad: (n) => `<circle class="f-a zon" cx="470" cy="110" r="56"/>${[[40, 250, 70, 230], [120, 190, 90, 290], [220, 280, 60, 200], [290, 150, 110, 330], [410, 230, 80, 250], [500, 270, 70, 210]].map(([x, y, w, h], i) => `<rect class="${i % 2 ? "f-d" : "f-d zachter"}" x="${x}" y="${y}" width="${w}" height="${h}" rx="4"/>${Array.from({ length: Math.floor(h / 40) }, (_, r) => Array.from({ length: Math.floor(w / 26) }, (_, c) => `<rect class="f-a raam" style="--d:${((i * 7 + r * 3 + c * 5) % 11) * .6}s" x="${x + 10 + c * 26}" y="${y + 18 + r * 40}" width="12" height="16" rx="2"/>`).join("")).join("")}`).join("")}<g class="kraan"><path class="s-a" d="M330 150V40h170M330 60l60-20M470 40v60" fill="none" stroke-width="6"/><rect class="f-a slinger" x="458" y="100" width="24" height="18" rx="3"/></g><circle class="f-w medaille" cx="160" cy="120" r="66"/>${groot(n, 112, 72, 96, "c-d")}`,
  zee: (n) => `<circle class="f-a zon pulse" cx="300" cy="200" r="90"/><circle class="f-w zachter" cx="300" cy="200" r="130"/>${[0, 1, 2].map((i) => `<path class="${["f-z", "f-a zachter", "f-d"][i]} golf" style="--d:${i * 1.4}s" d="M-300 ${300 + i * 50}q75 -30 150 0t150 0t150 0t150 0t150 0t150 0t150 0t150 0V480H-300z"/>`).join("")}<g class="dobber"><path class="f-w" d="M250 300h100l-15 22h-70z"/><path class="s-d" d="M300 300v-60" stroke-width="4"/><path class="f-a" d="M302 242l40 30h-40z"/></g>${groot(n, 470, 40, 80, "c-w")}`,
  stoom: (n) => `<circle class="f-z" cx="300" cy="260" r="200"/><ellipse class="f-d zachter" cx="300" cy="400" rx="210" ry="34"/><ellipse class="f-w" cx="300" cy="380" rx="190" ry="40"/><circle class="f-w medaille" cx="300" cy="300" r="110"/>${groot(n, 220, 220, 160, "c-d")}${[0, 1, 2].map((i) => `<path class="s-a stoom" style="--d:${i * 1.1}s" d="M${255 + i * 45} 170c-20-25 20-45 0-70s20-45 0-70" fill="none" stroke-width="8" stroke-linecap="round"/>`).join("")}${vonk(110, 120, 16, 0)}${vonk(500, 160, 12, 1.2)}`,
  glans: (n) => `${[[120, 120, 90], [470, 140, 70], [380, 380, 110], [130, 380, 60]].map(([x, y, r], i) => `<circle class="${i % 2 ? "f-a" : "f-z"} bokeh" style="--d:${i * 1.5}s" cx="${x}" cy="${y}" r="${r}"/>`).join("")}<circle class="f-w medaille" cx="300" cy="240" r="130"/>${groot(n, 205, 145, 190, "c-d")}${vonk(420, 90, 26, 0)}${vonk(170, 280, 18, .8)}${vonk(470, 330, 22, 1.6)}${vonk(250, 70, 14, 2.2)}`,
  natuur: (n) => `<circle class="f-a zon" cx="460" cy="120" r="64"/><path class="f-z" d="M0 330q150-120 300-20t300-40V480H0z"/><path class="f-a zachter" d="M0 380q200-90 380 0t220-30V480H0z"/><path class="f-d" d="M0 430q150-40 300 0t300 0V480H0z"/>${[0, 1, 2, 3, 4].map((i) => `<ellipse class="${i % 2 ? "f-a" : "f-d"} blaadje" style="--d:${i * 1.3}s;--x:${60 + i * 110}px" cx="0" cy="0" rx="12" ry="6"/>`).join("")}<circle class="f-w medaille" cx="180" cy="190" r="80"/>${groot(n, 128, 138, 104, "c-d")}`,
  zorg: (n) => `<circle class="f-z" cx="300" cy="240" r="210"/><circle class="f-w zachter pulse" cx="300" cy="240" r="160"/><polyline class="s-a ecg" points="20,300 150,300 180,250 210,350 240,200 270,330 300,300 580,300" fill="none" stroke-width="7" stroke-linejoin="round" stroke-linecap="round"/><circle class="f-w medaille" cx="300" cy="190" r="90"/>${groot(n, 240, 130, 120, "c-d")}${vonk(470, 120, 16, .5)}`,
  kantoor: (n) => `<rect class="f-z" x="60" y="60" width="480" height="360" rx="26"/>${[0, 1, 2].map((i) => `<g class="papier" style="--d:${i * 1.2}s"><rect class="f-w" x="${110 + i * 40}" y="${110 + i * 30}" width="200" height="250" rx="14"/>${[0, 1, 2, 3].map((r) => `<rect class="f-d zachter" x="${130 + i * 40}" y="${150 + i * 30 + r * 30}" width="${160 - r * 25}" height="10" rx="5"/>`).join("")}</g>`).join("")}${[0, 1, 2, 3].map((i) => `<rect class="f-a staaf" style="--d:${i * .25}s" x="${380 + i * 36}" y="${250 - i * 34}" width="24" height="${130 + i * 34}" rx="6"/>`).join("")}<polyline class="s-d lijn" points="370,260 410,230 450,240 490,180 530,150" fill="none" stroke-width="6" stroke-linecap="round"/><circle class="f-a medaille" cx="470" cy="110" r="46"/>${groot(n, 440, 80, 60, "c-w")}`,
  energie: (n) => `<circle class="s-a draai" cx="300" cy="230" r="190" fill="none" stroke-width="4" stroke-dasharray="10 16"/><circle class="s-a draai omgekeerd" cx="300" cy="230" r="150" fill="none" stroke-width="3" stroke-dasharray="4 12"/><circle class="f-d" cx="300" cy="230" r="110"/>${groot(n, 230, 160, 140, "c-a pulse")}<g class="paneel">${[0, 1, 2].map((r) => [0, 1, 2, 3].map((c) => `<rect class="f-d zachter" x="${380 + c * 44 - r * 10}" y="${360 + r * 30}" width="40" height="26" rx="3"/>`).join("")).join("")}</g>${vonk(110, 110, 20, 0)}${vonk(500, 100, 14, .9)}`,
  weg: (n) => `<rect class="f-d" x="0" y="330" width="600" height="150"/><rect class="f-z zachter" x="0" y="320" width="600" height="12"/><g class="strepen">${Array.from({ length: 10 }, (_, i) => `<rect class="f-a" x="${i * 120 - 60}" y="400" width="70" height="10" rx="5"/>`).join("")}</g>${[[30, 200, 80], [120, 150, 70], [200, 230, 60], [420, 170, 90], [520, 210, 70]].map(([x, y, w]) => `<rect class="f-d zachter" x="${x}" y="${y}" width="${w}" height="${330 - y}" rx="4"/>`).join("")}<circle class="f-a zon" cx="320" cy="140" r="60"/><g class="rijder"><circle class="f-w medaille" cx="300" cy="300" r="70"/>${groot(n, 255, 255, 90, "c-d")}</g>`,
  dier: (n) => `<circle class="f-z" cx="300" cy="240" r="200"/>${Array.from({ length: 7 }, (_, i) => `<g class="spoor" style="--d:${i * .45}s" transform="translate(${70 + i * 70} ${380 - (i % 2) * 40 - i * 22}) rotate(-20)">${groot("poot", -16, -16, 32, "c-a")}</g>`).join("")}<circle class="f-w medaille" cx="300" cy="200" r="100"/>${groot(n, 235, 135, 130, "c-d")}${vonk(470, 110, 18, .4)}`,
  lens: (n) => `<circle class="f-d" cx="300" cy="240" r="200"/>${[170, 135, 100].map((r, i) => `<circle class="s-a draai ${i % 2 ? "omgekeerd" : ""}" cx="300" cy="240" r="${r}" fill="none" stroke-width="${10 - i * 3}" stroke-dasharray="${30 + i * 10} ${18 + i * 6}"/>`).join("")}<circle class="f-w medaille flits" cx="300" cy="240" r="70"/>${groot(n, 255, 195, 90, "c-d")}${vonk(110, 90, 24, 0)}${vonk(500, 400, 16, 1)}`,
  hout: (n) => `${[0, 1, 2, 3, 4].map((i) => `<rect class="${i % 2 ? "f-a" : "f-a zachter"} plank" style="--d:${i * .3}s" x="40" y="${70 + i * 72}" width="520" height="60" rx="10"/><path class="s-d nerf" d="M60 ${90 + i * 72}c100 10 200-10 300 4s150 6 180-2" fill="none" stroke-width="2"/>`).join("")}<circle class="f-w medaille" cx="300" cy="240" r="96"/>${groot(n, 240, 180, 120, "c-d")}`,
  kracht: (n) => `<g class="snelheid">${Array.from({ length: 8 }, (_, i) => `<rect class="${i % 2 ? "f-a" : "f-z"}" x="${-200 + i * 110}" y="-40" width="34" height="560" transform="skewX(-20)"/>`).join("")}</g><circle class="f-d" cx="300" cy="240" r="150"/><circle class="s-a pulse" cx="300" cy="240" r="180" fill="none" stroke-width="6"/>${groot(n, 210, 150, 180, "c-a")}`,
};
const scene = (thema, icoon, extra = "") => `<svg class="scene ${extra}" viewBox="0 0 600 480" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${SCENE[thema](icoon)}</svg>`;

// Sfeerbeeld: duotoon vlak met herhaald icoonpatroon en groot icoon, traag inzoomend (in plaats van foto's van anderen).
const sfeer = (v, tekst, i) => `<figure class="sfeer toon" style="--d:${i}"><div class="sfeer-beeld s${i % 3}"><svg class="patroon" aria-hidden="true"><defs><pattern id="p-${v.slug}-${i}" width="64" height="64" patternUnits="userSpaceOnUse" patternTransform="rotate(${i * 15})">${groot(v.icoon, 18, 18, 28)}</pattern></defs><rect width="100%" height="100%" fill="url(#p-${v.slug}-${i})"/></svg>${ic(i % 2 ? v.icoon : SFEER_ICOON[i % SFEER_ICOON.length], "sfeer-ic")}</div><figcaption>${esc(tekst)}</figcaption></figure>`;
const SFEER_ICOON = ["ster", "check", "klok"];

const KOPFONT = { grotesk: '"Space Grotesk",Inter,sans-serif', schreef: '"Playfair Display",Georgia,serif', smal: '"Barlow Condensed","Arial Narrow",sans-serif', inter: "Inter,system-ui,sans-serif" };

// titel: hoe het voorbeeld in de galerij heet. naam: wat er op de site staat ("Uw ..."), nooit een bedrijfsnaam.
// beweging: "film" (bewegende film in de kop), "3d" (draaiende 3D kop) of "" (animatie zonder extra).
export const VOORBEELDEN = [
  { slug: "dakwerker", titel: "Dakwerker", naam: "Uw Dakwerken", sector: "bouw", soort: "Dakwerken", icoon: "dak", scene: "stad", opmaak: "split", font: "smal", pakket: "professional", beweging: "film", kleuren: ["#14213d", "#f59e0b", "#fff1d6", "#f7f8fb"], regio: "Regio Gent",
    kop: "Een dak dat jaren meegaat", sub: "Nieuwe daken, renovatie en herstellingen voor particulieren en syndici. Duidelijke offerte, propere werf.",
    diensten: [["Nieuw dak", "Hellende en platte daken, volledig afgewerkt."], ["Dakrenovatie", "Isolatie, nieuwe pannen en een dichte afwerking."], ["Herstellingen", "Lekken, goten en loodwerk snel opgelost."], ["Dakramen", "Meer licht onder het dak, netjes ingewerkt."]],
    over: "We werken met een vaste ploeg en vertellen vooraf wat er gebeurt, wat het kost en hoe lang het duurt.", sfeer: ["Hellend dak", "Plat dak", "Goten en zink"], blok: ["stappen", "Zo werken we", [["Plaatsbezoek", "We bekijken uw dak en luisteren naar uw vraag."], ["Offerte", "Een duidelijke prijs per onderdeel."], ["Uitvoering", "Op de afgesproken datum, met een propere werf."], ["Oplevering", "Samen nakijken en afronden."]]] },
  { slug: "aannemer", titel: "Aannemer", naam: "Uw Bouwbedrijf", sector: "bouw", soort: "Bouwbedrijf", icoon: "bouw", scene: "stad", opmaak: "vol", font: "grotesk", pakket: "ultra", beweging: "3d", kleuren: ["#1f2937", "#facc15", "#fef9c3", "#f9fafb"], regio: "Regio Antwerpen",
    kop: "Van plan tot sleutel", sub: "Nieuwbouw en totaalrenovatie met één aanspreekpunt. U weet altijd waar uw werf staat.",
    diensten: [["Nieuwbouw", "Ruwbouw en afwerking in één hand."], ["Totaalrenovatie", "Van strippen tot schilderklaar."], ["Uitbreiding", "Een extra leefruimte die past bij uw woning."], ["Gevelwerk", "Reinigen, voegen en isoleren."]],
    over: "Eén vaste werfleider volgt uw project op en houdt u wekelijks op de hoogte.", sfeer: ["Ruwbouw", "Afwerking", "Sleutel op de deur"], blok: ["stappen", "Uw project in vier stappen", [["Kennismaking", "Uw plannen en budget op tafel."], ["Ontwerp en prijs", "Samen met uw architect, met een heldere raming."], ["Werf", "Wekelijks een korte stand van zaken."], ["Sleutel", "Oplevering met een volledige nazorglijst."]]] },
  { slug: "bistro", titel: "Bistro", naam: "Uw Bistro", sector: "horeca", soort: "Bistro", icoon: "bord", scene: "stoom", opmaak: "magazine", font: "schreef", pakket: "basic", beweging: "film", kleuren: ["#3b0d11", "#e9a03b", "#fbeee0", "#fffaf3"], regio: "Brugge",
    kop: "Eerlijke keuken, elke dag vers", sub: "Seizoensgerechten met producten van hier. Reserveer uw tafel online.",
    diensten: [["Lunch", "Een wisselende dagschotel en lichte gerechten."], ["Diner", "Een korte kaart die met het seizoen meegaat."], ["Groepen", "Een aparte ruimte voor feesten tot dertig personen."], ["Afhaal", "Uw favorieten om mee te nemen."]],
    over: "Een kleine kaart, goed gekookt. We kopen bij boeren en vissers uit de buurt.", sfeer: ["Van het seizoen", "Wijn bij elk gerecht", "Terras in de zomer"], blok: ["menu", "Van de kaart", [["Kroketten van grijze garnalen", "€16"], ["Stoofvlees met frietjes", "€22"], ["Vis van de dag", "€26"], ["Dame blanche", "€9"]]] },
  { slug: "koffiebar", titel: "Koffiebar", naam: "Uw Koffiebar", sector: "horeca", soort: "Koffiebar", icoon: "koffie", scene: "stoom", opmaak: "kaart", font: "grotesk", pakket: "basic", beweging: "", kleuren: ["#2b1b17", "#ff7a59", "#ffe8df", "#fff9f6"], regio: "Leuven",
    kop: "Uw vaste koffiestop", sub: "Specialty koffie, huisgemaakt gebak en een rustige plek om te werken.",
    diensten: [["Koffie", "Bonen van een kleine branderij, elke week vers."], ["Gebak", "Elke ochtend zelf gebakken."], ["Ontbijt", "Granola, toast en eieren tot de middag."], ["Werkplek", "Wifi, stopcontacten en rust."]],
    over: "Een koffiebar waar je even blijft zitten. Iedereen welkom, laptop ook.", sfeer: ["Vers gebrand", "Zelf gebakken", "Rustig werken"], blok: ["menu", "Favorieten", [["Cappuccino", "€3,80"], ["Flat white", "€4,20"], ["Bananenbrood", "€3,50"], ["Ontbijtbord", "€12,50"]]] },
  { slug: "hotel", titel: "Hotel aan zee", naam: "Uw Hotel", sector: "horeca", soort: "Hotel", icoon: "bed", scene: "zee", opmaak: "vol", font: "schreef", pakket: "ultra", beweging: "film", kleuren: ["#0b3954", "#7cc6e8", "#e0f1fa", "#f7fbfd"], regio: "Aan zee",
    kop: "Wakker worden met zicht op zee", sub: "Een klein hotel met lichte kamers, ontbijt met lokale producten en het strand op wandelafstand.",
    diensten: [["Kamers", "Lichte kamers, sommige met zeezicht."], ["Ontbijt", "Elke ochtend een vers buffet."], ["Fietsen", "Gratis fietsen om de kust te verkennen."], ["Arrangementen", "Weekendjes weg met diner inbegrepen."]],
    over: "Een rustige uitvalsbasis aan zee, persoonlijk en zonder poespas.", sfeer: ["Kamer met zeezicht", "Ontbijt", "Strand om de hoek"], blok: ["menu", "Kamers vanaf", [["Standaard kamer", "€109"], ["Kamer met zeezicht", "€139"], ["Familiekamer", "€159"], ["Ontbijt per persoon", "€18"]]] },
  { slug: "kapsalon", titel: "Kapsalon", naam: "Uw Kapsalon", sector: "kappers", soort: "Kapsalon", icoon: "schaar", scene: "glans", opmaak: "magazine", font: "schreef", pakket: "basic", beweging: "3d", kleuren: ["#1a1a1a", "#ff6fa8", "#ffe4ef", "#fffafc"], regio: "Kortrijk",
    kop: "Haar dat bij u past", sub: "Knippen, kleuren en stylen met aandacht. Boek uw afspraak online, ook buiten de openingsuren.",
    diensten: [["Knippen", "Voor dames, heren en kinderen."], ["Kleuren", "Van subtiele balayage tot een volledig nieuwe kleur."], ["Styling", "Voor een feest, trouw of fotoshoot."], ["Verzorging", "Behandelingen die uw haar gezond houden."]],
    over: "Een salon waar u rustig de tijd krijgt. We luisteren eerst, dan pas de schaar.", sfeer: ["Balayage", "Strak geknipt", "Feestkapsel"], blok: ["menu", "Prijslijst", [["Knippen dames", "€38"], ["Knippen heren", "€26"], ["Kleuren", "vanaf €55"], ["Balayage", "vanaf €95"]]] },
  { slug: "barbier", titel: "Barbier", naam: "Uw Barbershop", sector: "kappers", soort: "Barbier", icoon: "snor", scene: "kracht", opmaak: "vol", font: "smal", pakket: "basic", beweging: "", kleuren: ["#111111", "#c8a165", "#f3ead9", "#faf7f2"], regio: "Hasselt",
    kop: "Strak geknipt, rustig geschoren", sub: "Klassieke herenkapper met fades, baardverzorging en hete handdoeken.",
    diensten: [["Knippen", "Klassiek of modern, met schaar of tondeuse."], ["Fade", "Strak opgebouwd, precies afgewerkt."], ["Baard", "Trimmen, vormen en verzorgen."], ["Scheren", "Met mes en hete handdoek."]],
    over: "Geen haast, goed gereedschap en een kop koffie terwijl u wacht.", sfeer: ["Skin fade", "Baard in vorm", "Hete handdoek"], blok: ["menu", "Prijzen", [["Knippen", "€25"], ["Fade", "€28"], ["Baard", "€18"], ["Knippen en baard", "€40"]]] },
  { slug: "nagelstudio", titel: "Nagelstudio", naam: "Uw Nagelstudio", sector: "schoonheid", soort: "Nagelstudio", icoon: "nagel", scene: "glans", opmaak: "kaart", font: "grotesk", pakket: "basic", beweging: "film", kleuren: ["#4a1942", "#f472b6", "#fce7f3", "#fff7fb"], regio: "Mechelen",
    kop: "Nagels om naar te kijken", sub: "Gellak, acryl en nail art, netjes en met zorg gezet. Reserveer online.",
    diensten: [["Gellak", "Tot drie weken glans, zonder afbladderen."], ["Acryl", "Verlengingen in elke vorm."], ["Nail art", "Van subtiel tot opvallend."], ["Pedicure", "Verzorging en lak voor uw voeten."]],
    over: "Een rustige studio met hygiëne als eerste regel. Alle materiaal wordt na elke klant gereinigd.", sfeer: ["Gellak", "Nail art", "French"], blok: ["menu", "Prijslijst", [["Gellak handen", "€35"], ["Acryl set", "€55"], ["Opvullen", "€40"], ["Pedicure met lak", "€45"]]] },
  { slug: "schoonheidssalon", titel: "Schoonheidssalon", naam: "Uw Salon", sector: "schoonheid", soort: "Schoonheidssalon", icoon: "lotus", scene: "natuur", opmaak: "split", font: "schreef", pakket: "professional", beweging: "3d", kleuren: ["#33403a", "#9cbf7f", "#edf3e4", "#fbfcf8"], regio: "Aalst",
    kop: "Tijd voor uzelf", sub: "Gezichtsverzorging, massage en ontharing in een rustige omgeving.",
    diensten: [["Gezichtsverzorging", "Afgestemd op uw huidtype."], ["Massage", "Ontspannend of gericht op spanning."], ["Ontharing", "Met wax of suiker."], ["Cadeaubon", "Een moment rust om te schenken."]],
    over: "Een kleine praktijk met één behandelkamer, zodat u altijd de volle aandacht krijgt.", sfeer: ["Gezichtsverzorging", "Massage", "Rust"], blok: ["menu", "Behandelingen", [["Gezichtsverzorging", "€65"], ["Rugmassage", "€45"], ["Volledige massage", "€75"], ["Wenkbrauwen", "€15"]]] },
  { slug: "kinesist", titel: "Kinesitherapeut", naam: "Uw Kinepraktijk", sector: "zorg", soort: "Kinesitherapie", icoon: "beweging", scene: "zorg", opmaak: "split", font: "inter", pakket: "professional", beweging: "", kleuren: ["#0f3d3e", "#2dd4bf", "#d5f5f0", "#f5fbfa"], regio: "Roeselare",
    kop: "Weer vlot bewegen", sub: "Kinesitherapie na een blessure, operatie of bij rugpijn. Afspraak op doktersvoorschrift.",
    diensten: [["Sportkine", "Herstel en terugkeer naar uw sport."], ["Rug en nek", "Oefentherapie die blijft werken."], ["Revalidatie", "Na een operatie, stap voor stap."], ["Aan huis", "Als u zich niet kunt verplaatsen."]],
    over: "We werken met een vast schema en geven u oefeningen mee voor thuis.", sfeer: ["Oefentherapie", "Sportherstel", "Begeleiding"], blok: ["uren", "Consultaties", [["Maandag tot donderdag", "8u tot 20u"], ["Vrijdag", "8u tot 17u"], ["Zaterdag", "9u tot 12u"], ["Zondag", "gesloten"]]] },
  { slug: "tandarts", titel: "Tandarts", naam: "Uw Tandartspraktijk", sector: "zorg", soort: "Tandarts", icoon: "tand", scene: "zorg", opmaak: "kaart", font: "inter", pakket: "professional", beweging: "3d", kleuren: ["#0c2d48", "#38bdf8", "#e0f2fe", "#f8fcff"], regio: "Sint Niklaas",
    kop: "Een gezond gebit, zonder stress", sub: "Algemene tandzorg voor het hele gezin, met tijd voor uw vragen.",
    diensten: [["Controle", "Een jaarlijkse check en reiniging."], ["Kinderen", "Rustig kennismaken met de tandarts."], ["Esthetiek", "Witter tanden en herstel van kleine schade."], ["Dringende zorg", "Voor pijn houden we elke dag tijd vrij."]],
    over: "We leggen uit wat we zien en wat het kost, vóór we beginnen.", sfeer: ["Controle", "Kindvriendelijk", "Stralende lach"], blok: ["uren", "Openingsuren", [["Maandag, woensdag en vrijdag", "9u tot 18u"], ["Dinsdag en donderdag", "13u tot 20u"], ["Zaterdag", "op afspraak"], ["Zondag", "gesloten"]]] },
  { slug: "bloemist", titel: "Bloemist", naam: "Uw Bloemenwinkel", sector: "winkels", soort: "Bloemist", icoon: "bloem", scene: "natuur", opmaak: "magazine", font: "schreef", pakket: "basic", beweging: "film", kleuren: ["#3d2645", "#e76f51", "#fde2d6", "#fffaf7"], regio: "Lier",
    kop: "Bloemen voor elk moment", sub: "Boeketten, plantjes en rouwwerk, met de hand gemaakt. Bestel en haal af in de winkel.",
    diensten: [["Boeketten", "Elke dag vers samengesteld."], ["Huwelijk", "Bruidsboeket en versiering op maat."], ["Rouwwerk", "Met zorg en op tijd."], ["Planten", "Voor binnen en buiten."]],
    over: "We kopen elke week op de veiling en werken met wat het seizoen biedt.", sfeer: ["Boeket", "Bruidswerk", "Seizoensbloemen"], blok: ["menu", "Boeketten", [["Klein boeket", "€25"], ["Middelgroot boeket", "€40"], ["Groot boeket", "€60"], ["Rouwstuk", "vanaf €75"]]] },
  { slug: "bakker", titel: "Bakker", naam: "Uw Bakkerij", sector: "winkels", soort: "Bakkerij", icoon: "brood", scene: "stoom", opmaak: "kaart", font: "grotesk", pakket: "basic", beweging: "", kleuren: ["#3e2a14", "#e0a458", "#f8ead6", "#fffbf4"], regio: "Tienen",
    kop: "Elke ochtend vers uit de oven", sub: "Desembrood, koffiekoeken en taarten. Bestel online en haal af wanneer het u past.",
    diensten: [["Brood", "Desem, volkoren en spelt, traag gerezen."], ["Koffiekoeken", "Met echte boter."], ["Taarten", "Voor verjaardagen en feesten, op bestelling."], ["Ontbijtmand", "Aan huis geleverd in de buurt."]],
    over: "We bakken met de hand en met tijd. Zo smaakt brood zoals het hoort.", sfeer: ["Desembrood", "Koffiekoeken", "Feesttaart"], blok: ["uren", "Openingsuren", [["Dinsdag tot vrijdag", "7u tot 18u"], ["Zaterdag", "7u tot 16u"], ["Zondag", "7u tot 12u"], ["Maandag", "gesloten"]]] },
  { slug: "boekhouder", titel: "Boekhouder", naam: "Uw Boekhoudkantoor", sector: "vrije-beroepen", soort: "Boekhouding", icoon: "map", scene: "kantoor", opmaak: "split", font: "inter", pakket: "professional", beweging: "3d", kleuren: ["#172554", "#60a5fa", "#dbeafe", "#f8fafc"], regio: "Oost Vlaanderen",
    kop: "Uw cijfers, helder en op tijd", sub: "Boekhouding en fiscaliteit voor zelfstandigen en kleine vennootschappen. Digitaal waar het kan, persoonlijk waar het moet.",
    diensten: [["Boekhouding", "Digitaal aanleveren, wij doen de rest."], ["Btw", "Aangiftes op tijd, zonder zorgen."], ["Jaarrekening", "Duidelijk uitgelegd, niet alleen ingediend."], ["Starters", "Advies bij de start van uw zaak."]],
    over: "Een vaste dossierbeheerder die uw zaak kent en snel antwoordt.", sfeer: ["Digitaal dossier", "Btw op tijd", "Persoonlijk advies"], blok: ["stappen", "Starten bij ons", [["Gesprek", "We bekijken samen uw situatie."], ["Voorstel", "Een vaste prijs per maand."], ["Overstap", "Wij regelen het met uw vorige boekhouder."], ["Opvolging", "Elk kwartaal een kort overzicht."]]] },
  { slug: "architect", titel: "Architect", naam: "Uw Architectenbureau", sector: "vrije-beroepen", soort: "Architectuur", icoon: "passer", scene: "kantoor", opmaak: "magazine", font: "grotesk", pakket: "ultra", beweging: "film", kleuren: ["#111827", "#9ca3af", "#eeeeee", "#fafafa"], regio: "Vlaams Brabant",
    kop: "Ruimte die klopt", sub: "Architectuur voor nieuwbouw en renovatie, met oog voor licht, budget en duurzaamheid.",
    diensten: [["Nieuwbouw", "Van eerste schets tot oplevering."], ["Renovatie", "Bestaande woningen nieuw leven geven."], ["Interieur", "Indeling en maatwerk die samenhangen."], ["Vergunning", "Wij regelen het dossier."]],
    over: "Een klein bureau, zodat de architect die u ontmoet ook uw plan tekent.", sfeer: ["Schets", "Licht en ruimte", "Maatwerk"], blok: ["stappen", "Werkwijze", [["Kennismaking", "Uw wensen, uw perceel en uw budget."], ["Schets", "Eerste ideeën om samen te bespreken."], ["Ontwerp", "Plannen en vergunningsdossier."], ["Werf", "Opvolging tot de oplevering."]]] },
  { slug: "garage", titel: "Garage", naam: "Uw Garage", sector: "auto-transport", soort: "Garage", icoon: "auto", scene: "weg", opmaak: "vol", font: "smal", pakket: "professional", beweging: "3d", kleuren: ["#0f172a", "#ef4444", "#fee2e2", "#f8fafc"], regio: "Genk",
    kop: "Uw auto in vertrouwde handen", sub: "Onderhoud, herstellingen en banden voor alle merken. Vraag online een afspraak.",
    diensten: [["Onderhoud", "Volgens het boekje van uw merk."], ["Herstellingen", "Eerst een prijs, dan pas aan de slag."], ["Banden", "Wisselen, stockeren en balanceren."], ["Keuring", "Wij maken uw auto klaar."]],
    over: "U krijgt eerst een prijs. Pas na uw akkoord beginnen we.", sfeer: ["Onderhoud", "Banden", "Klaar voor keuring"], blok: ["uren", "Openingsuren", [["Maandag tot vrijdag", "8u tot 18u"], ["Zaterdag", "9u tot 12u"], ["Zondag", "gesloten"], ["Pech", "via het formulier"]]] },
  { slug: "taxi", titel: "Taxi en vervoer", naam: "Uw Taxi", sector: "auto-transport", soort: "Taxi", icoon: "taxi", scene: "weg", opmaak: "kaart", font: "grotesk", pakket: "basic", beweging: "film", kleuren: ["#111111", "#fbbf24", "#fef3c7", "#fafaf9"], regio: "Regio Brussel",
    kop: "Altijd veilig thuis", sub: "Luchthavenritten, zakelijk vervoer en nachtritten. Reserveer online met een vaste prijs.",
    diensten: [["Luchthaven", "Op tijd aan de terminal, met bagagehulp."], ["Zakelijk", "Vervoer voor uw gasten en medewerkers."], ["Nachtritten", "Na een feest veilig naar huis."], ["Groepen", "Busjes tot acht personen."]],
    over: "Propere wagens, vaste prijzen en chauffeurs die de weg kennen.", sfeer: ["Luchthaven", "Zakelijk", "Nachtrit"], blok: ["menu", "Vaste prijzen", [["Luchthaven Zaventem", "vanaf €55"], ["Binnen de stad", "vanaf €18"], ["Per wachtuur", "€30"], ["Busje tot acht", "vanaf €75"]]] },
  { slug: "schrijnwerker", titel: "Schrijnwerker", naam: "Uw Schrijnwerkerij", sector: "ambacht", soort: "Schrijnwerk", icoon: "hamer", scene: "hout", opmaak: "magazine", font: "schreef", pakket: "professional", beweging: "", kleuren: ["#2f241d", "#c08552", "#f3e3d3", "#fcf8f4"], regio: "Kempen",
    kop: "Maatwerk in hout", sub: "Keukens, kasten en trappen, gemaakt in ons eigen atelier en netjes geplaatst.",
    diensten: [["Keukens", "Op maat van uw ruimte en uw manier van koken."], ["Kasten", "Inbouw tot in de hoek."], ["Trappen", "Stevig, stil en mooi afgewerkt."], ["Ramen en deuren", "In hout of aluminium."]],
    over: "Alles wordt getekend, gemaakt en geplaatst door dezelfde mensen.", sfeer: ["Keuken op maat", "Inbouwkast", "Trap"], blok: ["stappen", "Van idee tot plaatsing", [["Opmeting", "We meten bij u thuis."], ["Ontwerp", "Een tekening en een vaste prijs."], ["Atelier", "Gemaakt in ons eigen atelier."], ["Plaatsing", "Netjes geplaatst en afgewerkt."]]] },
  { slug: "loodgieter", titel: "Loodgieter", naam: "Uw Sanitair", sector: "ambacht", soort: "Loodgieter", icoon: "druppel", scene: "zee", opmaak: "split", font: "grotesk", pakket: "basic", beweging: "3d", kleuren: ["#0c4a6e", "#22d3ee", "#cffafe", "#f6fdff"], regio: "Regio Leuven",
    kop: "Lek? Verstopt? Wij komen", sub: "Sanitair, verwarming en herstellingen. Vraag online een interventie, wij plannen snel.",
    diensten: [["Herstellingen", "Lekken en verstoppingen snel opgelost."], ["Badkamer", "Nieuwe badkamer, volledig geplaatst."], ["Verwarming", "Ketels, radiatoren en onderhoud."], ["Ontkalker", "Zacht water voor uw hele woning."]],
    over: "We zeggen vooraf wat een interventie kost, zodat u niet schrikt.", sfeer: ["Badkamer", "Verwarming", "Snelle herstelling"], blok: ["menu", "Richtprijzen", [["Verplaatsing", "€45"], ["Per werkuur", "€55"], ["Ketelonderhoud", "€110"], ["Ontstopping", "vanaf €95"]]] },
  { slug: "elektricien", titel: "Elektricien", naam: "Uw Elektro", sector: "ambacht", soort: "Elektricien", icoon: "bliksem", scene: "energie", opmaak: "vol", font: "grotesk", pakket: "basic", beweging: "film", kleuren: ["#1e1b4b", "#a3e635", "#ecfccb", "#fafff4"], regio: "Limburg",
    kop: "Veilige stroom, slim geregeld", sub: "Nieuwe installaties, keuringen, laadpalen en zonnepanelen.",
    diensten: [["Installatie", "Nieuwbouw en renovatie, keuringsklaar."], ["Laadpaal", "Thuis laden, netjes geplaatst."], ["Zonnepanelen", "Advies en plaatsing."], ["Domotica", "Licht en verwarming slim gestuurd."]],
    over: "We werken netjes, testen alles na en laten uw installatie veilig achter.", sfeer: ["Laadpaal", "Zonnepanelen", "Slim huis"], blok: ["stappen", "Zo gaat het", [["Vraag", "Vertel kort wat u nodig hebt."], ["Bezoek", "We bekijken de situatie ter plaatse."], ["Offerte", "Een vaste prijs, zonder verrassingen."], ["Plaatsing", "Uitgevoerd en getest."]]] },
  { slug: "tuinaannemer", titel: "Tuinaannemer", naam: "Uw Tuinaanleg", sector: "ambacht", soort: "Tuinaanleg", icoon: "blad", scene: "natuur", opmaak: "split", font: "grotesk", pakket: "professional", beweging: "film", kleuren: ["#14532d", "#84cc16", "#ecfccb", "#f9fdf4"], regio: "Waasland",
    kop: "Een tuin om in te leven", sub: "Ontwerp, aanleg en onderhoud van tuinen, terrassen en opritten.",
    diensten: [["Ontwerp", "Een plan dat past bij uw huis en uw tijd."], ["Aanleg", "Beplanting, gazon en verlichting."], ["Terras en oprit", "Klinkers, natuursteen of hout."], ["Onderhoud", "Snoeien en maaien op vaste momenten."]],
    over: "We planten wat hier goed groeit, zodat uw tuin mooi blijft met weinig werk.", sfeer: ["Terras", "Beplanting", "Onderhoud"], blok: ["stappen", "Zo pakken we het aan", [["Bezoek", "We bekijken uw tuin en uw wensen."], ["Plan", "Een ontwerp met een duidelijke prijs."], ["Aanleg", "Netjes en op de afgesproken tijd."], ["Nazorg", "Onderhoud als u dat wenst."]]] },
  { slug: "personal-trainer", titel: "Personal trainer", naam: "Uw Studio", sector: "andere", soort: "Personal training", icoon: "gewicht", scene: "kracht", opmaak: "vol", font: "smal", pakket: "basic", beweging: "3d", kleuren: ["#0a0a0a", "#f97316", "#ffedd5", "#fffaf5"], regio: "Gent",
    kop: "Sterker, stap voor stap", sub: "Personal training en kleine groepen, met een schema dat bij u past.",
    diensten: [["Personal training", "Eén op één, volledig op maat."], ["Duo training", "Samen trainen, samen volhouden."], ["Kleine groep", "Maximum zes personen."], ["Voeding", "Eenvoudig advies dat werkt."]],
    over: "Geen grote zaal, wel persoonlijke begeleiding en een plan dat u volhoudt.", sfeer: ["Kracht", "Conditie", "Samen trainen"], blok: ["menu", "Tarieven", [["Losse sessie", "€55"], ["Tienbeurtenkaart", "€480"], ["Duo per persoon", "€35"], ["Groepsles", "€15"]]] },
  { slug: "trimsalon", titel: "Hondentrimsalon", naam: "Uw Trimsalon", sector: "andere", soort: "Trimsalon", icoon: "poot", scene: "dier", opmaak: "kaart", font: "grotesk", pakket: "basic", beweging: "", kleuren: ["#3f2d5c", "#fb923c", "#ffedd5", "#fffaf6"], regio: "Dendermonde",
    kop: "Een frisse vacht, een blije hond", sub: "Wassen, knippen en trimmen voor alle rassen, rustig en zonder stress.",
    diensten: [["Wassen", "Met shampoo voor zijn vacht."], ["Knippen", "In de rasstandaard of naar wens."], ["Trimmen", "Met de hand, voor ruwharige honden."], ["Nagels", "Kort en zonder gedoe."]],
    over: "Eén hond tegelijk, zodat het rustig blijft in de salon.", sfeer: ["Wasbeurt", "Knippen", "Klaar om te spelen"], blok: ["menu", "Prijzen", [["Kleine hond", "vanaf €40"], ["Middelgrote hond", "vanaf €55"], ["Grote hond", "vanaf €70"], ["Nagels knippen", "€10"]]] },
  { slug: "fotograaf", titel: "Fotograaf", naam: "Uw Fotostudio", sector: "andere", soort: "Fotografie", icoon: "camera", scene: "lens", opmaak: "magazine", font: "schreef", pakket: "professional", beweging: "film", kleuren: ["#18181b", "#eab308", "#fef9c3", "#fafaf9"], regio: "Heel Vlaanderen",
    kop: "Beelden die blijven", sub: "Huwelijken, gezinnen en bedrijven, met natuurlijk licht en weinig poseren.",
    diensten: [["Huwelijk", "De hele dag, van voorbereiding tot feest."], ["Gezin", "Buiten, ontspannen en echt."], ["Bedrijf", "Portretten en sfeerbeelden voor uw website."], ["Producten", "Scherp en klaar voor uw webwinkel."]],
    over: "We houden van eerlijke beelden. Weinig poseren, veel echte momenten.", sfeer: ["Huwelijk", "Gezin", "Bedrijf"], blok: ["menu", "Pakketten", [["Gezinsshoot", "€195"], ["Bedrijfsportretten", "€250"], ["Halve trouwdag", "€950"], ["Hele trouwdag", "€1.650"]]] },
];

// Eigenaar 8 dec: elk voorbeeld een eigen stijl en uitstraling, nooit twee keer dezelfde (opmaak staat in voorbeeldsite.css onder .stijl-<naam>).
const STIJL = {
  dakwerker: "industrieel", aannemer: "blauwdruk", bistro: "krijtbord", koffiebar: "retro", hotel: "luxe", kapsalon: "mode",
  barbier: "vintage", nagelstudio: "pastel", schoonheidssalon: "spa", kinesist: "zwitsers", tandarts: "glas", bloemist: "botanisch",
  bakker: "ambacht", boekhouder: "zakelijk", architect: "minimaal", garage: "race", taxi: "brutaal", schrijnwerker: "hout",
  loodgieter: "water", elektricien: "neon", tuinaannemer: "natuur", "personal-trainer": "sport", trimsalon: "cartoon", fotograaf: "galerij",
};
for (const v of VOORBEELDEN) v.stijl = STIJL[v.slug];

const SECTORNAAM = { bouw: "Bouw", horeca: "Horeca", kappers: "Kappers", zorg: "Zorg", winkels: "Winkels", "vrije-beroepen": "Vrije beroepen", "auto-transport": "Auto en transport", schoonheid: "Schoonheid", ambacht: "Ambacht", andere: "Andere" };
export const voorbeeldenVoor = (sector) => VOORBEELDEN.filter((v) => v.sector === sector);
const PAKKETNAAM = { basic: "Basic", professional: "Professional", ultra: "Ultra" };
const BEWEGING = { film: "Met bewegende film", "3d": "Met 3D animatie" };

// Bestellink: het pakket van het voorbeeld, met de film of 3D erbij als extra (in Ultra zit 3D al).
const bestelLink = (v) => `/bestellen?pakket=${v.pakket}${v.beweging === "film" || (v.beweging === "3d" && v.pakket !== "ultra") ? "&amp;extra=" + v.beweging : ""}&amp;voorbeeld=${encodeURIComponent(v.titel)}`;

// Kop: woorden komen een voor een binnen.
const woorden = (t) => t.split(" ").map((w, i) => `<span class="w" style="--w:${i}">${esc(w)}</span>`).join(" ");

// Zwevende kaartjes zoals op een echte site: boeken, open vandaag.
const boekKaart = (v) => `<div class="glas boek"><p class="glas-kop">${ic("klok")} Kies een moment</p><div class="dagen">${["Ma", "Di", "Wo", "Do", "Vr"].map((d, i) => `<span class="${i === 2 ? "aan" : ""}">${d}</span>`).join("")}</div><div class="uren">${["9u", "11u", "14u"].map((u, i) => `<span class="${i === 1 ? "aan" : ""}">${u}</span>`).join("")}</div><span class="knop klein vol-breed">${v.sector === "horeca" ? "Reserveer" : "Boek nu"}</span></div>`;
const openKaart = () => `<div class="glas open"><span class="stip"></span><div><strong>Vandaag open</strong><span>Snel antwoord op uw vraag</span></div></div>`;

// Beeld in de kop: gewone scène, een bewegende film (drie shots na elkaar) of een draaiende 3D kop.
const kopBeeld = (v) => {
  if (v.beweging === "film") return `<div class="film-kader"><div class="shot s1">${scene(v.scene, v.icoon)}<span class="shot-tekst">${esc(v.diensten[0][0])}</span></div><div class="shot s2"><div class="sfeer-beeld s1 groot-vlak">${ic(v.icoon, "sfeer-ic")}</div><span class="shot-tekst">${esc(v.diensten[1][0])}</span></div><div class="shot s3">${scene(v.scene, v.icoon, "omgedraaid")}<span class="shot-tekst">${esc(v.diensten[2][0])}</span></div><div class="film-balk"><span></span></div><span class="film-label">${ic("ster")} Bewegende film</span></div>`;
  if (v.beweging === "3d") return `<div class="drie-d" data-kantel><div class="ring">${v.diensten.map(([t], i) => `<div class="vlak" style="--i:${i}">${ic(i % 2 ? "check" : v.icoon)}<strong>${esc(t)}</strong></div>`).join("")}</div><div class="kern">${ic(v.icoon)}</div><span class="film-label">${ic("ster")} 3D animatie</span></div>`;
  return `<div class="scene-kader" data-parallax>${scene(v.scene, v.icoon)}</div>`;
};

const kopSectie = (v) => {
  const tekst = `<p class="soort toon">${esc(v.soort)} · ${esc(v.regio)}</p><h1 class="kop-woorden">${woorden(v.kop)}</h1><p class="sub toon">${esc(v.sub)}</p><p class="toon knoppen"><a class="knop" href="#contact">${v.sector === "horeca" ? "Reserveer" : "Maak een afspraak"} ${ic("pijl")}</a> <a class="knop tweede" href="#diensten">Ontdek meer</a></p>`;
  const aurora = '<div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div><div class="deeltjes" aria-hidden="true">' + Array.from({ length: 14 }, (_, i) => `<i style="--x:${(i * 37) % 100}%;--d:${(i * .7) % 6}s;--s:${4 + (i % 4) * 3}px"></i>`).join("") + "</div>";
  if (v.opmaak === "vol") return `<header class="held vol">${aurora}<div class="vol-scene" data-parallax>${scene(v.scene, v.icoon)}</div><div class="binnen twee"><div>${tekst}</div><div class="toon">${v.beweging ? kopBeeld(v) : openKaart() + boekKaart(v)}</div></div></header>`;
  if (v.opmaak === "magazine") return `<header class="held magazine">${aurora}<div class="binnen">${tekst}</div><div class="binnen breed toon"><div class="magazine-beeld">${kopBeeld(v)}<div class="sfeer-beeld s0 tegel">${ic(v.icoon, "sfeer-ic")}<span class="tegel-tekst">${esc(v.sfeer[0])}</span></div><div class="sfeer-beeld s2 tegel">${ic("ster", "sfeer-ic")}<span class="tegel-tekst">${esc(v.sfeer[1])}</span></div>${openKaart()}</div></div></header>`;
  if (v.opmaak === "kaart") return `<header class="held kaart">${aurora}<div class="binnen twee"><div>${tekst}</div><div class="kaart-stapel toon">${kopBeeld(v)}${boekKaart(v)}</div></div></header>`;
  return `<header class="held split">${aurora}<div class="binnen twee"><div>${tekst}</div><div class="split-beeld toon">${kopBeeld(v)}${openKaart()}</div></div></header>`;
};

const blok = ([soort, titel, rijen]) => soort === "stappen"
  ? `<section class="sectie"><div class="binnen"><p class="label toon">Werkwijze</p><h2 class="toon">${esc(titel)}</h2><ol class="stappen">${rijen.map(([t, u], i) => `<li class="toon" style="--d:${i}"><span class="nr">${i + 1}</span><h3>${esc(t)}</h3><p>${esc(u)}</p></li>`).join("")}</ol></div></section>`
  : `<section class="sectie zacht"><div class="binnen twee"><div><p class="label toon">${soort === "uren" ? "Wanneer" : "Prijzen"}</p><h2 class="toon">${esc(titel)}</h2>${soort === "menu" ? '<p class="klein toon">Voorbeeldprijzen. Uw eigen prijzen komen hier.</p>' : '<p class="klein toon">Uw eigen uren komen hier.</p>'}</div><ul class="lijst">${rijen.map(([t, u], i) => `<li class="toon" style="--d:${i}"><span>${esc(t)}</span><i></i><b>${esc(u)}</b></li>`).join("")}</ul></div></section>`;

const vragenVoor = (v) => [
  [v.sector === "horeca" ? "Hoe reserveer ik?" : "Hoe maak ik een afspraak?", "Via het formulier onderaan deze pagina of per e-mail. We antwoorden zo snel mogelijk."],
  ["Waar zijn jullie actief?", `In ${v.regio.replace(/^Regio /, "regio ")} en de buurt errond.`],
  ["Hoe weet ik wat het kost?", v.blok[0] === "menu" ? "Onze prijzen staan hierboven. Twijfelt u, stel gerust uw vraag." : "U krijgt vooraf een duidelijke prijs. Pas na uw akkoord beginnen we."],
];

// Volledige HTML van één voorbeeldsite.
export const voorbeeldHtml = (v) => {
  const [donker, accent, zacht, grond] = v.kleuren;
  const bestel = bestelLink(v);
  const band = [...v.diensten.map(([t]) => t), ...v.sfeer];
  return `<!doctype html><html lang="nl-BE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(v.titel)} | Voorbeeldsite van PunchSite</title><meta name="description" content="Voorbeeld van een website voor een ${esc(v.soort.toLowerCase())}, gemaakt door PunchSite.">
<meta name="robots" content="noindex,follow"><link rel="canonical" href="https://punchsite.be/voorbeelden/${v.slug}"><link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/fonts.css"><link rel="stylesheet" href="/voorbeeldsite.css"><link rel="stylesheet" href="/voorbeeldstijlen.css"><script src="/voorbeeldsite.js" defer></script></head>
<body style="--donker:${donker};--accent:${accent};--zacht:${zacht};--grond:${grond};--kopfont:${KOPFONT[v.font]}" class="stijl-${v.stijl} opmaak-${v.opmaak}${v.beweging ? " beweging-" + v.beweging : ""}">
<div class="vb-band" data-vb-band><span><strong>Voorbeeld van PunchSite.</strong> Uw naam, kleuren en foto's komen hier.</span><a href="${bestel}">Zo'n site voor uw zaak? Vanaf €175</a><a class="terug" href="/voorbeelden">Alle voorbeelden</a></div>
<nav class="menu"><div class="binnen rij"><a class="merk" href="#top"><span class="merk-ic">${ic(v.icoon)}</span><span>${esc(v.naam)}</span></a><div class="links"><a href="#diensten">Diensten</a><a href="#sfeer">Sfeer</a><a href="#vragen">Vragen</a><a href="#contact" class="knop klein">Contact</a></div></div></nav>
<main id="top">
${kopSectie(v)}
<div class="loopband" aria-hidden="true"><div>${[...band, ...band].map((t) => `<span>${esc(t)}</span>${ic("ster")}`).join("")}</div></div>
<section class="sectie" id="diensten"><div class="binnen"><p class="label toon">Diensten</p><h2 class="toon">Wat we voor u doen</h2><div class="kaarten">${v.diensten.map(([t, u], i) => `<article class="kaartje toon" style="--d:${i}" data-kantel><span class="nr-klein">0${i + 1}</span><span class="bol">${ic(i % 2 ? "check" : v.icoon)}</span><h3>${esc(t)}</h3><p>${esc(u)}</p><span class="meer">Meer info ${ic("pijl")}</span></article>`).join("")}</div></div></section>
<section class="sectie donker" id="over"><div class="over-scene" aria-hidden="true">${scene(v.scene, v.icoon)}</div><div class="binnen twee"><div><p class="label toon">Over ons</p><h2 class="toon">${esc(v.over.split(".")[0])}.</h2><p class="sub toon">${esc(v.over.split(".").slice(1).join(".").trim() || "Persoonlijk, duidelijk en met zorg.")}</p></div><ul class="vinkjes">${["Duidelijke prijs vooraf", "Snel antwoord op uw vraag", "Actief in " + v.regio.replace(/^Regio /, "regio "), "Persoonlijk contact"].map((t, i) => `<li class="toon" style="--d:${i}">${ic("check")}${esc(t)}</li>`).join("")}</ul></div></section>
<section class="sectie" id="sfeer"><div class="binnen"><p class="label toon">Sfeer</p><h2 class="toon">Een kijkje bij ons</h2><div class="sfeer-rij">${v.sfeer.map((t, i) => sfeer(v, t, i)).join("")}</div><p class="klein toon">Hier komen uw eigen foto's.</p></div></section>
${blok(v.blok)}
<section class="sectie" id="vragen"><div class="binnen smal"><p class="label toon">Vragen</p><h2 class="toon">Goed om te weten</h2>${vragenVoor(v).map(([q, a], i) => `<details class="vraag toon" style="--d:${i}"${i === 0 ? " open" : ""}><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join("")}</div></section>
<section class="slot"><div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div><div class="binnen midden"><h2 class="toon">Klaar om te starten?</h2><p class="sub toon">Laat uw vraag achter, we nemen snel contact op.</p><p class="toon"><a class="knop" href="#contact">Neem contact op ${ic("pijl")}</a></p></div></section>
<section class="sectie" id="contact"><div class="binnen twee"><div><p class="label toon">Contact</p><h2 class="toon">Vertel ons wat u nodig hebt</h2><div class="contact-kaarten"><div class="toon">${ic("post")}<span>info@uwzaak.be</span></div><div class="toon">${ic("pin")}<span>${esc(v.regio)}</span></div><div class="toon">${ic("klok")}<span>Antwoord op werkdagen</span></div></div><p class="toon klein">Dit formulier is een voorbeeld en verstuurt niets.</p></div>
<form class="formulier toon" data-vb-formulier><label>Naam<input name="naam" autocomplete="off"></label><label>E-mail<input name="email" type="email" autocomplete="off"></label><label>Uw vraag<textarea name="vraag" rows="3"></textarea></label><button class="knop" type="submit">Verstuur ${ic("pijl")}</button><p class="melding" data-vb-melding hidden>Dit is een voorbeeldsite: er is niets verstuurd. <a href="${bestel}">Wilt u zo'n site voor uw eigen zaak?</a></p></form></div></section>
</main>
<footer class="voet"><div class="binnen voet-raster"><div><span class="merk"><span class="merk-ic">${ic(v.icoon)}</span><span>${esc(v.naam)}</span></span><p>${esc(v.sub)}</p></div><div><h4>Diensten</h4>${v.diensten.map(([t]) => `<a href="#diensten">${esc(t)}</a>`).join("")}</div><div><h4>Info</h4><a href="#over">Over ons</a><a href="#vragen">Vragen</a><a href="#contact">Contact</a></div></div><div class="binnen voet-onder">Voorbeeldsite gemaakt door <a href="/">PunchSite</a>. Geen echte zaak, geen echte gegevens.</div></footer>
<a class="vb-zwevend" href="${bestel}">Deze stijl voor mijn zaak ${ic("pijl")}</a>
</body></html>`;
};

// Pagina's: /voorbeelden/<slug> als volledige eigen HTML (raw), buiten de opmaak van PunchSite.
export const voorbeeldRoutes = () => Object.fromEntries(VOORBEELDEN.map((v) => ["/voorbeelden/" + v.slug, { title: v.titel, description: "Voorbeeldsite", body: "", raw: voorbeeldHtml(v), voorbeeld: true }]));

// Miniatuur: de echte voorbeeldsite in een verkleind venster (alleen kijken, niet klikken).
export const miniatuur = (v, laden = "lazy") => `<a class="vb-kaart" href="/voorbeelden/${v.slug}" data-sector="${v.sector}"><span class="vb-scherm"><span class="vb-balk"><i></i><i></i><i></i></span><span class="vb-venster" data-site="/voorbeelden/${v.slug}"><img src="/voorbeeld-beelden/${v.slug}.png" alt="Voorbeeldsite ${esc(v.titel)}" width="768" height="480" loading="${laden}" decoding="async"></span>${v.beweging ? `<span class="vb-label">${BEWEGING[v.beweging]}</span>` : ""}</span><span class="vb-info"><strong>${esc(v.titel)}</strong><span>${esc(SECTORNAAM[v.sector])} · pakket ${PAKKETNAAM[v.pakket]}${v.beweging === "film" ? " met film" : v.beweging === "3d" && v.pakket !== "ultra" ? " met 3D" : ""}</span></span></a>`;

export const galerij = (lijst = VOORBEELDEN, filter = true) => {
  const sectoren = [...new Set(lijst.map((v) => v.sector))];
  const bewegend = lijst.filter((v) => v.beweging).length;
  const knoppen = filter ? `<div class="vb-filter" role="group" aria-label="Kies een sector"><button type="button" aria-pressed="true" data-filter="">Alle (${lijst.length})</button><button type="button" aria-pressed="false" data-filter="beweging">Met film of 3D (${bewegend})</button>${sectoren.map((s) => `<button type="button" aria-pressed="false" data-filter="${s}">${SECTORNAAM[s]}</button>`).join("")}</div>` : "";
  return `${knoppen}<div class="vb-galerij">${lijst.map((v) => miniatuur(v).replace('data-sector="', `data-beweging="${v.beweging ? "ja" : ""}" data-sector="`)).join("")}</div>`;
};

export const AANTAL = VOORBEELDEN.length;
export const AANTAL_BEWEGEND = VOORBEELDEN.filter((v) => v.beweging).length;
