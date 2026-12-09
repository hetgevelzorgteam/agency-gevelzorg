// De film op de startpagina van PunchSite: zeven scènes van aanvraag tot online, getekend in de browser.
// Alles in de film is een voorbeeld (geen echte klant) en er staan geen prijzen of beloften in die de site niet noemt.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { showreel } from "./showreel.mjs";

export const STAPPEN = [
  ["Aanvraag", "U vertelt in een paar regels wat u nodig hebt."],
  ["Afstemmen", "We bespreken uw doel, stijl, kleuren en pagina's."],
  ["Foto's", "U stuurt uw foto's, logo en gegevens door."],
  ["Bouwen", "Uw website groeit blok voor blok."],
  ["Eerste keuring", "U bekijkt de testversie op computer en gsm."],
  ["Bijwerken", "Wat beter kan, passen we aan."],
  ["Klaar", "Na uw akkoord gaat uw website online."],
];

// Wat de stem zegt, één zin per stap. Spreektaal: dit wordt gehoord, niet gelezen.
export const ZINNEN = [
  "Het begint heel eenvoudig. U vertelt in een paar regels wat u nodig hebt.",
  "Dan stemmen we even af. Wat wilt u bereiken, en welke stijl past bij u?",
  "Stuur ons gerust uw foto's, uw logo en uw gegevens door.",
  "En dan bouwen we. Blok voor blok ziet u uw website groeien.",
  "U kijkt alles rustig na, op uw computer en op uw gsm.",
  "Kan iets beter? Zeg het, dan passen we het aan.",
  "Klaar. Na uw akkoord staat u online.",
];

// Eigen opnames of een AI-stem in online-merken/stem/ (1 tot 7 als .mp3, .m4a of .wav). Alleen de volledige reeks telt.
const STEMMAP = fileURLToPath(new URL("./stem/", import.meta.url));
export function stemBestanden(map = STEMMAP) {
  const namen = ZINNEN.map((_, i) => [".mp3", ".m4a", ".wav"].map((ext) => i + 1 + ext).find((naam) => existsSync(path.join(map, naam))));
  return namen.every(Boolean) ? namen : [];
}
const aiStem = () => existsSync(path.join(STEMMAP, "bron.txt")) && readFileSync(path.join(STEMMAP, "bron.txt"), "utf8").trim() === "ai";
const attr = (waarde) => JSON.stringify(waarde).replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");

function stemKnop() {
  const bestanden = stemBestanden().map((naam) => "/stem/" + naam);
  return `<button type="button" class="film-stem" data-film-stem data-bestanden="${attr(bestanden)}" data-zinnen="${attr(ZINNEN)}" aria-pressed="false" hidden>Met geluid</button>${bestanden.length && aiStem() ? '<span class="film-ai">AI-stem</span>' : ""}`;
}

const d = (s) => `style="--d:${s}s"`;
const foto = (kleur, vorm, i) => `<div class="f-foto vlieg" style="--d:${0.25 + i * 0.28}s;--x:${[-560, 520, -420, 600, -640, 460][i]}px;--y:${[-260, -300, 340, 280, 80, 40][i]}px;--r:${[-9, 7, 5, -6, 8, -5][i]}deg;left:${560 + (i % 3) * 215}px;top:${150 + Math.floor(i / 3) * 190}px"><svg viewBox="0 0 120 90" aria-hidden="true"><rect width="120" height="90" fill="${kleur}"/>${vorm}</svg></div>`;
const VORMEN = [
  '<path d="M14 70c0-24 22-34 46-34s46 10 46 34z" fill="#fff" opacity=".85"/><path d="M38 44l8 22M58 40l8 26M80 44l8 20" stroke="#c9803a" stroke-width="5"/>',
  '<rect x="22" y="34" width="76" height="46" fill="#fff" opacity=".9"/><path d="M16 36l12-18h64l12 18z" fill="#ff4f6d"/><rect x="50" y="52" width="20" height="28" fill="#12102b"/>',
  '<circle cx="86" cy="24" r="13" fill="#ffd66b"/><path d="M0 90l38-46 24 28 18-20 40 38z" fill="#fff" opacity=".8"/>',
  '<circle cx="44" cy="34" r="14" fill="#fff"/><circle cx="82" cy="40" r="12" fill="#fff" opacity=".75"/><path d="M20 90c2-26 46-26 48 0zM62 90c2-22 40-22 42 0z" fill="#fff" opacity=".85"/>',
  '<rect x="26" y="20" width="68" height="60" rx="8" fill="#fff" opacity=".9"/><rect x="38" y="36" width="44" height="30" rx="4" fill="#12102b"/><circle cx="60" cy="51" r="9" fill="#ff8a5c"/>',
  '<circle cx="60" cy="46" r="30" fill="#fff" opacity=".9"/><path d="M42 48l13 13 25-27" stroke="#12102b" stroke-width="8" fill="none"/>',
];

// Eén voorbeeldsite, hergebruikt in bouwen, keuring, bijwerken en klaar.
const site = (klasse = "", stap = false) => `<div class="m-site ${klasse}">
<div class="m-nav ${stap ? "val" : ""}" ${d(0.3)}><b>Bakkerij Voorbeeld</b><i></i><i></i><i></i></div>
<div class="m-held ${stap ? "val" : ""}" ${d(0.9)}><div><strong>Vers brood, elke ochtend</strong><span></span><span></span><em>Bestel</em></div><svg viewBox="0 0 120 90" aria-hidden="true"><rect width="120" height="90" rx="10" fill="#c9803a"/>${VORMEN[0]}</svg></div>
<div class="m-rij">${[0, 1, 2].map((i) => `<div class="m-kaart ${stap ? "val" : ""}" ${d(1.7 + i * 0.3)}><svg viewBox="0 0 120 90" aria-hidden="true"><rect width="120" height="90" fill="${["#ff8a5c", "#6a5cff", "#2fb58a"][i]}"/>${VORMEN[[1, 2, 3][i]]}</svg><span></span><span></span></div>`).join("")}</div>
<div class="m-voet ${stap ? "val" : ""}" ${d(2.8)}></div></div>`;
const venster = (adres, inhoud, extra = "") => `<div class="m-venster ${extra}"><div class="m-balk"><u></u><u></u><u></u><span>${adres}</span></div>${inhoud}</div>`;

const SCENES = [
  // 1 Aanvraag
  `<div class="f-melding in" ${d(3.9)}><b>Nieuwe aanvraag</b><span>Bakkerij Voorbeeld</span></div>
<div class="f-gsm op"><div class="f-gsm-kop">Vraag een voorstel</div>
<label ${d(0.4)} class="in">Uw zaak<span class="veld" data-tik="Bakkerij Voorbeeld" data-na="600"></span></label>
<label ${d(0.7)} class="in">Wat zoekt u<span class="veld groot" data-tik="Een website waarop klanten onze broden zien en kunnen bestellen." data-na="1500"></span></label>
<div class="f-knop in" ${d(1)}>Verstuur</div></div>
<svg class="f-vliegtuig" viewBox="0 0 64 64" aria-hidden="true"><path d="M4 30L60 6 42 58 31 39z" fill="#fff"/><path d="M31 39L60 6 22 34z" fill="#ff4f6d"/></svg>`,
  // 2 Afstemmen
  `<div class="f-bel wij pop" ${d(0.2)}>Wat moet uw website opleveren?</div>
<div class="f-bel klant pop" ${d(0.9)}>Meer bestellingen voor het weekend.</div>
<div class="f-bel wij pop" ${d(1.6)}>Welke stijl past bij u?</div>
<div class="f-chips"><span class="pop gekozen" ${d(2.1)}>Warm</span><span class="pop" ${d(2.25)}>Strak</span><span class="pop" ${d(2.4)}>Gedurfd</span></div>
<div class="f-kleuren">${["#c9803a", "#ff4f6d", "#6a5cff", "#2fb58a", "#ffd66b"].map((k, i) => `<i class="pop ${i === 0 ? "gekozen" : ""}" style="--d:${2.7 + i * 0.12}s;background:${k}"></i>`).join("")}</div>
<ul class="f-paginas">${["Start", "Ons brood", "Over ons", "Contact"].map((p, i) => `<li class="in" ${d(3.2 + i * 0.28)}>${p}</li>`).join("")}</ul>`,
  // 3 Foto's
  `${["#c9803a", "#6a5cff", "#2fb58a", "#ff8a5c", "#3a86ff", "#ff4f6d"].map((k, i) => foto(k, VORMEN[i], i)).join("")}
<div class="f-map in" ${d(2.4)}><span>Foto's, logo en teksten</span><div class="f-voortgang"><i></i></div><em class="in" ${d(4)}>Alles ontvangen</em></div>`,
  // 4 Bouwen
  `<pre class="f-code" aria-hidden="true">${['<header>', '  logo: "Bakkerij"', '  menu: 4 pagina\'s', '</header>', '<held>', '  kop: "Vers brood"', '  knop: "Bestel"', '</held>', '<kaarten aantal="3">', '  foto + tekst', '</kaarten>', 'gsm: passend', 'snelheid: licht'].map((r, i) => `<span class="regel" ${d(0.2 + i * 0.28)}>${r.replace(/</g, "&lt;").replace(/>/g, "&gt;")}</span>`).join("")}</pre>
${venster("uwzaak.be (testversie)", site("", true), "bouw op")}
<svg class="f-cursor" viewBox="0 0 32 32" aria-hidden="true"><path d="M5 3l22 12-10 2-5 10z" fill="#fff" stroke="#12102b" stroke-width="2"/></svg>`,
  // 5 Eerste keuring
  `${venster("uwzaak.be (testversie)", site(), "keur op")}
<div class="f-gsm mini op"><div class="m-klein">${site("smal")}</div></div>
<div class="f-loep" aria-hidden="true"></div>
<ul class="f-vink">${["Teksten", "Foto's", "Werkt op gsm"].map((p, i) => `<li class="in" ${d(1 + i * 0.7)}>${p}</li>`).join("")}</ul>
<div class="f-pin pop" ${d(3.4)}>Mag de foto groter?</div>`,
  // 6 Bijwerken
  `${venster("uwzaak.be (testversie)", site("beter"), "keur")}
<div class="f-pin groen pop" ${d(1.8)}>Aangepast</div>
<div class="f-pin klant pop" ${d(3)}>Zo is het helemaal goed!</div>`,
  // 7 Klaar
  `${venster('<b class="slot"></b>uwzaak.be', site("beter"), "klaar op")}
<div class="f-live pop" ${d(0.9)}>Online</div>
<div class="f-klaar in" ${d(1.4)}>Klaar.</div>
<svg class="f-raket" viewBox="0 0 80 140" aria-hidden="true"><path d="M40 4c22 20 26 52 18 82H22C14 56 18 24 40 4z" fill="#fff"/><circle cx="40" cy="48" r="11" fill="#6a5cff"/><path d="M22 66L6 96l18-8zM58 66l16 30-18-8z" fill="#ff4f6d"/><path class="vlam" d="M28 90h24l-12 44z" fill="#ffd66b"/></svg>
<div class="f-confetti" aria-hidden="true"></div>`,
];

// demo = alleen de film (bij de prijs op de pakkettenpagina), zonder de grote kop ernaast.
export function film(b, { demo = false } = {}) {
  // knal = de drukkere versie: sneller, met een opening, flitsende overgangen en bewegende woorden (knal.js en knal.css).
  const knal = Boolean(b.knal);
  const kop = "Van aanvraag tot online. Kijk maar.";
  return `<section class="film${demo ? " demo" : ""}${knal ? " knal" : ""}"${knal ? ' data-tempo="1.65" data-duur="6200"' : ""} data-film>
${knal && !demo ? showreel() : ""}${knal && !demo ? '<div class="k-intro" aria-hidden="true"><i></i><i></i><svg viewBox="0 0 64 64"><path d="M37 2 10 36h17l-6 26 33-38H35z"/></svg><p><b>Vraag.</b><b>Bouw.</b><b>Online.</b></p></div>' : ""}<div class="film-doek" role="img" aria-label="Filmpje in zeven stappen: aanvraag, afstemmen, foto's, bouwen, eerste keuring, bijwerken en klaar. Met een voorbeeldzaak."><div class="film-podium" aria-hidden="true">
${SCENES.map((s, i) => `<div class="scene s${i + 1}">${s}</div>`).join("")}
<span class="f-voorbeeld">Voorbeeld</span></div></div>
${demo ? "" : `<div class="film-tekst"><p class="eyebrow">${knal ? 'Websites en teksten die <span class="k-wissel"><span>raak zijn.</span><span>knallen.</span><span>opvallen.</span></span>' : b.tagline}</p><h1>${knal ? kop.split(" ").map((w, i) => `<span style="--i:${i}">${w}</span>`).join(" ") : kop}</h1>
<p class="lead">Uw website en teksten, klaar om te gebruiken. U krijgt vooraf een duidelijk voorstel: wat we maken, wat u aanlevert, wat het kost en wanneer het klaar is.</p>
<div class="ctas"><a class="button" href="${b.bestellen ? "/bestellen" : "/aanvraag"}">${b.bestellen ? "Bestel online" : "Start uw website"}</a><button type="button" class="button tweede" data-film-groot aria-pressed="false">Film groot</button></div></div>`}
<div class="film-onder"><p class="film-titel" aria-live="off"><b data-film-stap>Stap 1: Aanvraag</b><span data-film-uitleg>${STAPPEN[0][1]}</span></p>
<div class="film-balk"><button type="button" class="film-pauze" data-film-pauze aria-label="Film pauzeren">II</button>
<ol>${STAPPEN.map(([t, u], i) => `<li><button type="button" data-film-ga="${i}" data-titel="Stap ${i + 1}: ${t}" data-uitleg="${u}"><i></i><span>${t}</span></button></li>`).join("")}</ol>${b.stem ? stemKnop() : ""}</div></div>
</section>`;
}
