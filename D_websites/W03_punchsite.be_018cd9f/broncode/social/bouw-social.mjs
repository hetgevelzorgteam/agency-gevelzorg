// Social media kit per business: profile picture (1080x1080), Facebook cover (1640x624),
// Instagram/TikTok story background (1080x1920). Only text, brand colours and icons: no third-party photos.
import fs from "node:fs";
import path from "node:path";
import { createRequire } from "node:module";
import { ICONS } from "../template/logo.mjs";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");

export const MERKEN = [
  { id: "keukensvoordeel", naam: ["Keukens", "Voordeel"], kleur: "#9a4f2a", donker: "#3b1f12", icoon: "keuken", slogan: "Keukens op maat, kwaliteit aan een voordelige prijs", web: "keukensvoordeel.be" },
  { id: "badkamervoordeel", naam: ["Badkamer", "Voordeel"], kleur: "#2f6d8f", donker: "#10293a", icoon: "badkamer", slogan: "Uw badkamer vernieuwd, van afbraak tot oplevering", web: "badkamervoordeel.be" },
  { id: "ramen-en-deurenvoordeel", naam: ["Ramen & Deuren", "Voordeel"], kleur: "#0f6f7c", donker: "#062c31", icoon: "raam", slogan: "Ramen en deuren rechtstreeks uit de fabriek", web: "ramen-en-deurenvoordeel.be" },
  { id: "binnendeurenvoordeel", naam: ["Binnendeuren", "Voordeel"], kleur: "#5f4f86", donker: "#241c38", icoon: "deur", slogan: "Binnendeuren op maat, geplaatst", web: "binnendeurenvoordeel.be" },
  { id: "steigerdirect", naam: ["Steiger", "Direct"], kleur: "#d4621f", donker: "#1d1f22", icoon: "steiger", slogan: "Steigerpakketten kopen, scherp geprijsd", web: "steigerdirect.be" },
  { id: "pleisterwerken", naam: ["Pleister", "werken"], kleur: "#7a6a4f", donker: "#2c261b", icoon: "spaan", slogan: "Strak pleisterwerk binnen en buiten", web: "naam volgt" },
  { id: "irondeal", naam: ["Iron", "Deal"], kleur: "#c98a2b", donker: "#14181f", icoon: "handel", slogan: "Know the price at your gate", web: "irondeal.eu" },
  { id: "punchsite", naam: ["Punch", "Site"], kleur: "#e0336b", donker: "#16121f", icoon: "groei", slogan: "Websites en teksten die verkopen", web: "punchsite.be" },
  { id: "agency-de-lille", naam: ["Agency", "De Lille"], kleur: "#1f6f5c", donker: "#0d1f1a", icoon: "groei", slogan: "Groep van gespecialiseerde ondernemingen", web: "samen met Tali Group Sh.p.K." },
];

const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;");
const icoon = (m, x, y, s, kleur) => `<g transform="translate(${x} ${y}) scale(${s / 24})" fill="none" stroke="${kleur}" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[m.icoon] || ICONS.groei}</g>`;
const achtergrond = (m, w, h) => `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${m.donker}"/><stop offset="1" stop-color="${m.kleur}"/></linearGradient>
<pattern id="p" width="48" height="48" patternUnits="userSpaceOnUse"><path d="M48 0H0V48" fill="none" stroke="#fff" stroke-opacity=".05"/></pattern></defs>
<rect width="${w}" height="${h}" fill="url(#g)"/><rect width="${w}" height="${h}" fill="url(#p)"/>
<circle cx="${w * 0.88}" cy="${h * 0.12}" r="${Math.min(w, h) * 0.45}" fill="#fff" fill-opacity=".05"/>`;
const font = `font-family="Inter, Segoe UI, Arial, sans-serif"`;

function profiel(m) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080">${achtergrond(m, 1080, 1080)}
<rect x="300" y="200" width="480" height="480" rx="110" fill="#fff" fill-opacity=".12" stroke="#fff" stroke-opacity=".35" stroke-width="4"/>
${icoon(m, 380, 280, 320, "#fff")}
<text x="540" y="820" ${font} font-size="96" font-weight="800" fill="#fff" text-anchor="middle">${esc(m.naam[0])}</text>
<text x="540" y="920" ${font} font-size="76" font-weight="400" fill="#fff" fill-opacity=".85" text-anchor="middle">${esc(m.naam[1])}</text></svg>`;
}
function omslag(m) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1640" height="624">${achtergrond(m, 1640, 624)}
${icoon(m, 1180, 120, 380, "#fff")}
<text x="120" y="270" ${font} font-size="110" font-weight="800" fill="#fff">${esc(m.naam[0])}<tspan font-weight="400" fill-opacity=".85"> ${esc(m.naam[1])}</tspan></text>
<text x="120" y="360" ${font} font-size="46" fill="#fff" fill-opacity=".9">${esc(m.slogan)}</text>
<rect x="120" y="420" width="${m.web.length * 26 + 60}" height="72" rx="36" fill="#fff"/>
<text x="150" y="468" ${font} font-size="38" font-weight="700" fill="${m.donker}">${esc(m.web)}</text></svg>`;
}
function verhaal(m) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1920">${achtergrond(m, 1080, 1920)}
${icoon(m, 340, 420, 400, "#fff")}
<text x="540" y="1060" ${font} font-size="120" font-weight="800" fill="#fff" text-anchor="middle">${esc(m.naam[0])}</text>
<text x="540" y="1180" ${font} font-size="90" fill="#fff" fill-opacity=".85" text-anchor="middle">${esc(m.naam[1])}</text>
<text x="540" y="1320" ${font} font-size="48" fill="#fff" fill-opacity=".9" text-anchor="middle">${esc(m.slogan)}</text>
<text x="540" y="1760" ${font} font-size="44" font-weight="700" fill="#fff" text-anchor="middle">${esc(m.web)}</text></svg>`;
}

const uit = path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1"));
for (const m of MERKEN) {
  const map = path.join(uit, m.id);
  fs.mkdirSync(map, { recursive: true });
  for (const [naam, svg] of [["profiel-1080", profiel(m)], ["facebook-omslag-1640x624", omslag(m)], ["verhaal-tiktok-1080x1920", verhaal(m)]]) {
    fs.writeFileSync(path.join(map, naam + ".svg"), svg);
    await sharp(Buffer.from(svg)).png().toFile(path.join(map, naam + ".png"));
  }
  console.log(m.id, "ok");
}
