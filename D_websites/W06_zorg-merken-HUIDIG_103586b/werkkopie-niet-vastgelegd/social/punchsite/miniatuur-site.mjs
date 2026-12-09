// Miniaturen voor de Meta-videoadvertenties: een echte schermafbeelding van punchsite.be (owner 30 nov: "miniatuur moet een site tonen").
// Draaien: node social/punchsite/miniatuur-site.mjs  → miniatuur-site-1080.png (1:1) en miniatuur-site-1080x1920.png (9:16)
import { createRequire } from "node:module";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");
const uit = "C:/Users/delil/Documents/ChatGPT/Zorg-merken/social/punchsite/";
const laptop = "C:/Users/delil/Documents/ChatGPT/Zorg-merken/online-merken/video/materiaal/punchsite-laptop/pagina.jpg";
const font = `font-family="Space Grotesk, Inter, Segoe UI, Arial, sans-serif"`;
const glow = (w, h) => `<defs>
<radialGradient id="a" cx=".85" cy=".15" r=".6"><stop offset="0" stop-color="#ff4f6d" stop-opacity=".55"/><stop offset="1" stop-color="#ff4f6d" stop-opacity="0"/></radialGradient>
<radialGradient id="b" cx=".1" cy="1.1" r=".7"><stop offset="0" stop-color="#6a5cff" stop-opacity=".6"/><stop offset="1" stop-color="#6a5cff" stop-opacity="0"/></radialGradient></defs>
<rect width="${w}" height="${h}" fill="#12102b"/><rect width="${w}" height="${h}" fill="url(#a)"/><rect width="${w}" height="${h}" fill="url(#b)"/>`;

async function maak(w, h, bestand) {
  const sw = Math.round(w * 0.86), sh = Math.round(sw * 0.625); // bovenste deel van de site, 16:10
  const shot = await sharp(laptop).extract({ left: 0, top: 0, width: 1280, height: 800 }).resize(sw, sh).toBuffer();
  const rond = Buffer.from(`<svg width="${sw}" height="${sh}"><rect width="${sw}" height="${sh}" rx="22" fill="#fff"/></svg>`);
  const site = await sharp(shot).composite([{ input: rond, blend: "dest-in" }]).png().toBuffer();
  const top = Math.round((h - sh) / 2) - Math.round(h * 0.04);
  const achter = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${glow(w, h)}
<rect x="${(w - sw) / 2 - 8}" y="${top - 8}" width="${sw + 16}" height="${sh + 16}" rx="28" fill="#fff" fill-opacity=".12"/>
<text x="${w / 2}" y="${top + sh + Math.round(h * 0.09)}" text-anchor="middle" ${font} font-size="${Math.round(w * 0.06)}" font-weight="700" fill="#fff">punch<tspan fill="#ff4f6d">site</tspan>.be</text></svg>`;
  await sharp(Buffer.from(achter)).composite([{ input: site, left: Math.round((w - sw) / 2), top }]).png().toFile(uit + bestand);
}
await maak(1080, 1080, "miniatuur-site-1080.png");
await maak(1080, 1920, "miniatuur-site-1080x1920.png");
console.log("klaar");
