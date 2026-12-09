// Vaste logo's per onderneming: een eigen beeldmerk (geen sjabloon) plus woordmerk.
// Uitvoer per merk: <id>-merk.svg/png (vierkant beeldmerk), <id>-logo.svg/png (liggend), <id>-logo-wit.svg (op donker).
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");

const F = `font-family="Inter, Segoe UI, Arial, sans-serif"`;
// Each mark is drawn in a 200x200 box.
const MERKEN = [
  { id: "keukensvoordeel", a: "Keukens", b: "Voordeel", c1: "#9a4f2a", c2: "#2b1a12",
    // K whose lower leg becomes a worktop with a hob above it
    merk: (c1, c2) => `<rect width="200" height="200" rx="44" fill="${c2}"/>
<path d="M58 40v120" stroke="${c1}" stroke-width="22" stroke-linecap="round"/>
<path d="M66 100 L132 42" stroke="#fff" stroke-width="22" stroke-linecap="round"/>
<path d="M78 104 L120 140 H160" stroke="#fff" stroke-width="22" stroke-linecap="round" stroke-linejoin="round" fill="none"/>
<circle cx="136" cy="118" r="7" fill="${c1}"/><circle cx="158" cy="118" r="7" fill="${c1}"/>` },
  { id: "badkamervoordeel", a: "Badkamer", b: "Voordeel", c1: "#2f8fbf", c2: "#0e2a3b",
    // water drop with a B carved as a wave
    merk: (c1, c2) => `<rect width="200" height="200" rx="44" fill="${c2}"/>
<path d="M100 28 C100 28 52 88 52 122 a48 48 0 0 0 96 0 C148 88 100 28 100 28Z" fill="${c1}"/>
<path d="M70 128 q15 -14 30 0 t30 0" stroke="#fff" stroke-width="10" fill="none" stroke-linecap="round"/>
<path d="M76 150 q12 -10 24 0 t24 0" stroke="#fff" stroke-width="8" fill="none" stroke-linecap="round" opacity=".7"/>` },
  { id: "ramen-en-deurenvoordeel", a: "Ramen & Deuren", b: "Voordeel", c1: "#16a3b4", c2: "#062c31",
    // window of four panes; the lower right pane is an open door
    merk: (c1, c2) => `<rect width="200" height="200" rx="44" fill="${c2}"/>
<rect x="40" y="36" width="120" height="128" rx="10" fill="none" stroke="#fff" stroke-width="12"/>
<path d="M100 36v128M40 96h120" stroke="#fff" stroke-width="10"/>
<rect x="52" y="48" width="38" height="38" fill="${c1}" opacity=".9"/>
<path d="M106 102 L150 110 L150 158 L106 164Z" fill="${c1}"/><circle cx="142" cy="134" r="4" fill="#fff"/>` },
  { id: "binnendeurenvoordeel", a: "Binnendeuren", b: "Voordeel", c1: "#8a77c0", c2: "#221a36",
    // door frame with the door swung open in perspective, light falling through
    merk: (c1, c2) => `<rect width="200" height="200" rx="44" fill="${c2}"/>
<path d="M56 168V34h88v134" stroke="#fff" stroke-width="10" fill="none" stroke-linejoin="round"/>
<path d="M66 44 L66 160 L112 178 L112 30Z" fill="${c1}"/>
<path d="M114 44 L136 44 L136 160 L114 166Z" fill="#fff" opacity=".18"/>
<circle cx="102" cy="104" r="5" fill="#fff"/>` },
  { id: "steigerdirect", a: "Steiger", b: "Direct", c1: "#f07a22", c2: "#16181b",
    // hexagon badge with scaffold frame and arrow: direct delivery
    merk: (c1, c2) => `<path d="M100 8 L180 54 V146 L100 192 L20 146 V54Z" fill="${c2}"/>
<path d="M62 150V56M138 150V56M62 82h76M62 124h76M62 124 L138 82" stroke="${c1}" stroke-width="12" stroke-linecap="round"/>
<path d="M50 152h100" stroke="#fff" stroke-width="10" stroke-linecap="round"/>` },
  { id: "pleisterwerken", a: "Pleister", b: "werken", c1: "#c9a36a", c2: "#2c261b",
    // trowel drawing one smooth stroke of plaster
    merk: (c1, c2) => `<rect width="200" height="200" rx="44" fill="${c2}"/>
<path d="M30 140 C70 110 120 160 172 120" stroke="${c1}" stroke-width="22" fill="none" stroke-linecap="round"/>
<path d="M92 52 L150 52 L150 86 L92 86Z" fill="#fff" transform="rotate(-18 121 69)"/>
<path d="M118 62 L118 36" stroke="#fff" stroke-width="10" stroke-linecap="round" transform="rotate(-18 121 69)"/>` },
  { id: "irondeal", a: "Iron", b: "Deal", c1: "#d9a03c", c2: "#12161d",
    // solid ingot (I) meeting an arrow towards a gate: the landed price
    merk: (c1, c2) => `<rect width="200" height="200" rx="44" fill="${c2}"/>
<path d="M44 64 L84 64 L92 136 L36 136Z" fill="${c1}"/>
<path d="M104 100 H150" stroke="#fff" stroke-width="14" stroke-linecap="round"/>
<path d="M134 80 L156 100 L134 120" stroke="#fff" stroke-width="14" fill="none" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M166 60 V140" stroke="${c1}" stroke-width="10" stroke-linecap="round"/>` },
  { id: "punchsite", a: "Punch", b: "Site", c1: "#ff3d7f", c2: "#17121f",
    // bold P inside a burst: impact
    merk: (c1, c2) => `<rect width="200" height="200" rx="44" fill="${c2}"/>
<path d="M100 22 L116 58 L156 44 L142 82 L180 100 L142 118 L156 156 L116 142 L100 178 L84 142 L44 156 L58 118 L20 100 L58 82 L44 44 L84 58Z" fill="${c1}"/>
<path d="M82 140V62h28a22 22 0 0 1 0 44H82" stroke="#fff" stroke-width="16" fill="none" stroke-linecap="round" stroke-linejoin="round"/>` },
  { id: "agency-de-lille", a: "Agency", b: "De Lille", c1: "#2fa383", c2: "#0d1f1a",
    // stylised lily (Lille) of three petals rising from one base: one group, several brands
    merk: (c1, c2) => `<rect width="200" height="200" rx="44" fill="${c2}"/>
<path d="M100 30 C120 60 120 100 100 130 C80 100 80 60 100 30Z" fill="${c1}"/>
<path d="M100 130 C70 120 46 96 44 66 C74 74 94 100 100 130Z" fill="#fff" opacity=".9"/>
<path d="M100 130 C130 120 154 96 156 66 C126 74 106 100 100 130Z" fill="#fff" opacity=".9"/>
<path d="M64 154h72" stroke="${c1}" stroke-width="12" stroke-linecap="round"/>` },
];

const uit = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"));
const svg = (w, h, inner) => `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">${inner}</svg>`;
const liggend = (m, tekst) => {
  const w = 260 + Math.max(m.a.length, m.b.length) * 52;
  return svg(w, 240, `<g transform="translate(20 20)">${m.merk(m.c1, m.c2)}</g>
<text x="250" y="118" ${F} font-size="86" font-weight="800" fill="${tekst}">${m.a.replace(/&/g, "&amp;")}</text>
<text x="252" y="190" ${F} font-size="62" font-weight="500" fill="${m.c1}">${m.b}</text>`);
};
let sheet = "";
for (const [i, m] of MERKEN.entries()) {
  const files = { [`${m.id}-merk`]: svg(200, 200, m.merk(m.c1, m.c2)), [`${m.id}-logo`]: liggend(m, m.c2), [`${m.id}-logo-wit`]: liggend(m, "#ffffff") };
  for (const [n, s] of Object.entries(files)) { fs.writeFileSync(path.join(uit, n + ".svg"), s); if (!n.endsWith("-wit")) await sharp(Buffer.from(s)).resize({ width: n.endsWith("-merk") ? 1000 : 1600 }).png().toFile(path.join(uit, n + ".png")); }
  const x = (i % 2) * 940 + 20, y = Math.floor(i / 2) * 260 + 20;
  sheet += `<g transform="translate(${x} ${y}) scale(.8)">${liggend(m, m.c2).replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>`;
}
await sharp(Buffer.from(svg(1880, 1320, `<rect width="1880" height="1320" fill="#f6f4f0"/>${sheet}`))).png().toFile(path.join(uit, "overzicht.png"));
console.log("ok");
