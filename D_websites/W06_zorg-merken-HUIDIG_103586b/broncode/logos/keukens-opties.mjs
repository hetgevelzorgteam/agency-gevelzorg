// Drie uitgewerkte logo-opties voor KeukensVoordeel (rijker dan het eerste beeldmerk).
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");
const R = "C:/Users/delil/Documents/ChatGPT/Zorg-merken/logos/";
const SERIF = `font-family="Playfair Display, Georgia, serif"`, SANS = `font-family="Inter, Segoe UI, Arial, sans-serif"`;
const koper = "#b8743f", koperL = "#e2b07f", donker = "#24160f";

// A: luxe embleem, rond medaillon met kookeiland in perspectief, afzuigkap en KV-monogram
const A = (bg, ink) => `<defs><linearGradient id="ka" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${koperL}"/><stop offset="1" stop-color="${koper}"/></linearGradient></defs>
<rect width="1200" height="420" fill="${bg}"/>
<g transform="translate(60 30)">
<circle cx="180" cy="180" r="172" fill="none" stroke="url(#ka)" stroke-width="6"/>
<circle cx="180" cy="180" r="152" fill="none" stroke="url(#ka)" stroke-width="2" opacity=".6"/>
<path d="M150 70 h60 l26 52 h-112 z" fill="url(#ka)"/><path d="M180 40 v30" stroke="url(#ka)" stroke-width="8"/>
<path d="M100 190 L270 190 L245 230 L75 230 Z" fill="url(#ka)"/>
<path d="M75 230 h170 v42 h-170z" fill="${ink}" opacity=".9"/><path d="M245 230 l25 -40 v42 l-25 40z" fill="${ink}" opacity=".7"/>
<path d="M105 251 h45 M175 251 h45" stroke="url(#ka)" stroke-width="5" stroke-linecap="round"/>
<text x="180" y="318" ${SERIF} font-size="30" font-weight="700" fill="url(#ka)" text-anchor="middle" letter-spacing="8">K · V</text></g>
<text x="470" y="210" ${SERIF} font-size="118" font-weight="700" fill="${ink}">Keukens</text>
<text x="476" y="290" ${SANS} font-size="44" font-weight="600" fill="url(#ka)" letter-spacing="22">VOORDEEL</text>
<path d="M476 320 h560" stroke="url(#ka)" stroke-width="2"/>
<text x="476" y="362" ${SANS} font-size="24" fill="${ink}" opacity=".7" letter-spacing="6">KEUKENS OP MAAT</text>`;

// B: architectonisch, K opgebouwd uit kastfronten en een werkblad, met een gouden greep
const B = (bg, ink) => `<rect width="1200" height="420" fill="${bg}"/>
<g transform="translate(70 50)">
<rect x="0" y="0" width="320" height="320" rx="36" fill="${donker}"/>
<rect x="44" y="44" width="70" height="232" rx="8" fill="${koper}"/>
<path d="M132 160 L250 44 L292 44 L292 86 L196 170 Z" fill="#f3e6d8"/>
<path d="M132 176 L292 254 L292 276 L132 276 Z" fill="#f3e6d8"/>
<rect x="44" y="282" width="248" height="14" rx="4" fill="${koperL}"/>
<rect x="82" y="120" width="6" height="64" rx="3" fill="#f3e6d8"/></g>
<text x="440" y="200" ${SANS} font-size="120" font-weight="800" fill="${ink}" letter-spacing="-2">KEUKENS</text>
<text x="444" y="290" ${SANS} font-size="80" font-weight="300" fill="${koper}" letter-spacing="4">voordeel</text>
<rect x="444" y="318" width="120" height="8" rx="4" fill="${koper}"/>`;

// C: modern lijnwerk, één doorlopende lijn tekent afzuigkap, eiland en pan, in een schild
const C = (bg, ink) => `<rect width="1200" height="420" fill="${bg}"/>
<g transform="translate(80 40)" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M170 0 L330 0 L330 250 C330 310 250 340 170 350 C90 340 10 310 10 250 L10 0 Z" fill="${donker}" stroke="${koper}" stroke-width="6"/>
<path d="M170 40 V80 M120 80 H220 L248 130 H92 Z" stroke="${koperL}" stroke-width="10"/>
<path d="M60 200 H280 M80 200 V270 M260 200 V270 M60 270 H280" stroke="#f3e6d8" stroke-width="10"/>
<path d="M140 180 a26 14 0 0 0 52 0 M192 176 h22" stroke="${koperL}" stroke-width="8"/>
<path d="M150 150 q8 -12 0 -24 M172 150 q8 -12 0 -24" stroke="#f3e6d8" stroke-width="5" opacity=".7"/></g>
<text x="470" y="215" ${SERIF} font-size="112" font-weight="700" fill="${ink}" font-style="italic">Keukens</text>
<text x="476" y="300" ${SANS} font-size="52" font-weight="700" fill="${koper}" letter-spacing="14">VOORDEEL</text>`;

const svg = (inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="420" viewBox="0 0 1200 420">${inner}</svg>`;
let sheet = "";
for (const [n, f] of [["A", A], ["B", B], ["C", C]]) {
  fs.writeFileSync(R + `keukens-optie-${n}.svg`, svg(f("#faf6f1", donker)));
  fs.writeFileSync(R + `keukens-optie-${n}-donker.svg`, svg(f(donker, "#faf6f1")));
  const i = "ABC".indexOf(n);
  sheet += `<g transform="translate(0 ${i * 440})">${f("#faf6f1", donker)}</g><g transform="translate(1220 ${i * 440})">${f(donker, "#faf6f1")}</g>
<text x="20" y="${i * 440 + 40}" ${SANS} font-size="34" font-weight="800" fill="#b8743f">${n}</text>`;
}
await sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="2420" height="1300"><rect width="2420" height="1300" fill="#ddd"/>${sheet}</svg>`)).png().toFile(R + "keukens-opties.png");
console.log("ok");
