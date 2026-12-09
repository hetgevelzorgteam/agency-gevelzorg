// KeukensVoordeel: twee opvallende varianten (D en E) met één felle merkkleur, getoond groot, op een gsm-icoon en op een bestelwagen.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");
const R = "C:/Users/delil/Documents/ChatGPT/Zorg-merken/logos/";
const SANS = `font-family="Inter, Segoe UI, Arial Black, sans-serif"`;
const ORANJE = "#ff5a1f", ZWART = "#141414";

// D: vette K in een fel blok; het been van de K is een werkblad en een prijslabel-gaatje maakt het "voordeel".
const merkD = `<rect width="200" height="200" rx="40" fill="${ORANJE}"/>
<path d="M52 36 h30 v128 h-30z" fill="#fff"/>
<path d="M88 104 L142 36 H178 L118 108 Z" fill="#fff"/>
<path d="M104 112 L178 112 L178 164 L136 164 Z" fill="${ZWART}"/>
<circle cx="160" cy="130" r="8" fill="${ORANJE}"/>`;
// E: woordmerk met een "%"-gevoel: de o van keukens als kookplaat.
const merkE = `<rect width="200" height="200" rx="100" fill="${ZWART}"/>
<circle cx="100" cy="100" r="62" fill="none" stroke="${ORANJE}" stroke-width="18"/>
<circle cx="100" cy="100" r="22" fill="${ORANJE}"/>
<path d="M138 46 L166 18" stroke="#fff" stroke-width="12" stroke-linecap="round"/>`;

const woord = (ink) => `<text x="250" y="122" ${SANS} font-size="104" font-weight="900" fill="${ink}" letter-spacing="-3">keukens</text>
<text x="254" y="196" ${SANS} font-size="74" font-weight="900" fill="${ORANJE}" letter-spacing="-2">voordeel</text>`;
const logo = (merk, ink, bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="220"><rect width="760" height="220" fill="${bg}"/><g transform="translate(20 10)">${merk}</g>${woord(ink)}</svg>`;

for (const [n, m] of [["D", merkD], ["E", merkE]]) {
  fs.writeFileSync(R + `keukens-optie-${n}.svg`, logo(m, ZWART, "#ffffff"));
  fs.writeFileSync(R + `keukens-optie-${n}-donker.svg`, logo(m, "#ffffff", ZWART));
  fs.writeFileSync(R + `keukens-optie-${n}-merk.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">${m}</svg>`);
}
const inner = (s) => s.replace(/^<svg[^>]*>|<\/svg>$/g, "");
// Bestelwagen: eenvoudige zijkant met het logo.
const wagen = (m) => `<g><rect x="0" y="40" width="620" height="230" rx="30" fill="#fff" stroke="#ccc" stroke-width="3"/>
<path d="M620 110 h80 l50 60 v100 h-130z" fill="#fff" stroke="#ccc" stroke-width="3"/><circle cx="140" cy="280" r="40" fill="${ZWART}"/><circle cx="600" cy="280" r="40" fill="${ZWART}"/>
<rect x="0" y="210" width="750" height="22" fill="${ORANJE}"/><g transform="translate(30 70) scale(.72)">${inner(logo(m, ZWART, "#ffffff"))}</g>
</g>`;
const blok = (n, m, y) => `<text x="30" y="${y + 40}" ${SANS} font-size="36" font-weight="900" fill="${ORANJE}">${n}</text>
<g transform="translate(70 ${y})">${inner(logo(m, ZWART, "#ffffff"))}</g>
<g transform="translate(860 ${y})">${inner(logo(m, "#ffffff", ZWART))}</g>
<g transform="translate(1650 ${y + 10}) scale(.4)">${m}</g><g transform="translate(1740 ${y + 30}) scale(.2)">${m}</g>
<g transform="translate(1820 ${y - 30}) scale(.42)">${wagen(m)}</g>`;
const sheet = `<svg xmlns="http://www.w3.org/2000/svg" width="2160" height="560"><rect width="2160" height="560" fill="#eeeeee"/>${blok("D", merkD, 30)}${blok("E", merkE, 300)}</svg>`;
await sharp(Buffer.from(sheet)).png().toFile(R + "keukens-knal.png");
console.log("ok");
