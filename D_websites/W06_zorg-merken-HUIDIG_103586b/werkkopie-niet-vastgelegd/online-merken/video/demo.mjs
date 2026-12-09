// Bouwt vier verzonnen demosites voor reeks 3 (hotel, kapper, nagelstudio, aannemer) in werk/demo/<id>/index.html.
// Verzonnen namen en eigen kleuren, eigen tekeningen (SVG en CSS), geen foto's of logo's van anderen, geen adres of telefoon,
// geen reviews of cijfers. Elke site draagt een vaste "VOORBEELD"-strook. Boeken werkt in de pagina zelf (window.demo), niets wordt verstuurd.
// Gebruik: node demo.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const MAP = path.dirname(fileURLToPath(import.meta.url));

// ---------- tekeningen ----------
const SVG = {
  kamer: (a, b) => `<svg viewBox="0 0 400 260"><defs><linearGradient id="m" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="260" fill="url(#m)"/><rect x="250" y="30" width="110" height="120" rx="6" fill="#fff" opacity=".35"/><path d="M250 150h110M305 30v120" stroke="#fff" stroke-width="4" opacity=".6"/><circle cx="330" cy="70" r="16" fill="#ffe9b0" opacity=".9"/><rect x="40" y="150" width="230" height="60" rx="10" fill="#fff"/><rect x="40" y="120" width="230" height="40" rx="14" fill="#f4efe8"/><rect x="55" y="108" width="70" height="30" rx="12" fill="#fff"/><rect x="135" y="108" width="70" height="30" rx="12" fill="#fff"/><rect x="40" y="190" width="230" height="20" fill="${b}" opacity=".5"/><rect x="290" y="170" width="40" height="40" rx="6" fill="#fff" opacity=".8"/><circle cx="310" cy="160" r="10" fill="#ffd98a"/></svg>`,
  zee: (a, b) => `<svg viewBox="0 0 400 260"><defs><linearGradient id="z" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${b}"/></linearGradient></defs><rect width="400" height="260" fill="url(#z)"/><circle cx="300" cy="90" r="40" fill="#ffe3a3"/><path d="M0 170q50-20 100 0t100 0 100 0 100 0v90H0z" fill="#fff" opacity=".35"/><path d="M0 200q50-20 100 0t100 0 100 0 100 0v60H0z" fill="#fff" opacity=".55"/><path d="M0 230q60-30 140-10t160 0 100-10v50H0z" fill="#f3dfbf"/></svg>`,
  stoel: (a, b) => `<svg viewBox="0 0 400 260"><rect width="400" height="260" fill="${a}"/><rect x="60" y="30" width="150" height="190" rx="75" fill="#fff" opacity=".25"/><rect x="100" y="60" width="70" height="90" rx="30" fill="${b}"/><rect x="85" y="140" width="100" height="40" rx="14" fill="${b}"/><rect x="128" y="180" width="14" height="40" fill="#222"/><rect x="95" y="215" width="80" height="10" rx="5" fill="#222"/><g transform="translate(270 70) rotate(-20)"><circle cx="0" cy="90" r="16" fill="none" stroke="#fff" stroke-width="8"/><circle cx="40" cy="90" r="16" fill="none" stroke="#fff" stroke-width="8"/><path d="M10 78L60 0M30 78L-20 0" stroke="#fff" stroke-width="8" stroke-linecap="round"/></g></svg>`,
  flesjes: (a, b) => `<svg viewBox="0 0 400 260"><rect width="400" height="260" fill="${a}"/>${["#ff7aa8", "#c98bff", "#ffb36b", "#ff5c7a", "#8fd3c7"].map((k, i) => `<g transform="translate(${50 + i * 68} ${110 + (i % 2) * 20})"><rect x="0" y="40" width="44" height="70" rx="12" fill="${k}"/><rect x="10" y="0" width="24" height="44" rx="6" fill="${b}"/><rect x="6" y="50" width="8" height="40" rx="4" fill="#fff" opacity=".45"/></g>`).join("")}</svg>`,
  hand: (a, b) => `<svg viewBox="0 0 400 260"><rect width="400" height="260" fill="${a}"/><circle cx="320" cy="60" r="70" fill="#fff" opacity=".25"/>${[0, 1, 2, 3].map((i) => `<rect x="${120 + i * 42}" y="${70 - Math.abs(i - 1.5) * 18}" width="34" height="150" rx="17" fill="#f6d2bd"/><rect x="${124 + i * 42}" y="${74 - Math.abs(i - 1.5) * 18}" width="26" height="34" rx="13" fill="${b}"/>`).join("")}<rect x="110" y="170" width="190" height="90" rx="40" fill="#f6d2bd"/></svg>`,
  huis: (a, b) => `<svg viewBox="0 0 400 260"><rect width="400" height="260" fill="${a}"/><circle cx="330" cy="60" r="28" fill="#ffd36e"/><path d="M60 140l90-70 90 70v100H60z" fill="#fff"/><path d="M40 150l110-90 110 90" stroke="${b}" stroke-width="16" fill="none" stroke-linejoin="round"/><rect x="95" y="160" width="40" height="40" fill="${b}" opacity=".35"/><rect x="165" y="170" width="40" height="70" fill="${b}"/><g stroke="#ffb02e" stroke-width="7"><path d="M280 240V90M340 240V90"/>${[0, 1, 2, 3].map((i) => `<path d="M280 ${110 + i * 36}h60"/>`).join("")}</g><rect x="270" y="80" width="80" height="10" fill="#555"/></svg>`,
  gevel: (a, b) => `<svg viewBox="0 0 400 260"><rect width="400" height="260" fill="${a}"/>${Array.from({ length: 9 }, (_, r) => Array.from({ length: 8 }, (_, c) => `<rect x="${(r % 2) * 25 + c * 52 - 20}" y="${r * 29}" width="48" height="25" rx="2" fill="${b}" opacity="${0.55 + ((r * 7 + c * 3) % 5) / 12}"/>`).join("")).join("")}<rect x="140" y="80" width="110" height="130" fill="#fff" opacity=".9"/><path d="M195 80v130M140 145h110" stroke="${a}" stroke-width="6"/></svg>`,
};

// ---------- gedeelde opmaak en boekingsmodule ----------
const CSS = (k) => `
*{box-sizing:border-box;margin:0;padding:0}html{scroll-behavior:smooth}body{font-family:${k.font};color:${k.tekst};background:${k.bg};line-height:1.55}
a{color:inherit;text-decoration:none}.wrap{max-width:1140px;margin:0 auto;padding:0 28px}
.strook{position:fixed;top:14px;right:-46px;transform:rotate(35deg);background:#111;color:#fff;font:700 13px/1 system-ui;letter-spacing:.12em;padding:9px 60px;z-index:50;box-shadow:0 6px 20px rgba(0,0,0,.25)}
header{position:sticky;top:0;z-index:20;background:${k.kop};backdrop-filter:blur(10px);border-bottom:1px solid rgba(0,0,0,.06)}
header .wrap{display:flex;align-items:center;justify-content:space-between;height:74px}.logo{font:800 24px/1 ${k.titel};letter-spacing:-.02em;display:flex;gap:10px;align-items:center}
.logo i{width:30px;height:30px;border-radius:10px;background:linear-gradient(135deg,${k.a},${k.b});display:inline-block}
nav{display:flex;gap:26px;font-weight:600;font-size:15px}.knop{display:inline-flex;align-items:center;gap:10px;background:${k.a};color:#fff;border-radius:999px;padding:14px 26px;font-weight:700;border:0;font-size:16px;cursor:pointer;box-shadow:0 10px 30px ${k.a}55}
.knop.licht{background:#fff;color:${k.tekst};box-shadow:none;border:1px solid rgba(0,0,0,.1)}
.held{position:relative;overflow:hidden;padding:90px 0 110px;background:${k.held}}.held .wrap{display:grid;grid-template-columns:1.05fr .95fr;gap:50px;align-items:center}
.held h1{font:800 clamp(40px,6vw,72px)/1.02 ${k.titel};letter-spacing:-.03em;color:${k.heldTekst}}.held p{font-size:19px;margin:22px 0 30px;color:${k.heldTekst};opacity:.85;max-width:520px}
.held .kader{border-radius:28px;overflow:hidden;box-shadow:0 40px 80px rgba(0,0,0,.25);transform:rotate(2deg);animation:zweef 6s ease-in-out infinite}
.held .kader svg{display:block;width:100%;height:auto}.bol{position:absolute;border-radius:50%;filter:blur(2px);opacity:.5;animation:zweef 8s ease-in-out infinite}
@keyframes zweef{0%,100%{transform:translateY(0) rotate(2deg)}50%{transform:translateY(-14px) rotate(-1deg)}}
@keyframes op{from{opacity:0;transform:translateY(30px)}to{opacity:1;transform:none}}.held h1,.held p,.held .knoppen{animation:op .9s both}.held p{animation-delay:.15s}.held .knoppen{animation-delay:.3s}
section{padding:90px 0}.kop2{font:800 clamp(30px,4vw,46px)/1.1 ${k.titel};letter-spacing:-.02em;margin-bottom:14px}.sub{opacity:.75;font-size:18px;max-width:600px;margin-bottom:40px}
.label{display:inline-block;font:700 12px/1 system-ui;letter-spacing:.16em;text-transform:uppercase;color:${k.a};margin-bottom:14px}
.kaarten{display:grid;grid-template-columns:repeat(3,1fr);gap:24px}.kaart{background:${k.kaart};border-radius:24px;overflow:hidden;box-shadow:0 14px 40px rgba(0,0,0,.08);transition:transform .3s}
.kaart:hover{transform:translateY(-6px)}.kaart svg{display:block;width:100%;height:auto}.kaart div{padding:22px 24px 26px}.kaart h3{font:700 21px/1.2 ${k.titel};margin-bottom:6px}.kaart p{opacity:.75;font-size:15px}
.band{background:${k.band};color:#fff}.band .wrap{display:grid;grid-template-columns:repeat(3,1fr);gap:30px}.band h3{font:700 20px/1.2 ${k.titel};margin-bottom:8px}.band p{opacity:.8}
.boek{background:${k.kaart};border-radius:30px;box-shadow:0 30px 70px rgba(0,0,0,.12);display:grid;grid-template-columns:.9fr 1.1fr;overflow:hidden}
.boek .links{padding:40px;background:linear-gradient(160deg,${k.a},${k.b});color:#fff}.boek .links h3{font:800 32px/1.1 ${k.titel};margin-bottom:14px}.boek .links ol{margin:24px 0 0 20px;display:grid;gap:10px;font-weight:600}
.boek .rechts{padding:36px 40px}.stap{display:none;animation:op .5s both}.stap.aan{display:block}.stap h4{font:700 20px/1.2 ${k.titel};margin-bottom:16px}
.opties{display:grid;gap:12px}.optie{display:flex;justify-content:space-between;align-items:center;padding:16px 18px;border:2px solid rgba(0,0,0,.08);border-radius:16px;font-weight:600;cursor:pointer;transition:.2s}
.optie small{display:block;font-weight:500;opacity:.6}.optie.gekozen{border-color:${k.a};background:${k.a}14;box-shadow:0 0 0 4px ${k.a}22}
.kal{display:grid;grid-template-columns:repeat(7,1fr);gap:8px;text-align:center}.kal b{font-size:12px;opacity:.5}.kal span{padding:12px 0;border-radius:12px;font-weight:600;background:rgba(0,0,0,.04);cursor:pointer}
.kal span.weg{opacity:.25}.kal span.gekozen{background:${k.a};color:#fff;transform:scale(1.08);box-shadow:0 8px 20px ${k.a}66}.kal span.bereik{background:${k.a}33}
.tijden{display:grid;grid-template-columns:repeat(4,1fr);gap:10px;margin-top:14px}.tijden span{padding:12px;border-radius:12px;text-align:center;font-weight:700;border:2px solid rgba(0,0,0,.08);cursor:pointer}
.tijden span.gekozen{background:${k.a};color:#fff;border-color:${k.a}}.tijden span.vol{opacity:.3;text-decoration:line-through}
.veld{display:grid;gap:6px;margin-bottom:14px;font-weight:600;font-size:14px}.veld input,.veld textarea,.veld select{font:inherit;font-weight:500;padding:14px 16px;border-radius:14px;border:2px solid rgba(0,0,0,.1);background:#fff}
.klaar{text-align:center;padding:30px 0}.klaar .vink{width:90px;height:90px;border-radius:50%;background:#2bc48a;color:#fff;display:grid;place-items:center;font-size:48px;margin:0 auto 18px;animation:plop .6s both}
@keyframes plop{0%{transform:scale(0)}70%{transform:scale(1.15)}to{transform:scale(1)}}.onder{display:flex;justify-content:space-between;align-items:center;margin-top:22px}
.galerij{display:grid;grid-template-columns:2fr 1fr 1fr;grid-template-rows:220px 220px;gap:18px}.galerij>div{border-radius:22px;overflow:hidden}.galerij>div:first-child{grid-row:span 2}.galerij svg{width:100%;height:100%;display:block}
.kaartje{position:relative;border-radius:24px;overflow:hidden;background:${k.band};height:320px}.kaartje svg{width:100%;height:100%}
footer{padding:50px 0;background:#0d0d14;color:#fff;opacity:.95}footer .wrap{display:flex;justify-content:space-between;flex-wrap:wrap;gap:20px;font-size:14px;opacity:.8}
@media(max-width:800px){nav{display:none}.held{padding:50px 0 70px}.held .wrap,.boek,.kaarten,.band .wrap{grid-template-columns:1fr}.galerij{grid-template-columns:1fr 1fr;grid-template-rows:160px 160px 160px}.galerij>div:first-child{grid-column:span 2;grid-row:auto}.tijden{grid-template-columns:repeat(3,1fr)}.boek .links,.boek .rechts{padding:28px}}
`;

const JS = `
window.demo = {
  stap(n) { document.querySelectorAll('.stap').forEach((s, i) => s.classList.toggle('aan', i === n)); },
  kies(sel) { const e = document.querySelector(sel); if (!e) return; e.parentElement.querySelectorAll('.gekozen').forEach(x => x.classList.remove('gekozen')); e.classList.add('gekozen'); },
  bereik(a, b) { document.querySelectorAll('.kal span[data-d]').forEach(s => { const d = +s.dataset.d; s.classList.toggle('bereik', d > a && d < b); s.classList.toggle('gekozen', d === a || d === b); }); },
  typ(sel, t) { const e = document.querySelector(sel); if (e) e.value = t; },
  naar(sel) { const e = document.querySelector(sel); if (e) scrollTo({ top: e.getBoundingClientRect().top + scrollY - 90, behavior: 'instant' }); },
};
document.querySelectorAll('.optie,.tijden span:not(.vol),.kal span[data-d]').forEach(e => e.addEventListener('click', () => demo.kies('#' + e.id)));
`;

const kalender = (vrij = [3, 4, 5, 9, 10, 11, 12, 16, 17, 18, 19, 23, 24, 25]) => `<div class="kal">${["ma", "di", "wo", "do", "vr", "za", "zo"].map((d) => `<b>${d}</b>`).join("")}${Array.from({ length: 28 }, (_, i) => `<span id="d${i + 1}" data-d="${i + 1}" class="${vrij.includes(i + 1) ? "" : "weg"}">${i + 1}</span>`).join("")}</div>`;
const tijden = (lijst, vol = []) => `<div class="tijden">${lijst.map((t, i) => `<span id="t${i}" class="${vol.includes(i) ? "vol" : ""}">${t}</span>`).join("")}</div>`;
const opties = (lijst, voorvoegsel = "o") => `<div class="opties">${lijst.map(([t, s, r], i) => `<div class="optie" id="${voorvoegsel}${i}"><span>${t}<small>${s}</small></span><span>${r || ""}</span></div>`).join("")}</div>`;

function pagina(k) {
  return `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${k.naam} (voorbeeld)</title><style>${CSS(k)}</style></head><body>
<div class="strook">VOORBEELD</div>
<header><div class="wrap"><a class="logo" href="#"><i></i>${k.naam}</a><nav>${k.nav.map((n) => `<a href="#">${n}</a>`).join("")}</nav><a class="knop" href="#boek">${k.cta}</a></div></header>
<section class="held"><span class="bol" style="width:320px;height:320px;background:${k.b};left:-80px;top:-60px"></span><span class="bol" style="width:220px;height:220px;background:${k.a};right:8%;bottom:-60px;animation-delay:-3s"></span>
<div class="wrap"><div><span class="label">${k.ondertitel}</span><h1>${k.titelTekst}</h1><p>${k.intro}</p><div class="knoppen"><a class="knop" href="#boek">${k.cta}</a> <a class="knop licht" href="#">${k.cta2}</a></div></div>
<div class="kader">${k.heldBeeld}</div></div></section>
<section><div class="wrap"><span class="label">${k.aanbodLabel}</span><h2 class="kop2">${k.aanbodTitel}</h2><p class="sub">${k.aanbodSub}</p><div class="kaarten">${k.kaarten.map(([t, s, b]) => `<div class="kaart">${b}<div><h3>${t}</h3><p>${s}</p></div></div>`).join("")}</div></div></section>
<section class="band"><div class="wrap">${k.troeven.map(([t, s]) => `<div><h3>${t}</h3><p>${s}</p></div>`).join("")}</div></section>
<section id="boek"><div class="wrap"><div class="boek"><div class="links"><span class="label" style="color:#fff;opacity:.8">${k.boekLabel}</span><h3>${k.boekTitel}</h3><p>${k.boekSub}</p><ol>${k.boekStappen.map((s) => `<li>${s}</li>`).join("")}</ol></div>
<div class="rechts">${k.stappen.map((s, i) => `<div class="stap${i === 0 ? " aan" : ""}">${s}</div>`).join("")}</div></div></div></section>
${k.extra || ""}
<footer><div class="wrap"><span>${k.naam}, voorbeeldsite gemaakt door PunchSite</span><span>Verzonnen zaak. Alle namen en beelden zijn voorbeelden.</span></div></footer>
<script>${JS}</script></body></html>`;
}

const SITES = {
  hotel: { naam: "Hotel Zeewaarts", font: "'Segoe UI',system-ui,sans-serif", titel: "Georgia,'Times New Roman',serif", a: "#1f6f8b", b: "#e9b872", tekst: "#14232b", bg: "#f7f4ef", kop: "rgba(247,244,239,.85)", kaart: "#fff", band: "#14323d",
    held: "linear-gradient(160deg,#dff1f4,#f7f4ef 60%)", heldTekst: "#14232b", nav: ["Kamers", "Ontbijt", "Omgeving", "Contact"], cta: "Boek nu", cta2: "Bekijk kamers",
    ondertitel: "Boetiekhotel aan zee", titelTekst: "Wakker worden met zicht op zee", intro: "Rustige kamers, een uitgebreid ontbijt en het strand op wandelafstand. Kies uw kamer en uw data, en boek meteen online.",
    heldBeeld: SVG.zee("#9ed3df", "#f6e3c6"), aanbodLabel: "Onze kamers", aanbodTitel: "Kies de kamer die bij u past", aanbodSub: "Elke kamer is licht, stil en met zorg ingericht.",
    kaarten: [["Kamer Duin", "Twee personen, zicht op de duinen", SVG.kamer("#cfe6ea", "#1f6f8b")], ["Kamer Zee", "Twee personen, balkon met zeezicht", SVG.kamer("#f3e3cc", "#c98d3f")], ["Suite Horizon", "Vier personen, aparte zithoek", SVG.kamer("#dfe0f1", "#5a5fa8")]],
    troeven: [["Ontbijt aan tafel", "Vers bereid, elke ochtend."], ["Fietsen te huur", "Verken de kust op uw tempo."], ["Online boeken", "Kamer, data en gegevens in een paar stappen."]],
    boekLabel: "Online boeken", boekTitel: "Boek uw verblijf", boekSub: "In drie korte stappen.", boekStappen: ["Kies uw kamer", "Kies uw data", "Bevestig"],
    stappen: [`<h4>1. Kies uw kamer</h4>${opties([["Kamer Duin", "2 personen"], ["Kamer Zee", "2 personen, balkon"], ["Suite Horizon", "4 personen"]])}`,
      `<h4>2. Kies uw data</h4>${kalender()}<div class="onder"><span>Aankomst en vertrek</span><span class="knop">Verder</span></div>`,
      `<h4>3. Uw gegevens</h4><div class="veld">Naam<input value="" id="v-naam"></div><div class="veld">E-mail<input value="" id="v-mail"></div><span class="knop">Bevestig boeking</span>`,
      `<div class="klaar"><div class="vink">✓</div><h4>Uw kamer is geboekt</h4><p>U krijgt een bevestiging per mail.</p></div>`],
    extra: `<section style="padding-top:0"><div class="wrap"><div class="galerij"><div>${SVG.zee("#7fc4d4", "#f1dcb8")}</div><div>${SVG.kamer("#e8dccb", "#8a6a3f")}</div><div>${SVG.kamer("#d9e8ec", "#1f6f8b")}</div><div>${SVG.zee("#f2c9a0", "#f7ede0")}</div><div>${SVG.kamer("#e4e1f3", "#5a5fa8")}</div></div></div></section>` },
  kapper: { naam: "Kapsalon Kruinwerk", font: "'Segoe UI',system-ui,sans-serif", titel: "'Segoe UI Black','Arial Black',sans-serif", a: "#d9485f", b: "#1c1c28", tekst: "#1c1c28", bg: "#fbf7f4", kop: "rgba(251,247,244,.85)", kaart: "#fff", band: "#1c1c28",
    held: "linear-gradient(135deg,#1c1c28,#3a2333)", heldTekst: "#fff", nav: ["Behandelingen", "Team", "Werk", "Afspraak"], cta: "Maak een afspraak", cta2: "Behandelingen",
    ondertitel: "Kapper voor dames en heren", titelTekst: "Uw nieuwe look, op uw moment", intro: "Knippen, kleuren en stylen in een warme zaak. Kies zelf uw behandeling en een vrij moment, ook buiten de openingsuren online.",
    heldBeeld: SVG.stoel("#d9485f", "#1c1c28"), aanbodLabel: "Behandelingen", aanbodTitel: "Wat mogen we voor u doen?", aanbodSub: "Een greep uit onze behandelingen.",
    kaarten: [["Knippen en brushen", "Wassen, knippen en stylen", SVG.stoel("#f1d6da", "#d9485f")], ["Kleuren", "Volledige kleur of uitgroei", SVG.flesjes("#2a2233", "#ddd")], ["Heren", "Knippen en baard", SVG.stoel("#e3e0ef", "#1c1c28")]],
    troeven: [["Online afspraken", "Dag en uur kiezen in een paar tikken."], ["Persoonlijk advies", "We bekijken samen wat bij u past."], ["Herinnering per mail", "Zo vergeet u uw afspraak niet."]],
    boekLabel: "Afspraak maken", boekTitel: "Kies uw moment", boekSub: "Behandeling, dag en uur.", boekStappen: ["Behandeling", "Dag en uur", "Bevestiging"],
    stappen: [`<h4>1. Kies een behandeling</h4>${opties([["Knippen en brushen", "ongeveer 45 minuten"], ["Kleuren", "ongeveer 90 minuten"], ["Heren knippen", "ongeveer 30 minuten"]])}`,
      `<h4>2. Kies dag en uur</h4>${kalender()}${tijden(["9:00", "9:45", "10:30", "11:15", "13:30", "14:15", "15:00", "15:45"], [1, 4])}`,
      `<h4>3. Uw gegevens</h4><div class="veld">Naam<input id="v-naam"></div><div class="veld">E-mail<input id="v-mail"></div><span class="knop">Bevestig afspraak</span>`,
      `<div class="klaar"><div class="vink">✓</div><h4>Uw afspraak staat vast</h4><p>U krijgt een bevestiging per mail.</p></div>`],
    extra: `<section style="padding-top:0"><div class="wrap"><div class="galerij"><div>${SVG.stoel("#3a2333", "#d9485f")}</div><div>${SVG.flesjes("#f6e1e4", "#1c1c28")}</div><div>${SVG.stoel("#f2ede8", "#1c1c28")}</div><div>${SVG.flesjes("#1c1c28", "#eee")}</div><div>${SVG.stoel("#d9485f", "#fff")}</div></div></div></section>` },
  nagels: { naam: "Nagelstudio Glanslab", font: "'Segoe UI',system-ui,sans-serif", titel: "Georgia,serif", a: "#b04fd6", b: "#ff8fb1", tekst: "#2b1633", bg: "#fff6fa", kop: "rgba(255,246,250,.85)", kaart: "#fff", band: "#3b1748",
    held: "linear-gradient(135deg,#ffe3ef,#f1e0ff)", heldTekst: "#2b1633", nav: ["Behandelingen", "Kleuren", "Prijzen", "Boeken"], cta: "Boek online", cta2: "Kleuren bekijken",
    ondertitel: "Nagelstudio", titelTekst: "Mooie nagels, zonder wachten", intro: "Gellak, verlenging en nail art. Kies uw behandeling en een vrij tijdslot, en boek in een minuut.",
    heldBeeld: SVG.hand("#ffd6e6", "#b04fd6"), aanbodLabel: "Behandelingen", aanbodTitel: "Kies uw behandeling", aanbodSub: "Van een snelle lak tot volledige nail art.",
    kaarten: [["Gellak", "Glanzend en sterk", SVG.hand("#f6dcff", "#b04fd6")], ["Verlenging", "Natuurlijk of opvallend", SVG.hand("#ffe0ea", "#ff5c7a")], ["Nail art", "Uw eigen ontwerp", SVG.flesjes("#fff0f6", "#2b1633")]],
    troeven: [["Boeken met een tik", "Kies uw tijdslot op uw gsm."], ["Honderden kleuren", "Altijd een kleur die bij u past."], ["Bevestiging per mail", "Meteen zwart op wit."]],
    boekLabel: "Online boeken", boekTitel: "Boek uw behandeling", boekSub: "Behandeling, dag en tijdslot.", boekStappen: ["Behandeling", "Tijdslot", "Bevestiging"],
    stappen: [`<h4>1. Kies een behandeling</h4>${opties([["Gellak", "ongeveer 45 minuten"], ["Verlenging", "ongeveer 90 minuten"], ["Nail art", "ongeveer 60 minuten"]])}`,
      `<h4>2. Kies dag en tijdslot</h4>${kalender()}${tijden(["10:00", "11:00", "12:00", "13:30", "14:30", "15:30", "16:30", "17:30"], [0, 5])}`,
      `<h4>3. Uw gegevens</h4><div class="veld">Naam<input id="v-naam"></div><div class="veld">E-mail<input id="v-mail"></div><span class="knop">Bevestig</span>`,
      `<div class="klaar"><div class="vink">✓</div><h4>Tot dan!</h4><p>U krijgt een bevestiging per mail.</p></div>`],
    extra: `<section style="padding-top:0"><div class="wrap"><div class="galerij"><div>${SVG.hand("#f1e0ff", "#ff5c7a")}</div><div>${SVG.flesjes("#ffe3ef", "#2b1633")}</div><div>${SVG.hand("#ffe9d6", "#b04fd6")}</div><div>${SVG.flesjes("#3b1748", "#fff")}</div><div>${SVG.hand("#e0f7f2", "#2b9c8a")}</div></div></div></section>` },
  aannemer: { naam: "Bouwwerken Rechtlijn", font: "'Segoe UI',system-ui,sans-serif", titel: "'Segoe UI Black','Arial Black',sans-serif", a: "#f08a24", b: "#25313c", tekst: "#1b242c", bg: "#f5f6f7", kop: "rgba(245,246,247,.9)", kaart: "#fff", band: "#25313c",
    held: "linear-gradient(135deg,#25313c,#3b4b59)", heldTekst: "#fff", nav: ["Diensten", "Realisaties", "Werkgebied", "Offerte"], cta: "Vraag een offerte", cta2: "Bekijk realisaties",
    ondertitel: "Renovatie en nieuwbouw", titelTekst: "Degelijk gebouwd, netjes afgewerkt", intro: "Van ruwbouw tot afwerking. Bekijk onze realisaties en vraag vrijblijvend een offerte aan.",
    heldBeeld: SVG.huis("#cfe0ea", "#25313c"), aanbodLabel: "Realisaties", aanbodTitel: "Recente werken", aanbodSub: "Een greep uit ons werk.",
    kaarten: [["Gevelrenovatie", "Nieuwe uitstraling voor een rijwoning", SVG.gevel("#e9e2d8", "#b5653a")], ["Uitbreiding", "Extra leefruimte achteraan", SVG.huis("#e3eef3", "#f08a24")], ["Nieuwbouw", "Van ruwbouw tot sleutel op de deur", SVG.huis("#ecefe2", "#25313c")]],
    troeven: [["Eén aanspreekpunt", "Van de eerste vraag tot de oplevering."], ["Duidelijke offerte", "U weet vooraf waar u aan toe bent."], ["Netjes werken", "Een opgeruimde werf, elke dag."]],
    boekLabel: "Offerte", boekTitel: "Vraag uw offerte", boekSub: "Beschrijf kort uw project.", boekStappen: ["Soort werk", "Uw project", "Verzonden"],
    stappen: [`<h4>1. Wat wilt u laten doen?</h4>${opties([["Renovatie", "Gevel, dak of binnen"], ["Uitbreiding", "Extra ruimte"], ["Nieuwbouw", "Van ruwbouw tot afwerking"]])}`,
      `<h4>2. Uw project</h4><div class="veld">Beschrijving<textarea id="v-project" rows="4"></textarea></div><div class="veld">Gemeente<input id="v-gemeente"></div><span class="knop">Verstuur aanvraag</span>`,
      `<div class="klaar"><div class="vink">✓</div><h4>Aanvraag ontvangen</h4><p>We nemen contact met u op.</p></div>`],
    extra: `<section style="padding-top:0"><div class="wrap"><span class="label">Werkgebied</span><h2 class="kop2">Waar we werken</h2><div class="kaartje"><svg viewBox="0 0 1000 320"><rect width="1000" height="320" fill="#2c3a46"/>${Array.from({ length: 40 }, (_, i) => `<path d="M${(i * 97) % 1000} 0L${(i * 53) % 1000} 320" stroke="#3a4b59" stroke-width="2"/>`).join("")}<circle cx="500" cy="160" r="120" fill="#f08a24" opacity=".25"/><circle cx="500" cy="160" r="70" fill="#f08a24" opacity=".35"/><circle cx="500" cy="160" r="14" fill="#f08a24"/></svg></div></div></section>` },
};

// ---------- extra demosites voor de bibliotheek van 60 dagen ----------
Object.assign(SVG, {
  bord: (a, b) => `<svg viewBox="0 0 400 260"><rect width="400" height="260" fill="${a}"/><circle cx="200" cy="140" r="95" fill="#fff"/><circle cx="200" cy="140" r="70" fill="#f4efe8"/><circle cx="180" cy="125" r="26" fill="${b}"/><circle cx="222" cy="150" r="20" fill="#7cb36a"/><circle cx="195" cy="165" r="14" fill="#f2b84b"/><path d="M70 60v150M60 60v40M80 60v40M330 60c20 30 20 70 0 80v70" stroke="#ddd" stroke-width="8" fill="none" stroke-linecap="round"/></svg>`,
  zorg: (a, b) => `<svg viewBox="0 0 400 260"><rect width="400" height="260" fill="${a}"/><circle cx="300" cy="80" r="60" fill="#fff" opacity=".3"/><rect x="70" y="150" width="260" height="24" rx="12" fill="#fff"/><rect x="90" y="174" width="12" height="60" fill="#fff"/><rect x="298" y="174" width="12" height="60" fill="#fff"/><circle cx="140" cy="100" r="26" fill="${b}"/><rect x="120" y="126" width="40" height="30" rx="14" fill="${b}"/><path d="M250 80h40M270 60v40" stroke="${b}" stroke-width="14" stroke-linecap="round"/></svg>`,
  cijfers: (a, b) => `<svg viewBox="0 0 400 260"><rect width="400" height="260" fill="${a}"/><rect x="60" y="40" width="180" height="190" rx="14" fill="#fff"/>${[0, 1, 2, 3, 4].map((i) => `<rect x="80" y="${70 + i * 30}" width="${140 - (i % 3) * 30}" height="10" rx="5" fill="#d8dde6"/>`).join("")}<g transform="translate(260 60)">${[60, 100, 80, 130].map((h, i) => `<rect x="${i * 28}" y="${150 - h}" width="20" height="${h}" rx="4" fill="${b}" opacity="${0.5 + i * 0.15}"/>`).join("")}</g></svg>`,
  brood: (a, b) => `<svg viewBox="0 0 400 260"><rect width="400" height="260" fill="${a}"/><ellipse cx="160" cy="160" rx="110" ry="60" fill="${b}"/><path d="M100 140l30 30M150 130l30 30M200 135l30 30" stroke="#f7d9a8" stroke-width="10" stroke-linecap="round"/><ellipse cx="300" cy="190" rx="60" ry="34" fill="#c98a4b"/><circle cx="320" cy="90" r="30" fill="#f2c27a"/></svg>`,
});
Object.assign(SITES, {
  restaurant: { naam: "Bistro Vuurlijn", font: "'Segoe UI',system-ui,sans-serif", titel: "Georgia,serif", a: "#c2412d", b: "#2f3a2f", tekst: "#221b17", bg: "#fbf6ef", kop: "rgba(251,246,239,.9)", kaart: "#fff", band: "#2f3a2f",
    held: "linear-gradient(135deg,#2f3a2f,#4a2c22)", heldTekst: "#fff", nav: ["Menu", "Over ons", "Groepen", "Reserveren"], cta: "Reserveer een tafel", cta2: "Bekijk het menu",
    ondertitel: "Bistro met open keuken", titelTekst: "Eerlijk koken, met vuur en seizoen", intro: "Een wisselende kaart met verse producten. Bekijk het menu en reserveer uw tafel online.",
    heldBeeld: SVG.bord("#c2412d", "#2f3a2f"), aanbodLabel: "Op de kaart", aanbodTitel: "Deze week op het menu", aanbodSub: "Een greep uit de kaart.",
    kaarten: [["Voorgerecht", "Seizoensgroenten en kruiden", SVG.bord("#f3e4d3", "#7cb36a")], ["Hoofdgerecht", "Van de grill", SVG.bord("#2f3a2f", "#c2412d")], ["Dessert", "Huisgemaakt", SVG.bord("#f6e7ef", "#c98bff")]],
    troeven: [["Open keuken", "Kijk mee terwijl we koken."], ["Groepen welkom", "Vraag gerust naar de mogelijkheden."], ["Online reserveren", "Kies dag, uur en aantal personen."]],
    boekLabel: "Reserveren", boekTitel: "Reserveer uw tafel", boekSub: "Dag, uur en aantal personen.", boekStappen: ["Aantal personen", "Dag en uur", "Bevestiging"],
    stappen: [`<h4>1. Met hoeveel bent u?</h4>${opties([["2 personen", ""], ["4 personen", ""], ["6 personen", ""]])}`, `<h4>2. Kies dag en uur</h4>${kalender()}${tijden(["18:00", "18:30", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30"], [2, 3])}`,
      `<h4>3. Uw gegevens</h4><div class="veld">Naam<input id="v-naam"></div><div class="veld">E-mail<input id="v-mail"></div><span class="knop">Bevestig reservatie</span>`, `<div class="klaar"><div class="vink">✓</div><h4>Uw tafel is gereserveerd</h4><p>U krijgt een bevestiging per mail.</p></div>`],
    extra: `<section style="padding-top:0"><div class="wrap"><div class="galerij"><div>${SVG.bord("#4a2c22", "#f2b84b")}</div><div>${SVG.bord("#f3e4d3", "#c2412d")}</div><div>${SVG.bord("#e8efe4", "#2f3a2f")}</div><div>${SVG.bord("#2f3a2f", "#f7d9a8")}</div><div>${SVG.bord("#fbe3d9", "#7cb36a")}</div></div></div></section>` },
  praktijk: { naam: "Praktijk Veerkracht", font: "'Segoe UI',system-ui,sans-serif", titel: "'Segoe UI',system-ui,sans-serif", a: "#2a9d8f", b: "#264653", tekst: "#1d2f36", bg: "#f4faf9", kop: "rgba(244,250,249,.9)", kaart: "#fff", band: "#264653",
    held: "linear-gradient(135deg,#e2f4f1,#f4faf9)", heldTekst: "#1d2f36", nav: ["Behandelingen", "Team", "Praktisch", "Afspraak"], cta: "Maak een afspraak", cta2: "Behandelingen",
    ondertitel: "Kinesitherapie", titelTekst: "Weer vlot bewegen, stap voor stap", intro: "Persoonlijke begeleiding na een blessure, operatie of bij rugklachten. Maak online een afspraak.",
    heldBeeld: SVG.zorg("#bfe6df", "#2a9d8f"), aanbodLabel: "Behandelingen", aanbodTitel: "Waarmee kunnen we helpen?", aanbodSub: "Een greep uit de behandelingen.",
    kaarten: [["Sportblessures", "Herstel en preventie", SVG.zorg("#e0f1ee", "#2a9d8f")], ["Rug en nek", "Gericht oefenen", SVG.zorg("#e5ecf3", "#264653")], ["Na een operatie", "Revalidatie op maat", SVG.zorg("#f4ecdf", "#e76f51")]],
    troeven: [["Persoonlijke aanpak", "Een plan dat bij u past."], ["Rustige praktijk", "Tijd voor elke patiënt."], ["Online afspraken", "Kies zelf uw moment."]],
    boekLabel: "Afspraak", boekTitel: "Maak een afspraak", boekSub: "Soort afspraak, dag en uur.", boekStappen: ["Soort afspraak", "Dag en uur", "Bevestiging"],
    stappen: [`<h4>1. Soort afspraak</h4>${opties([["Eerste consultatie", ""], ["Opvolging", ""], ["Sportblessure", ""]])}`, `<h4>2. Kies dag en uur</h4>${kalender()}${tijden(["8:00", "8:30", "9:00", "9:30", "16:00", "16:30", "17:00", "17:30"], [1, 5])}`,
      `<h4>3. Uw gegevens</h4><div class="veld">Naam<input id="v-naam"></div><div class="veld">E-mail<input id="v-mail"></div><span class="knop">Bevestig</span>`, `<div class="klaar"><div class="vink">✓</div><h4>Uw afspraak staat vast</h4><p>U krijgt een bevestiging per mail.</p></div>`],
    extra: "" },
  boekhouder: { naam: "Kantoor Helder Cijfer", font: "'Segoe UI',system-ui,sans-serif", titel: "'Segoe UI',system-ui,sans-serif", a: "#3557d6", b: "#13213f", tekst: "#13213f", bg: "#f5f7fc", kop: "rgba(245,247,252,.9)", kaart: "#fff", band: "#13213f",
    held: "linear-gradient(135deg,#13213f,#2a3f7a)", heldTekst: "#fff", nav: ["Diensten", "Werkwijze", "Starters", "Contact"], cta: "Plan een gesprek", cta2: "Onze diensten",
    ondertitel: "Boekhouding voor zelfstandigen", titelTekst: "Uw cijfers helder, uw hoofd vrij", intro: "Boekhouding, btw en advies voor zelfstandigen en kleine bedrijven. Plan online een kennismaking.",
    heldBeeld: SVG.cijfers("#dfe6fb", "#3557d6"), aanbodLabel: "Diensten", aanbodTitel: "Wat we voor u doen", aanbodSub: "Van starter tot vennootschap.",
    kaarten: [["Boekhouding", "Netjes en op tijd", SVG.cijfers("#e8edfb", "#3557d6")], ["Btw en aangiftes", "Zonder zorgen", SVG.cijfers("#eef3e6", "#3d8b5a")], ["Starters", "Goed beginnen", SVG.cijfers("#fbeee6", "#d9822b")]],
    troeven: [["Vaste contactpersoon", "U weet wie uw dossier volgt."], ["Duidelijke afspraken", "Vooraf weten wat het kost."], ["Online kennismaking", "Plan zelf een moment."]],
    boekLabel: "Kennismaking", boekTitel: "Plan een gesprek", boekSub: "Onderwerp, dag en uur.", boekStappen: ["Onderwerp", "Dag en uur", "Bevestiging"],
    stappen: [`<h4>1. Waarover wilt u praten?</h4>${opties([["Ik start als zelfstandige", ""], ["Boekhouding overdragen", ""], ["Btw en aangiftes", ""]])}`, `<h4>2. Kies dag en uur</h4>${kalender()}${tijden(["9:00", "10:00", "11:00", "13:00", "14:00", "15:00", "16:00", "17:00"], [2, 6])}`,
      `<h4>3. Uw gegevens</h4><div class="veld">Naam<input id="v-naam"></div><div class="veld">E-mail<input id="v-mail"></div><span class="knop">Bevestig</span>`, `<div class="klaar"><div class="vink">✓</div><h4>Tot binnenkort</h4><p>U krijgt een bevestiging per mail.</p></div>`],
    extra: "" },
  bakker: { naam: "Bakkerij Korstwerk", font: "'Segoe UI',system-ui,sans-serif", titel: "Georgia,serif", a: "#b8742a", b: "#3b2414", tekst: "#2a1a0e", bg: "#fdf8f0", kop: "rgba(253,248,240,.9)", kaart: "#fff", band: "#3b2414",
    held: "linear-gradient(135deg,#fbe9cf,#fdf8f0)", heldTekst: "#2a1a0e", nav: ["Brood", "Gebak", "Taarten", "Bestellen"], cta: "Bestel vooraf", cta2: "Ons assortiment",
    ondertitel: "Ambachtelijke bakker", titelTekst: "Elke ochtend vers uit de oven", intro: "Brood, gebak en taarten. Bekijk het assortiment en bestel vooraf, dan ligt het klaar.",
    heldBeeld: SVG.brood("#f7e2c2", "#c98a4b"), aanbodLabel: "Assortiment", aanbodTitel: "Vers gebakken", aanbodSub: "Een greep uit het assortiment.",
    kaarten: [["Brood", "Desem, volkoren en wit", SVG.brood("#f6ead8", "#b8742a")], ["Gebak", "Elke dag iets anders", SVG.brood("#fbe3e3", "#d98a8a")], ["Taarten", "Voor elk feest", SVG.brood("#eef0dd", "#8a9a4b")]],
    troeven: [["Ambachtelijk", "Met tijd en goede bloem."], ["Vooraf bestellen", "Het ligt voor u klaar."], ["Taarten op bestelling", "Vraag gerust wat kan."]],
    boekLabel: "Bestellen", boekTitel: "Bestel vooraf", boekSub: "Kies en haal af.", boekStappen: ["Kies", "Afhaalmoment", "Bevestiging"],
    stappen: [`<h4>1. Wat mag het zijn?</h4>${opties([["Desembrood", "groot"], ["Croissants", "per 6"], ["Fruittaart", "6 personen"]])}`, `<h4>2. Kies uw afhaalmoment</h4>${kalender()}${tijden(["7:00", "8:00", "9:00", "10:00", "11:00", "12:00", "14:00", "16:00"], [0])}`,
      `<h4>3. Uw gegevens</h4><div class="veld">Naam<input id="v-naam"></div><div class="veld">E-mail<input id="v-mail"></div><span class="knop">Bevestig bestelling</span>`, `<div class="klaar"><div class="vink">✓</div><h4>Uw bestelling ligt klaar</h4><p>U krijgt een bevestiging per mail.</p></div>`],
    extra: "" },
});
// De "oude site" voor voor-en-na: bewust gedateerd, verzonnen zaak.
const OUD = `<!doctype html><html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=1280"><title>Oude site (voorbeeld)</title><style>body{margin:0;background:#c0c0c0 repeating-linear-gradient(45deg,#c8c8c8 0 10px,#c0c0c0 10px 20px);font-family:'Times New Roman',serif;color:#000}
.p{width:760px;margin:0 auto;background:#fff;border:3px ridge #888}.t{background:#000080;color:#ff0;text-align:center;font:bold 34px 'Comic Sans MS',cursive;padding:18px}.m{background:#eee;padding:6px;text-align:center;border-bottom:2px solid #888}.m a{color:#00e;text-decoration:underline;margin:0 10px;font-size:15px}
td{vertical-align:top;padding:10px;font-size:15px}.l{width:170px;background:#ffc;border-right:2px dotted #999}.k{color:red;font-weight:bold}marquee{color:#080;font-weight:bold}.b{width:100%;height:170px;background:#888;color:#fff;display:flex;align-items:center;justify-content:center;font:italic 14px Arial}
.s{position:fixed;top:14px;right:-46px;transform:rotate(35deg);background:#111;color:#fff;font:700 13px system-ui;letter-spacing:.12em;padding:9px 60px}</style></head><body><div class="s">VOORBEELD</div><div class="p">
<div class="t">*** Welkom op onze website ***</div><div class="m"><a>Home</a>|<a>Over ons</a>|<a>Diensten</a>|<a>Gastenboek</a>|<a>Links</a>|<a>Contact</a></div>
<marquee>Nieuw: onze site is vernieuwd! Bekijk zeker al onze pagina's!</marquee><table width="100%"><tr><td class="l"><b>Menu</b><br><br><a style="color:#00e">&gt; Diensten</a><br><a style="color:#00e">&gt; Prijzen</a><br><a style="color:#00e">&gt; Foto's</a><br><br><span class="k">UNDER CONSTRUCTION</span><br><br>Bezoekers: 000412</td>
<td><h2 style="color:#800000;font-family:Arial">Onze zaak</h2><p>Wij zijn al vele jaren actief in de regio. Klik op de links aan de linkerkant om meer te weten te komen over onze diensten en prijzen. Deze site werkt best in Internet Explorer op 800x600.</p>
<div class="b">[ foto laadt niet ]</div><p>Voor meer info kunt u ons altijd contacteren via de contactpagina. Tot ziens!</p><p style="text-align:center"><font size="2" color="#666">Laatst bijgewerkt: lang geleden</font></p></td></tr></table></div></body></html>`;
mkdirSync(path.join(MAP, "werk", "demo", "oud"), { recursive: true }); writeFileSync(path.join(MAP, "werk", "demo", "oud", "index.html"), OUD, "utf8");

for (const [id, k] of Object.entries(SITES)) {
  const map = path.join(MAP, "werk", "demo", id); mkdirSync(map, { recursive: true });
  writeFileSync(path.join(map, "index.html"), pagina(k), "utf8");
  console.log(`werk/demo/${id}/index.html`);
}
