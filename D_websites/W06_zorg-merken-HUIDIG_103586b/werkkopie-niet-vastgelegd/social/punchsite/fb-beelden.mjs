// Facebookbeelden PunchSite in de huisstijl van punchsite.be (bliksemicoon, #12102b, #ff4f6d, #6a5cff).
// Draaien: node social/punchsite/fb-beelden.mjs
import { createRequire } from "node:module";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");
const uit = "C:/Users/delil/Documents/ChatGPT/Zorg-merken/social/punchsite/";
const bolt = "M37 6 14 36h15l-4 22 25-32H34z";
const glow = (w, h) => `<defs>
<radialGradient id="a" cx=".85" cy=".15" r=".6"><stop offset="0" stop-color="#ff4f6d" stop-opacity=".55"/><stop offset="1" stop-color="#ff4f6d" stop-opacity="0"/></radialGradient>
<radialGradient id="b" cx=".1" cy="1.1" r=".7"><stop offset="0" stop-color="#6a5cff" stop-opacity=".6"/><stop offset="1" stop-color="#6a5cff" stop-opacity="0"/></radialGradient></defs>
<rect width="${w}" height="${h}" fill="#12102b"/><rect width="${w}" height="${h}" fill="url(#a)"/><rect width="${w}" height="${h}" fill="url(#b)"/>`;
const font = `font-family="Space Grotesk, Inter, Segoe UI, Arial, sans-serif"`;

const profiel = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1080">${glow(1080, 1080)}
<path d="${bolt}" fill="#ff4f6d" transform="translate(188 188) scale(11)"/></svg>`;

const omslag = `<svg xmlns="http://www.w3.org/2000/svg" width="1640" height="624">${glow(1640, 624)}
<path d="${bolt}" fill="#ff4f6d" transform="translate(1120 120) scale(6)"/>
<text x="260" y="270" ${font} font-size="120" font-weight="700" letter-spacing="-2" fill="#fff">Punch<tspan fill="#ff4f6d">Site</tspan></text>
<text x="264" y="350" ${font} font-size="46" fill="#fff" fill-opacity=".9">Websites en teksten die raak zijn.</text>
<text x="264" y="420" ${font} font-size="36" fill="#fff" fill-opacity=".75">Vanaf €175 excl. btw, vaste prijs vooraf</text>
<rect x="260" y="458" width="340" height="68" rx="34" fill="#ff4f6d"/>
<text x="430" y="503" text-anchor="middle" ${font} font-size="34" font-weight="700" fill="#12102b">punchsite.be</text></svg>`;

await sharp(Buffer.from(profiel)).png().toFile(uit + "facebook-profiel-bliksem-1080.png");
await sharp(Buffer.from(omslag)).png().toFile(uit + "facebook-omslag-site-1640x624.png");
console.log("ok");
