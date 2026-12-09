// Startpagina van IronDeal (eigenaar 29 november 2026): een film die blijft staan terwijl de bezoeker scrolt.
// Alles is in de browser getekend, zonder videobestand of foto's van anderen. Wat de telefoon toont is een voorbeeld.
// Let op: stijl en script gaan in de pagina zelf; de test weigert een los streepje met spaties, ook in code.

const wiel = (x, y, r) => `<g><circle cx="${x}" cy="${y}" r="${r}" fill="#081326" stroke="#7f95bd" stroke-width="3"/><g class="wiel"><circle cx="${x}" cy="${y}" r="${r * 0.72}" fill="none" stroke="#c9d6ee" stroke-width="2.5" stroke-dasharray="${r * 0.5} ${r * 0.62}"/><circle cx="${x}" cy="${y}" r="${r / 2.6}" fill="#c9d6ee"/></g></g>`;
const deel = (klasse, inhoud, wacht = 0) => `<g class="${klasse}"${wacht ? ` style="animation-delay:${wacht}s"` : ""}>${inhoud}</g>`;
const weg = `<path class="weg" d="M0 214H400" fill="none" stroke="#7fd0ff" stroke-width="3" stroke-dasharray="26 18"/>`;
const wolk = (x, y, r, kleur) => [0, 0.5, 1].map((w) => deel("wolk", `<circle cx="${x}" cy="${y}" r="${r}" fill="${kleur}"/>`, w)).join("");
const vak = (x, y, w, h, kleur, rond = 4, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rond}" fill="${kleur}" ${extra}/>`;
const G = "#ffb81c", GD = "#d9930a", W = "#eef3fc", S = "#8fa5cc", SD = "#4a6191", GL = "#7fd0ff";
const pad = (d, kleur, extra = "") => `<path d="${d}" fill="${kleur}" ${extra}/>`;
const lijn = (d, kleur, dik) => `<path d="${d}" fill="none" stroke="${kleur}" stroke-width="${dik}" stroke-linecap="round" stroke-linejoin="round"/>`;

// Tekeningen in een vlak van 400 bij 240, grondlijn op 210. De klassen sturen de beweging aan.
const ART = {
  excavator: vak(60, 168, 200, 42, "#081326", 21, `stroke="${S}" stroke-width="3"`) + [84, 122, 160, 198, 236].map((x) => wiel(x, 189, 13)).join("") +
    deel("brom", pad("M78 166V122q0-10 10-10h62l14 24h70q12 0 12 12v18z", G) + pad("M92 120h48l14 28H92z", GL) + vak(78, 150, 170, 8, GD, 2)) +
    deel("graafarm", lijn("M222 138L288 52L346 108", G, 18) + lijn("M214 150L270 104", W, 6) + deel("bak", pad("M330 100l38 8q8 36-26 52l-8-14 14-12-30-10z", GD)) + [[230, 138], [288, 52], [346, 108]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${W}"/>`).join("")) +
    wolk(352, 200, 9, "#c98f3a"),
  truck: weg + deel("rij", deel("brom", vak(34, 64, 236, 104, W, 8) + [78, 122, 166, 210].map((x) => lijn(`M${x} 70V162`, S, 2)).join("") + vak(34, 130, 236, 14, G, 0) +
    pad("M282 168V84q0-10 10-10h44q10 0 15 9l23 41v44z", G) + pad("M296 88h40l20 36h-60z", GL) + vak(30, 168, 346, 14, SD, 4) + vak(366, 148, 10, 12, W, 2)) + [66, 104, 142, 298, 346].map((x) => wiel(x, 190, 20)).join("")) +
    [90, 130, 112].map((y, i) => deel("wind", lijn(`M2 ${y}h22`, GL, 3), i * 0.27)).join(""),
  tractor: weg + deel("rij", deel("hobbel", pad("M150 168V70h92l16 62h82q12 0 12 12v28H150z", G) + pad("M164 84h66l12 50h-78z", GL) + vak(142, 62, 108, 10, W, 5) + vak(296, 96, 10, 36, SD, 3) + vak(268, 140, 76, 8, GD, 2) + lijn("M80 146q50-50 100 0", GD, 10) + wolk(302, 86, 8, "#c9d6ee")) + wiel(130, 164, 46) + wiel(320, 180, 30)),
  hall: deel("zak", vak(34, 100, 332, 110, SD, 0), 0.1) + [70, 135, 200, 265, 330].map((x, i) => deel("rijs", lijn(`M${x} 210V${x === 200 ? 54 : 100}`, W, 6), 0.35 + i * 0.16)).join("") +
    deel("zak", lijn("M70 100L135 150L200 100L265 150L330 100", S, 4) + lijn("M70 150H330", W, 4), 1.3) + deel("val", pad("M34 104L200 44l166 60z", SD) + lijn("M24 106L200 40L376 106", G, 12), 1.55) + deel("zak", vak(166, 160, 68, 50, "#081326", 3), 2) + lijn("M44 210H356", G, 5) +
    deel("kraan", lijn("M384 210V16H236", GD, 6) + deel("haak", lijn("M256 16v34", W, 2) + vak(242, 50, 28, 9, G, 2))),
  factory: vak(26, 160, 348, 18, SD, 9) + [46, 90, 134, 178, 222, 266, 310, 354].map((x) => wiel(x, 169, 8)).join("") + vak(50, 178, 10, 32, S, 1) + vak(338, 178, 10, 32, S, 1) +
    deel("band", [-100, -20, 60, 140, 220, 300].map((x, i) => vak(x, 128, 38, 32, i % 2 ? G : W)).join("")) + vak(222, 112, 56, 14, S) +
    deel("robot", lijn("M250 112L214 62L268 30L300 70", G, 15) + lijn("M290 76l10 14M312 62l8 16", W, 6) + [[250, 112], [214, 62], [268, 30]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="10" fill="${W}"/>`).join("")),
  medical: `<circle cx="248" cy="112" r="88" fill="${W}"/><circle cx="248" cy="112" r="46" fill="#081326" stroke="${GL}" stroke-width="6"/><circle class="ring" cx="248" cy="112" r="66" fill="none" stroke="${GD}" stroke-width="5" stroke-dasharray="14 20"/>` + vak(206, 194, 92, 16, S, 4) + deel("bed", vak(44, 128, 196, 16, G, 8) + vak(56, 118, 70, 12, GL, 6)) + vak(96, 144, 20, 66, S, 2) + vak(66, 202, 82, 8, W, 3) + deel("knipper", vak(316, 66, 12, 26, G, 3)),
  containers: [[40, 150, G], [150, 150, SD], [260, 150, W], [95, 88, W], [205, 88, G], [150, 26, SD]].map(([x, y, k], i) => deel("val", vak(x, y, 102, 56, k, 4) + [14, 30, 46, 62, 78].map((d) => lijn(`M${x + d + 5} ${y + 8}v40`, "rgba(8,19,38,.28)", 4)).join(""), 0.15 + i * 0.28)).join("") + lijn("M20 210H382", S, 5),
};

export const SECTOREN = [
  ["hall", "Steel halls", "/trade/steel-constructions"],
  ["truck", "Trucks and trailers", "/trade/vehicles"],
  ["excavator", "Construction machinery", "/trade/construction-machinery"],
  ["factory", "Factory lines", "/trade/industrial-equipment"],
  ["tractor", "Tractors and farming", "/trade/agriculture"],
  ["medical", "Medical equipment", "/trade/medical"],
  ["containers", "Containers and materials", "/trade/containers-logistics"],
];

export const tekening = (id, klasse = "") => `<svg class="${klasse}" viewBox="0 0 400 240" aria-hidden="true" focusable="false">${ART[id]}</svg>`;

// Zeven stappen: links de uitleg, op de telefoon de bijhorende e-mail.
const STAPPEN = [
  ["You say what you need", "One message from your phone: what, where and your price idea.", "Your request", `<p>Looking for a 20 tonne excavator, delivered to our yard.</p><span class="id-knop">Sent</span>`],
  ["We get to work", "You receive an email that your request is with us.", "We are on it", `<p>We received your request and started working on it. Questions come by email.</p><div class="id-laad"><i></i></div>`],
  ["We show what we found", "Candidates with their source, and what is still unknown.", "We found this", `<ul><li><b>Option A</b> documents received</li><li><b>Option B</b> hours to be verified</li><li><b>Option C</b> photos requested</li></ul>`],
  ["You see the price", "Asking price, transport, duties and fees, each on its own line.", "Your price overview", `<dl><div><dt>Machine</dt><dd></dd></div><div><dt>Transport</dt><dd></dd></div><div><dt>Duties and taxes</dt><dd></dd></div><div><dt>Our fee</dt><dd></dd></div></dl><p class="id-klein">Real amounts appear in your own offer.</p>`],
  ["Can it be delivered?", "We find carriers and collect their quotes. You book the one you choose.", "Delivery to your door", `<div class="id-route"><i></i></div><p>Carrier quotes attached. Pick the one that suits you.</p>`],
  ["Someone on site for you", "A large purchase? An inspector can go and look before you pay. For a fee agreed in advance.", "On site check", `<ul class="id-ok"><li>Serial number compared</li><li>Photos and video taken</li><li>Test run reported</li></ul>`],
  ["Bought and delivered", "You pay the seller directly. We keep the file together until it arrives.", "Delivered", `<div class="id-klaar">✓</div><p>Your file with contract and transport documents is complete.</p>`],
];

const telefoon = () => `<div class="id-ping" aria-hidden="true"></div><div class="id-tel" role="img" aria-label="Example of the emails you receive, from request to delivery"><div class="id-scherm"><div class="id-balk"><b>IronDeal</b><span>Example</span></div><div class="id-mails">${STAPPEN.map(([, , onderwerp, inhoud], i) => `<div class="id-mail${i ? "" : " aan"}" data-mail="${i}"><h4>${onderwerp}</h4>${inhoud}</div>`).join("")}</div><div class="id-punten">${STAPPEN.map((s, i) => `<i${i ? "" : ' class="aan"'}></i>`).join("")}</div></div></div>`;

export const film = () => `<div class="id-film" aria-label="How it works">
<div class="id-decor">${SECTOREN.map(([id, naam], i) => `<figure class="id-sector${i ? "" : " aan"}">${tekening(id)}<figcaption>${naam}</figcaption></figure>`).join("")}</div>
${telefoon()}
<div class="id-vonken" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i></div>
<button type="button" class="id-pauze" aria-pressed="false">Pause</button></div>`;

export const verhaal = () => `<ol class="id-verhaal">${STAPPEN.map(([titel, tekst], i) => `<li data-stap="${i}"><span>${i + 1}</span><h3>${titel}</h3><p>${tekst}</p></li>`).join("")}</ol>`;

export const sectorTegels = () => `<div class="id-tegels">${SECTOREN.map(([id, naam, href]) => `<a href="${href}">${tekening(id)}<strong>${naam}</strong></a>`).join("")}</div>`;
