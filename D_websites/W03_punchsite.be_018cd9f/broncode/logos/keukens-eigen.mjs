// KeukensVoordeel: drie onderscheidende beeldmerken (H, I, J) in oranje en zwart. Geen letter-K, wel een eigen idee.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");
const R = "C:/Users/delil/Documents/ChatGPT/Zorg-merken/logos/";
const SANS = `font-family="Inter, Segoe UI, Arial Black, sans-serif"`;
const O = "#ff5a1f", OD = "#c9400f", Z = "#141414", W = "#ffffff";

// H: kookeiland in 3D (isometrisch); het werkblad heeft de vorm van een prijslabel met gaatje.
const H = `<rect width="200" height="200" rx="40" fill="${Z}"/>
<path d="M30 92 L100 56 L156 56 L176 84 L106 120 L50 120 Z" fill="${O}"/>
<circle cx="150" cy="78" r="7" fill="${Z}"/>
<path d="M50 120 L106 120 L106 164 L50 164 Z" fill="${W}"/>
<path d="M106 120 L176 84 L176 128 L106 164 Z" fill="#d9d9d9"/>
<path d="M30 92 L50 120 L50 164 L30 136 Z" fill="#bdbdbd"/>
<path d="M64 134 h28 M120 140 l40 -20" stroke="${Z}" stroke-width="5" stroke-linecap="round"/>`;
// I: koksmuts waarvan de band een prijslabel is: koken + voordeel.
const I = `<rect width="200" height="200" rx="100" fill="${O}"/>
<path d="M60 122 C30 118 28 76 58 70 C60 42 98 34 108 56 C122 34 160 44 152 76 C178 84 170 120 142 122 Z" fill="${W}"/>
<path d="M60 122 H142 L150 160 H52 Z" fill="${Z}"/>
<circle cx="70" cy="141" r="6" fill="${O}"/>
<path d="M88 141 h40" stroke="${O}" stroke-width="6" stroke-linecap="round"/>`;
// J: keukenkraan die een boog trekt; de straal water valt als een vinkje: de goede keuze.
const J = `<rect width="200" height="200" rx="40" fill="${O}"/>
<path d="M58 168 V82 C58 40 140 40 140 82 V96" stroke="${W}" stroke-width="20" fill="none" stroke-linecap="round"/>
<path d="M40 168 H90" stroke="${W}" stroke-width="16" stroke-linecap="round"/>
<path d="M120 120 L138 140 L170 104" stroke="${Z}" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<circle cx="140" cy="104" r="7" fill="${Z}"/>`;

const woord = (ink) => `<text x="250" y="122" ${SANS} font-size="104" font-weight="900" fill="${ink}" letter-spacing="-3">keukens</text>
<text x="254" y="196" ${SANS} font-size="74" font-weight="900" fill="${O}" letter-spacing="-2">voordeel</text>`;
const logo = (m, ink, bg) => `<svg xmlns="http://www.w3.org/2000/svg" width="760" height="220">${bg ? `<rect width="760" height="220" fill="${bg}"/>` : ""}<g transform="translate(20 10)">${m}</g>${woord(ink)}</svg>`;
const inner = (s) => s.replace(/^<svg[^>]*>|<\/svg>$/g, "");
for (const [n, m] of [["H", H], ["I", I], ["J", J]]) {
  fs.writeFileSync(R + `keukens-optie-${n}.svg`, logo(m, Z, ""));
  fs.writeFileSync(R + `keukens-optie-${n}-wit.svg`, logo(m, W, ""));
  fs.writeFileSync(R + `keukens-optie-${n}-merk.svg`, `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200">${m}</svg>`);
}
const blok = (n, m, y) => `<text x="20" y="${y + 40}" ${SANS} font-size="36" font-weight="900" fill="${O}">${n}</text>
<g transform="translate(60 ${y})">${inner(logo(m, Z, W))}</g><g transform="translate(850 ${y})">${inner(logo(m, W, Z))}</g>
<g transform="translate(1640 ${y + 10}) scale(.4)">${m}</g><g transform="translate(1730 ${y + 30}) scale(.2)">${m}</g>`;
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="1800" height="770"><rect width="1800" height="770" fill="#eee"/>${blok("H", H, 30)}${blok("I", I, 280)}${blok("J", J, 530)}</svg>`)).png().toFile(R + "keukens-eigen.png");
console.log("ok");
