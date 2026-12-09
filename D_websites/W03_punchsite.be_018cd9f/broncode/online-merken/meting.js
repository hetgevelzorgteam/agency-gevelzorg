// Meting met toestemming (eigenaar 30 nov 2026: Meta-test). Zonder keuze of bij "Alleen noodzakelijk" laadt er niets van Meta.
// Pas na "Meting toestaan" komt de Meta-pixel. Andere scripts melden gebeurtenissen via window.psMeting(naam, gegevens, id).
(function () {
  var SLEUTEL = "punchsite-meting", script = document.currentScript, pixel = script && script.dataset.pixel;
  if (!pixel || !/^\d{6,20}$/.test(pixel)) return;
  var keuze = null, geladen = false, wachtrij = [];
  try { keuze = localStorage.getItem(SLEUTEL); } catch (e) { /* geen opslag: dan vragen we telkens opnieuw */ }

  function laadPixel() {
    if (geladen) return;
    geladen = true;
    // Standaardcode van Meta, zonder het noscript-beeld (dat zou zonder toestemming meten).
    !function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); }; if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = "2.0"; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v; s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); }(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    window.fbq("init", pixel);
    window.fbq("track", "PageView");
    wachtrij.splice(0).forEach(function (g) { stuur(g[0], g[1], g[2]); });
  }
  function stuur(naam, gegevens, id) { window.fbq("track", naam, gegevens || {}, id ? { eventID: id } : undefined); }

  // Voor bestel.js: gebeurtenissen gaan alleen weg na toestemming; vóór de keuze wachten ze.
  window.psMeting = function (naam, gegevens, id) {
    if (keuze === "ja") { if (geladen) stuur(naam, gegevens, id); else wachtrij.push([naam, gegevens, id]); }
    else if (keuze === null) wachtrij.push([naam, gegevens, id]);
  };

  function kies(waarde) {
    keuze = waarde;
    try { localStorage.setItem(SLEUTEL, waarde); } catch (e) { /* alleen voor dit bezoek */ }
    balk.hidden = true;
    if (waarde === "ja") laadPixel();
    else { wachtrij.length = 0; if (geladen) location.reload(); } // intrekken: de pagina opnieuw laden zonder pixel
  }

  var balk = document.createElement("div");
  balk.className = "toestemming";
  balk.setAttribute("role", "dialog");
  balk.setAttribute("aria-label", "Meting op deze website");
  balk.innerHTML = '<p>Mogen we meten hoe u op onze site komt? Met uw toestemming gebruiken we de Meta-pixel om onze advertenties te verbeteren. Zonder toestemming meten we niets. <a href="/privacy#meting">Meer uitleg</a></p>'
    + '<div class="toestemming-knoppen"><button type="button" class="button tweede" data-keuze="nee">Alleen noodzakelijk</button><button type="button" class="button" data-keuze="ja">Meting toestaan</button></div>';
  balk.hidden = keuze !== null;
  balk.addEventListener("click", function (e) { var k = e.target.closest("[data-keuze]"); if (k) kies(k.dataset.keuze); });
  function plaats() { document.body.appendChild(balk); }
  if (document.body) plaats(); else document.addEventListener("DOMContentLoaded", plaats);
  // "Cookievoorkeuren" in de voettekst opent de keuze opnieuw.
  document.addEventListener("click", function (e) { if (e.target.closest("[data-cookievoorkeuren]")) { balk.hidden = false; balk.querySelector("button").focus(); } });

  if (keuze === "ja") laadPixel();
})();
