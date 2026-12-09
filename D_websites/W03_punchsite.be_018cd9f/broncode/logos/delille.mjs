// Logo voor Brecht De Lille / Agency De Lille: twee opties (F monogram, G lelie), groot, op donker en als icoon.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");
const R = "C:/Users/delil/Documents/ChatGPT/Zorg-merken/logos/";
const SANS = `font-family="Inter, Segoe UI, Arial Black, sans-serif"`;
const GOUD = "#e0a83a", ZWART = "#111214";

// F: monogram D en L in één vorm: de D is het blok, de L snijdt er goudkleurig doorheen.
const merkF = `<rect width="200" height="200" rx="40" fill="${ZWART}"/>
<path d="M50 40 H104 A60 60 0 0 1 104 160 H50 Z" fill="#fff"/>
<path d="M82 40 V128 H160 V160 H50 V40 Z" fill="${GOUD}"/>`;
// G: lelie van Lille als drie stevige bladen uit één voet: één groep, meerdere ondernemingen.
const merkG = `<rect width="200" height="200" rx="100" fill="${ZWART}"/>
<path d="M100 28 C126 62 126 110 100 140 C74 110 74 62 100 28Z" fill="${GOUD}"/>
<path d="M100 140 C64 132 36 104 34 66 C70 74 96 104 100 140Z" fill="#fff"/>
<path d="M100 140 C136 132 164 104 166 66 C130 74 104 104 100 140Z" fill="#fff"/>
<rect x="58" y="150" width="84" height="16" rx="8" fill="${GOUD}"/>`;

const woord = (ink) => `<text x="250" y="112" ${SANS} font-size="96" font-weight="900" fill="${ink}" letter-spacing="-2">De Lille</text>
<text x="254" y="180" ${SANS} font-size="40" font-weight="800" fill="${GOUD}" letter-spacing="14">AGENCY</text>`;
const logo = (m, ink, bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="220"><rect width="760" height="220" fill="${bg}"/><g transform="translate(20 10)">${m}</g>${woord(ink)}</svg>`;
const inner = (s) => s.replace(/^<svg[^>]*>|<\/svg>$/g, "");
for (const [n, m] of [["F", merkF], ["G", merkG]]) {
  fs.writeFileSync(R + `delille-optie-${n}.svg`, logo(m, ZWART, "#ffffff"));
  fs.writeFileSync(R + `delille-optie-${n}-donker.svg`, logo(m, "#ffffff", ZWART));
  fs.writeFileSync(R + `delille-optie-${n}-merk.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">${m}</svg>`);
}
const blok = (n, m, y) => `<text x="20" y="${y + 40}" ${SANS} font-size="36" font-weight="900" fill="${GOUD}">${n}</text>
<g transform="translate(60 ${y})">${inner(logo(m, ZWART, "#ffffff"))}</g><g transform="translate(850 ${y})">${inner(logo(m, "#ffffff", ZWART))}</g>
<g transform="translate(1640 ${y + 10}) scale(.4)">${m}</g><g transform="translate(1730 ${y + 30}) scale(.2)">${m}</g>`;
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="520"><rect width="1800" height="520" fill="#eee"/>${blok("F", merkF, 30)}${blok("G", merkG, 280)}</svg>`)).png().toFile(R + "delille-opties.png");
console.log("ok");
