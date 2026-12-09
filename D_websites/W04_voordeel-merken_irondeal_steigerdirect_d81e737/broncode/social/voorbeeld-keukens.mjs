// Eerste voorbeeld KeukensVoordeel: Facebook-omslag en Instagram-bericht met het vaste logo en een foto van de eigen site.
import fs from "node:fs";
import { createRequire } from "node:module";
const require = createRequire("C:/Users/delil/Documents/ChatGPT/GevelZorg - nieuw ontwerp/package.json");
const sharp = require("sharp");
const R = "C:/Users/delil/Documents/ChatGPT/Zorg-merken/";
const logoWit = fs.readFileSync(R + "logos/keukensvoordeel-logo-wit.svg", "utf8");
const F = `font-family="Inter, Segoe UI, Arial, sans-serif"`;

async function maak(foto, w, h, overlay, uit) {
  const bg = await sharp(R + "assets/keukensvoordeel/" + foto).resize(w, h, { fit: "cover" }).toBuffer();
  await sharp(bg).composite([{ input: Buffer.from(overlay), top: 0, left: 0 }]).png().toFile(R + "social/keukensvoordeel/" + uit);
}
const logo = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${logoWit.replace(/^<svg[^>]*>|<\/svg>$/g, "")}</g>`;

await maak("keuken-01.webp", 1640, 624, `<svg xmlns="http://www.w3.org/2000/svg" width="1640" height="624">
<defs><linearGradient id="g" x1="0" x2="1"><stop offset="0" stop-color="#2b1a12" stop-opacity=".92"/><stop offset=".6" stop-color="#2b1a12" stop-opacity=".35"/><stop offset="1" stop-color="#2b1a12" stop-opacity="0"/></linearGradient></defs>
<rect width="1640" height="624" fill="url(#g)"/>${logo(90, 110, 1.1)}
<text x="110" y="430" ${F} font-size="46" fill="#fff">Keukens op maat, kwaliteit aan een voordelige prijs</text>
<rect x="110" y="470" width="420" height="70" rx="35" fill="#ff5a1f"/><text x="150" y="517" ${F} font-size="34" font-weight="700" fill="#fff">keukensvoordeel.be</text></svg>`, "voorbeeld-facebook-omslag.png");

await maak("keuken-03.webp", 1080, 1350, `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350">
<defs><linearGradient id="t" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141414" stop-opacity=".9"/><stop offset="1" stop-color="#141414" stop-opacity="0"/></linearGradient><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset=".45" stop-color="#2b1a12" stop-opacity="0"/><stop offset="1" stop-color="#2b1a12" stop-opacity=".95"/></linearGradient></defs>
<rect width="1080" height="1350" fill="url(#g)"/><rect width="1080" height="320" fill="url(#t)"/>${logo(50, 40, 0.9)}
<text x="70" y="1070" ${F} font-size="80" font-weight="800" fill="#fff">Uw droomkeuken,</text>
<text x="70" y="1160" ${F} font-size="80" font-weight="800" fill="#ff5a1f">zonder droomprijs.</text>
<text x="70" y="1250" ${F} font-size="40" fill="#fff" fill-opacity=".9">Gratis offerte via keukensvoordeel.be</text></svg>`, "voorbeeld-instagram-bericht.png");
console.log("ok");
