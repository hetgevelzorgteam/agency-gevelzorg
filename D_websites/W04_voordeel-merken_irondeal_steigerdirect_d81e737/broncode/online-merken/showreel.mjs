// Bewegende voorbeeldfragmenten van websites per sector, als achtergrond (eigenaar 29 nov 2026: "knal op de achtergrond previews").
// Alleen HTML en CSS: geen foto's, geen video, geen logo's van anderen. Puur decoratief (aria-hidden), leesbaarheid via dimmen in showreel.css.
const SECTOREN = [
  // [naam, kop, kleur 1 (balk), kleur 2 (accent), achtergrond, toestel]
  ["Voorbeeld Dakwerken", "Uw dak in goede handen", "#1d3557", "#f4a261", "#f1f5f9", "laptop"],
  ["Restaurant Voorbeeld", "Vanavond aan tafel?", "#6d1a36", "#f2c14e", "#fff8ef", "gsm"],
  ["Kapsalon Voorbeeld", "Maak online een afspraak", "#16161d", "#ff6fa8", "#fdf1f6", "laptop"],
  ["Bouwbedrijf Voorbeeld", "Van plan tot sleutel", "#3a3a3a", "#ffc93c", "#f7f7f2", "gsm"],
  ["Huisartsen Voorbeeld", "Consultatie op afspraak", "#0f766e", "#7dd3c0", "#f0fbf9", "laptop"],
  ["Winkel Voorbeeld", "Nieuw in de winkel", "#2f5d3a", "#e76f51", "#f6faf3", "gsm"],
];

const venster = ([naam, kop, balk, accent, grond, toestel], i) => `<div class="sr-venster sr-${toestel}" style="--balk:${balk};--accent:${accent};--grond:${grond};--i:${i}">
<div class="sr-rand"><i></i><i></i><i></i></div><div class="sr-scherm"><div class="sr-pagina">
<div class="sr-nav"><b>${naam}</b><span></span><span></span><span></span></div>
<div class="sr-hero"><b>${kop}</b><span class="sr-knop"></span></div>
<div class="sr-rij"><span></span><span></span><span></span></div>
<div class="sr-tekst"><span></span><span></span><span></span></div>
<div class="sr-rij"><span></span><span></span><span></span></div>
<div class="sr-tekst"><span></span><span></span></div>
<div class="sr-voet"></div></div></div></div>`;

// Twee keer dezelfde reeks na elkaar, zodat de band naadloos rondloopt.
// Met namen: alleen die sectoren, aangevuld tot zes vensters (afwisselend laptop en gsm).
export const showreel = (klasse = "", namen = null) => {
  const keuze = namen ? SECTOREN.filter((s) => namen.includes(s[0])) : SECTOREN;
  const zes = Array.from({ length: 6 }, (_, i) => { const s = keuze[i % keuze.length]; return [...s.slice(0, 5), i % 2 ? "gsm" : "laptop"]; });
  return `<div class="showreel${klasse ? " " + klasse : ""}" aria-hidden="true"><div class="sr-band">${[...zes, ...zes].map(venster).join("")}</div></div>`;
};
