// Schrijft OVERZICHT.md uit de scripts en de controle van elke gemaakte video (werk/<id>/controle.json).
// Gebruik: node overzicht.mjs
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { VIDEOS } from "./scripts.mjs";
import { VIDEOS2 } from "./scripts2.mjs";
import { VIDEOS3 } from "./scripts3.mjs";
import { VIDEOS4 } from "./scripts4.mjs";

const MAP = path.dirname(fileURLToPath(import.meta.url));
const ONDERWERP = { tt01: "Geen tijd", tt02: "3 stappen", tt03: "Vaste prijs", tt04: "Bouw", tt05: "Horeca", tt06: "Kappers en schoonheid", tt07: "Zorg",
  tt08: "Voor en na", tt09: "Correctierondes", tt10: "Domein en inhoud van u", ig01: "3D bij Ultra", ig02: "Film extra bij Ultra", ig03: "Zo bestelt u",
  ig04: "Salon in eigen stijl", ig05: "Starters: Basic", fb01: "Geen tijd, hele werkwijze", fb02: "Vaste prijs, drie pakketten", fb03: "Bouw en vakmensen",
  fb04: "Horeca", fb05: "Zo bestelt u in 3 stappen" };

const rij = (v, i, map, onderwerp) => {
  const f = path.join(MAP, "werk", v.id, "controle.json");
  const c = existsSync(f) && existsSync(path.join(MAP, map, v.id + ".mp4")) ? JSON.parse(readFileSync(f, "utf8")) : null;
  const status = !c ? "nog niet gemaakt" : c.fouten?.length ? "fout: " + c.fouten.join("; ") : "gecontroleerd";
  return `| ${i + 1} | ${v.platform} | ${v.formaat} (${v.formaat === "9:16" ? "1080x1920" : "1080x1080"}) | ${c ? c.duur.toFixed(1) + " s" : ""} | ${onderwerp} | ${v.regels[0][1].replace(/\n/g, " ")} | \`${map}/${v.id}.mp4\` | ${status} |`;
};
const rijen = VIDEOS.map((v, i) => rij(v, i, v.platform.toLowerCase(), ONDERWERP[v.id]));
const rijen2 = VIDEOS2.map((v, i) => rij(v, i, "reeks2/" + v.platform.toLowerCase(), v.haak + (v.platform === "TikTok" ? " (ook Reels)" : "")));
const tabel = (titel, uitleg, lijst) => `

# ${titel}

${uitleg}

| Nr | Platform | Formaat | Duur | Onderwerp | Haak en openingszin | Bestand | Controle |
|---|---|---|---|---|---|---|---|
${lijst.map((v, i) => rij(v, i, v.map, v.haak)).join("\n")}
`;
const reeks2 = `

# Reeks 2: voorbeeld en werkwijze

Echte beelden van de eigen sites (opgenomen uit de eigen bouw in Zorg-merken/dist): scrollen op laptop en gsm, de film van punchsite.be,
het bestelformulier met een voorbeeldzaak (nooit verzonden, geen adres). Bevestigingsmail, voorbeeldmail, betaalscherm en correctieronde
zijn nagebouwd in de huisstijl met een VOORBEELD-stempel. Merksites dragen het label "Voorbeeld: eigen merk ..." (eigen merken, geen klantenprojecten).
Betaalscherm zoals de echte bestelpagina: Ultra €299 + film €49 = €348 excl. btw, btw 21% €73,08, te betalen €421,08. 9:16 voor TikTok en Reels, 1:1 voor Facebook.

| Nr | Platform | Formaat | Duur | Onderwerp | Haak en openingszin | Bestand | Controle |
|---|---|---|---|---|---|---|---|
${rijen2.join("\n")}
`;

writeFileSync(path.join(MAP, "OVERZICHT.md"), `# PunchSite video's, eerste reeks

Gemaakt op deze pc, niets gepubliceerd. De social-chats posten pas na akkoord.
Per video staan in dezelfde map: \`.mp4\` (video met ingebrande ondertitels), \`.srt\` (ondertitels apart) en \`.txt\` (script: gesproken tekst en tekst in beeld).

| Nr | Platform | Formaat | Duur | Onderwerp | Haak en openingszin | Bestand | Controle |
|---|---|---|---|---|---|---|---|
${rijen.join("\n")}

## Hoe gemaakt
* **Stem:** Piper (open source, lokaal) met de Vlaamse stem nl_BE rdh, licentie CC0. Gratis, geen account. Keuze eigenaar en coördinator, 29 november.
* **Beeld:** eigen tekeningen op een canvas in Chrome, beeld per beeld gecodeerd (H.264, 30 beelden per seconde) met AAC-geluid. Geen stockbeelden, geen muziek.
* **Ondertitels:** ingebrand, hoogstens 2 regels. Elke regel is apart ingesproken; de lengte van dat stuk bepaalt wanneer de ondertitel verschijnt, zodat stem en tekst samenvallen.
* **TikTok en Instagram:** 9:16. Boven 150 px, onder 350 px en rechts 120 px blijven vrij van tekst. TikTok eindigt met "Bestel op punchsite.be/bestellen".
* **Facebook:** 1:1.
* **Muziek:** geen. Wie wil, kiest op het platform zelf muziek uit de commerciële bibliotheek.

## Controle per video (automatisch, \`maak-video.mjs\`)
* Formaat en duur van het bestand, 30 beelden per seconde, beeld en geluid even lang.
* De video wordt afgespeeld; er moet echte beweging zijn. Op elke regel wordt een beeld genomen en bekeken (\`werk/<id>/beelden\`).
* Geluid: binnen elke ondertitel moet stem klinken, tussen de regels stilte, en de eerste stem valt hoogstens 0,2 s naast de tijdlijn.

## Teksten
Alleen wat op punchsite.be staat: Basic €175, Professional €219, Ultra €299 excl. btw; 3D +€50 bij Basic en Professional, gratis bij Ultra; bewegende film +€49 bij elk pakket (prijzen sinds 29 nov); twee correctierondes; domeinnaam en inhoud blijven van de klant; bestellen en betalen online, daarna een voorbeeld per mail en de correctierondes; online na akkoord (correctie eigenaar 29 nov: betalen bij het bestellen). Geen termijnen, garanties, klanten, cijfers of reviews. Geen streepjes als opsomming of scheidingsteken.

## Opnieuw maken
\`node maak-video.mjs fb01\` (of \`alles\`), daarna \`node overzicht.mjs\`. Node: \`C:\\Users\\delil\\AppData\\Local\\node-portable\\node-v26.13.1-win-x64\\node.exe\`.
` + reeks2 + tabel("Reeks 3: voorbeeldsites (9:16 en 1:1)", "Verzonnen demosites (hotel, kapper, nagelstudio, aannemer) met VOORBEELD-strook en eigen merksites. Boeken en afspraken zijn op maat, zonder prijs.", VIDEOS3) + tabel("Reeks 4: bibliotheek voor 60 dagen (9:16)", "Snelle shots tussen laptop en gsm, voor en na, prijs groot in beeld, gele oproep op het einde. Eén per dag.", VIDEOS4), "utf8");
console.log("OVERZICHT.md bijgewerkt");
