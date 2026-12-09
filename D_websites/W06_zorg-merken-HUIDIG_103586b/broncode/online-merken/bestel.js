// Bestelpagina: overzicht met btw, en na "Betaal en bestel" door naar de betaalpagina van Mollie.
// Op /bedankt: vraagt aan de server (die het bij Mollie navraagt) hoe de betaling afliep.
var BEWAAR = "punchsite-betaling";
// Wat de klant op /bestellen invult, blijft staan bij terug of herladen (alleen in dit tabblad).
var BESTELLING = "punchsite-bestelling";
// Wat de klant vóór het betalen al invulde, komt op /bedankt terug. Alleen op zijn eigen toestel, nooit naar elders.
var NA_VELDEN = ["zaak_omschrijving", "zaak_klanten", "zaak_doel", "zaak_paginas", "zaak_stijl", "website", "zaak_domein", "zaak_uren", "zaak_moet", "zaak_datum", "btwnummer", "straat", "postcode", "gemeente", "opmerking"];
function bewaar(waarde) { try { localStorage.setItem(BEWAAR, JSON.stringify(waarde)); } catch (e) { /* de referentie staat ook in de link */ } }
function alInGevuld(velden) { var uit = {}; NA_VELDEN.forEach(function (n) { if (velden[n]) uit[n] = velden[n]; }); return uit; }
(function () {
  var vak = document.getElementById("betaalstatus");
  if (!vak) return;
  var vraag = new URLSearchParams(location.search), ref = vraag.get("ref"), bewaard = null;
  try { bewaard = JSON.parse(localStorage.getItem(BEWAAR) || "null"); } catch (e) { /* geen opslag: de link volstaat */ }
  if (!ref && bewaard) ref = bewaard.ref;
  if (!/^PS[0-9A-F]{8}$/.test(ref || "")) return; // zonder referentie blijft de algemene tekst staan
  function wisBestelling() { try { sessionStorage.removeItem(BESTELLING); } catch (e) { /* niets */ } }

  // Gegevens voor de factuur en de website: na de bestelling, nooit als drempel ervoor.
  var na = document.getElementById("nagegevens"), start = Date.now();
  if (na) {
    na.hidden = false;
    var nastatus = na.querySelector("[data-nastatus]");
    var eerder = (bewaard && bewaard.ref === ref && bewaard.velden) || {};
    Object.keys(eerder).forEach(function (n) { if (na.elements[n] && typeof eerder[n] === "string") na.elements[n].value = eerder[n]; });
    na.addEventListener("submit", function (e) {
      e.preventDefault();
      var velden = {}, knop = na.querySelector("button");
      new FormData(na).forEach(function (v, n) { if (n !== "referentie_intern") velden[n] = v; });
      na.querySelectorAll("[aria-invalid]").forEach(function (el) { el.removeAttribute("aria-invalid"); });
      knop.disabled = true;
      fetch("/api/bestel", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ soort: "gegevens", referentie: ref, invultijd: Date.now() - start, referentie_intern: na.elements.referentie_intern.value, velden: velden }) })
        .then(function (r) { return r.json(); })
        .then(function (r) {
          if (r.ok) {
            if (bewaard && bewaard.velden) { delete bewaard.velden; bewaar(bewaard); }
            na.querySelectorAll("label,p.note,button").forEach(function (el) { el.hidden = true; });
            nastatus.className = "quote-status gelukt";
            nastatus.textContent = "Ontvangen, we starten met uw website. Logo en foto's mag u als antwoord op onze mail sturen.";
            nastatus.focus();
            return;
          }
          knop.disabled = false;
          Object.keys(r.velden || {}).forEach(function (n) { if (na.elements[n]) na.elements[n].setAttribute("aria-invalid", "true"); });
          nastatus.className = "quote-status mislukt";
          nastatus.textContent = r.velden ? Object.keys(r.velden).map(function (n) { return r.velden[n]; }).join(" ") : r.melding;
          nastatus.focus();
        })
        .catch(function () { knop.disabled = false; nastatus.className = "quote-status mislukt"; nastatus.textContent = "Versturen lukte niet. Antwoord gewoon op onze mail."; });
    });
  }

  // Besteld zonder online betalen: de bestelling is binnen, het betaalverzoek volgt.
  if (vraag.get("besteld") || (bewaard && bewaard.ref === ref && !bewaard.id)) {
    vak.hidden = false;
    vak.textContent = "Uw bestelling " + ref + " is ontvangen. U krijgt een betaalverzoek per mail; we starten zodra u betaald hebt.";
    wisBestelling();
    return;
  }
  if (!bewaard || !/^tr_\w+$/.test(bewaard.id || "") || bewaard.ref !== ref) return;
  var opnieuw = '<a href="/bestellen">Opnieuw bestellen</a>';
  var teksten = {
    betaald: "Betaling ontvangen, bestelnummer " + ref + ". U krijgt een bevestiging per e-mail. Vul hieronder nog aan wat we nodig hebben voor uw website.",
    geannuleerd: "U hebt de betaling afgebroken. Er is niets betaald.",
    mislukt: "De betaling is niet gelukt. Er is niets betaald. Probeer opnieuw, eventueel met een andere betaalmethode.",
    verlopen: "De betaling is verlopen omdat ze niet op tijd werd afgerond. Er is niets betaald.",
    open: "Uw betaling wordt nog verwerkt. Zodra uw bank ze bevestigt, krijgt u een e-mail. Betaal niet opnieuw.",
  };
  function toon(r) {
    vak.hidden = false;
    vak.textContent = (r.test ? "TEST: " : "") + teksten[r.status];
    var mislukt = r.status === "geannuleerd" || r.status === "mislukt" || r.status === "verlopen";
    if (mislukt) {
      vak.insertAdjacentHTML("beforeend", " " + opnieuw);
      if (na) na.hidden = true; // niets aanvullen voor een bestelling die niet betaald is
    }
    if (mislukt || r.status === "betaald") try { localStorage.removeItem(BEWAAR); } catch (e) { /* niets */ }
    if (r.status === "betaald") wisBestelling();
    if (r.status === "betaald" && !r.test && window.va) window.va("event", { name: "betaald", waarde: typeof r.waarde === "number" ? r.waarde : 0 });
    // Meta: alleen een echte, door Mollie bevestigde betaling; één keer per bestelling (eventID = bestelnummer).
    if (r.status === "betaald" && !r.test && typeof r.waarde === "number" && window.psMeting) {
      var gemeten = false; try { gemeten = localStorage.getItem("punchsite-gemeten-" + ref) === "1"; localStorage.setItem("punchsite-gemeten-" + ref, "1"); } catch (e) { /* geen opslag */ }
      if (!gemeten) window.psMeting("Purchase", { value: r.waarde, currency: "EUR" }, ref);
    }
    vak.focus();
  }
  // Mollie meldt de afloop soms een paar seconden later: even opnieuw vragen zolang ze open staat.
  var pogingen = 0;
  (function vraagStatus() {
    fetch("/api/betaling?id=" + encodeURIComponent(bewaard.id), { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (r) {
      if (!r.ok || !teksten[r.status]) return;
      if (r.status === "open" && ++pogingen < 6) { setTimeout(vraagStatus, 2500); if (pogingen > 1) return; }
      toon(r);
    }).catch(function () { /* de algemene tekst op de pagina blijft staan */ });
  })();
})();
(function () {
  var form = document.getElementById("bestel");
  if (!form) return;
  var prijzen = JSON.parse(form.dataset.prijzen), start = Date.now();
  var id = (window.crypto && crypto.randomUUID) ? crypto.randomUUID() : "b-" + start + "-" + Math.random().toString(36).slice(2, 12);
  var knop = form.querySelector("[data-betaal]"), status = document.getElementById("bestel-status");
  var overzicht = document.querySelector("[data-overzicht]");
  var geld = function (cent) { return "€" + (cent / 100).toFixed(2).replace(".", ","); };

  var adsBlok = form.querySelector(".ads-vragen"), betalen = false;

  // Aangevinkte extra's: die van het gekozen pakket en die bij elk pakket kunnen.
  function keuze() {
    var pakket = form.elements.pakket.value;
    var extras = [].slice.call(form.querySelectorAll('input[name="extra"]:checked')).filter(function (el) {
      var van = el.closest("[data-extra-van]");
      return !van || van.dataset.extraVan === pakket;
    }).map(function (el) { return el.value; });
    var regios = {};
    form.elements.regios.value.split(/[,;\n]/).forEach(function (r) { if (r.trim()) regios[r.trim().toLowerCase()] = true; });
    var paginas = Math.max(0, Math.min(20, parseInt(form.elements.extra_paginas.value, 10) || 0));
    return { pakket: pakket, extras: extras, regios: Object.keys(regios).length, paginas: paginas };
  }

  // Totaal excl. btw voor de meting, met dezelfde prijslijst als het overzicht.
  function keuzeExcl() {
    var k = keuze(), p = prijzen.pakketten[k.pakket], som = p.prijs;
    k.extras.forEach(function (e) { var x = p.extras[e] || prijzen.diensten[e]; if (x) som += x.prijs; });
    return som + k.regios * prijzen.diensten.regio.prijs + k.paginas * prijzen.diensten.pagina.prijs;
  }
  function teken() {
    var k = keuze(), p = prijzen.pakketten[k.pakket];
    form.querySelectorAll("[data-extra-van]").forEach(function (el) { el.hidden = el.dataset.extraVan !== k.pakket; });
    var ads = k.extras.indexOf("ads") >= 0;
    adsBlok.hidden = !ads;
    var regels = [["Website " + p.naam, p.prijs * 100]].concat(k.extras.map(function (e) { var x = p.extras[e] || prijzen.diensten[e]; return [x.naam, x.prijs * 100]; }));
    if (k.regios) regels.push(["SEO regiopagina's: " + k.regios, k.regios * prijzen.diensten.regio.prijs * 100]);
    if (k.paginas) regels.push(["Extra pagina's: " + k.paginas, k.paginas * prijzen.diensten.pagina.prijs * 100]);
    if (k.pakket === "ultra") regels.push(["3D animatie", 0]);
    var excl = regels.reduce(function (s, r) { return s + r[1]; }, 0), btw = Math.round(excl * 21 / 100);
    regels.push(["Totaal excl. btw", excl, "som"], ["Btw 21%", btw], ["Te betalen", excl + btw, "totaal"]);
    overzicht.textContent = "";
    regels.forEach(function (r) {
      var rij = document.createElement("div"), naam = document.createElement("dt"), prijs = document.createElement("dd");
      if (r[2]) rij.className = r[2];
      naam.textContent = r[0];
      prijs.textContent = r[1] ? geld(r[1]) : "gratis";
      rij.append(naam, prijs);
      overzicht.append(rij);
    });
    knop.textContent = betalen ? "Betaal " + geld(excl + btw) + " en bestel" : "Bestel nu (" + geld(excl + btw) + ")";
    var kort = form.querySelector("[data-overzicht-kort]");
    if (kort) { kort.textContent = ""; [].slice.call(overzicht.children).forEach(function (rij) { kort.append(rij.cloneNode(true)); }); }
  }

  // Als online verzenden niet lukt, maakt het mailprogramma van de klant de bestelling klaar.
  function viaMail(velden) {
    var regels = [].slice.call(overzicht.children).map(function (rij) { return rij.firstChild.textContent + ": " + rij.lastChild.textContent; });
    Object.keys(velden).forEach(function (n) { if (velden[n] && n !== "zakelijk" && n !== "voorwaarden") regels.push(n.replace(/_/g, " ") + ": " + velden[n]); });
    var link = document.createElement("a");
    link.className = "button";
    link.href = "mailto:" + form.dataset.email + "?subject=" + encodeURIComponent("Bestelling " + velden.onderneming) + "&body=" + encodeURIComponent(regels.join("\n"));
    link.textContent = "Verstuur uw bestelling per mail";
    var uitleg = document.createElement("p");
    uitleg.textContent = "Uw bestelling is nog niet verzonden. Klik hieronder: uw mailprogramma opent met alles ingevuld. Druk daar op verzenden" + (form.dataset.telefoon ? ", of bel " + form.dataset.telefoon : "") + ".";
    status.className = "quote-status";
    status.textContent = "";
    status.append(uitleg, link);
    status.focus();
  }

  function meld(tekst) {
    status.className = "quote-status mislukt";
    status.textContent = tekst;
    status.focus();
  }

  // Twee schermen: 1 Over u, 2 Pakket en betalen. De browser kijkt niet zelf na (verborgen velden); dat doen we per stap.
  form.noValidate = true;
  var stappen = form.querySelectorAll("[data-stap]");
  function stap1Goed() {
    var velden = [].slice.call(form.querySelectorAll('[data-stap="1"] [required]'));
    for (var i = 0; i < velden.length; i++) if (!velden[i].checkValidity()) { toonStap(1, true); velden[i].reportValidity(); velden[i].focus(); return false; }
    return true;
  }
  function toonStap(n, stil) {
    if (window.va && !toonStap["va" + n]) { toonStap["va" + n] = true; window.va("event", { name: "bestellen_stap_" + n }); }
    if (n === 2 && window.psMeting && !toonStap.gemeten) { toonStap.gemeten = true; var excl = keuzeExcl(); window.psMeting("InitiateCheckout", { value: excl, currency: "EUR" }); }
    stappen.forEach(function (el) { el.hidden = el.dataset.stap !== String(n); });
    document.querySelectorAll("[data-voortgang]").forEach(function (li) { if (li.dataset.voortgang === String(n)) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current"); });
    var hash = n === 2 ? "#stap2" : "";
    if (location.hash !== hash) history.replaceState(null, "", location.pathname + location.search + hash);
    if (!stil) { var kop = form.querySelector('[data-stap="' + n + '"] h2'); kop.scrollIntoView({ block: "start" }); kop.focus({ preventScroll: true }); }
  }
  form.querySelector("[data-verder]").addEventListener("click", function () {
    if (!stap1Goed()) return;
    history.pushState(null, "", location.pathname + location.search + "#stap2");
    toonStap(2);
  });
  form.querySelector("[data-terug]").addEventListener("click", function () { toonStap(1); });
  window.addEventListener("popstate", function () { toonStap(location.hash === "#stap2" && stap1Goed() ? 2 : 1); });

  // Bewaren en terugzetten, zonder het vangveld.
  function bewaarInvoer() {
    var d = {};
    [].slice.call(form.elements).forEach(function (el) {
      if (!el.name || el.name === "referentie_intern") return;
      if (el.type === "checkbox") { if (el.checked) (d[el.name] = d[el.name] || []).push(el.value); }
      else if (el.type === "radio") { if (el.checked) d[el.name] = el.value; }
      else if (el.value) d[el.name] = el.value;
    });
    d._knop = new URLSearchParams(location.search).get("pakket") || "";
    try { sessionStorage.setItem(BESTELLING, JSON.stringify(d)); } catch (e) { /* geen opslag: dan alleen niet bewaard */ }
  }
  var eerder = null;
  try { eerder = JSON.parse(sessionStorage.getItem(BESTELLING) || "null"); } catch (e) { /* niets bewaard */ }
  if (eerder) [].slice.call(form.elements).forEach(function (el) {
    if (!el.name || el.name === "referentie_intern" || !Object.prototype.hasOwnProperty.call(eerder, el.name)) return;
    var w = eerder[el.name];
    if (el.type === "checkbox") el.checked = Array.isArray(w) && w.indexOf(el.value) >= 0;
    else if (el.type === "radio") el.checked = el.value === w;
    else if (typeof w === "string") el.value = w;
  });
  form.addEventListener("input", bewaarInvoer);
  form.addEventListener("change", bewaarInvoer);

  var vraag = new URLSearchParams(location.search);
  if (Object.prototype.hasOwnProperty.call(prijzen.pakketten, vraag.get("pakket")) && !(eerder && eerder.pakket && eerder._knop === vraag.get("pakket"))) form.elements.pakket.value = vraag.get("pakket");
  form.querySelectorAll('input[name="extra"]').forEach(function (el) {
    var van = el.closest("[data-extra-van]");
    if (el.value === vraag.get("extra") && (!van || van.dataset.extraVan === form.elements.pakket.value)) el.checked = true;
  });
  // Komt de klant van een voorbeeldsite, dan noteren we welke stijl hij koos (alleen als de opmerking nog leeg is).
  var voorbeeld = (vraag.get("voorbeeld") || "").slice(0, 60);
  if (voorbeeld && form.elements.opmerking && !form.elements.opmerking.value) form.elements.opmerking.value = "Stijl zoals voorbeeld: " + voorbeeld;
  if (vraag.get("geannuleerd")) document.querySelector("[data-geannuleerd]").hidden = false;
  form.addEventListener("change", teken);
  form.elements.regios.addEventListener("input", teken);
  form.elements.extra_paginas.addEventListener("input", teken);
  teken();
  // Bij herladen op stap 2 (of terug van Mollie) blijft de klant waar hij was, als stap 1 in orde is.
  var stap1Ingevuld = [].slice.call(form.querySelectorAll('[data-stap="1"] [required]')).every(function (el) { return el.checkValidity(); });
  toonStap(location.hash === "#stap2" && stap1Ingevuld ? 2 : 1, true);

  // Staat online betalen aan, dan betaalt de klant meteen via Mollie. Anders krijgt hij na de bestelling een betaalverzoek; we starten pas na betaling.
  fetch("/api/bestel").then(function (r) { return r.json(); }).then(function (r) {
    if (!r.actief) return;
    betalen = true;
    form.querySelector("[data-betaaluitleg]").textContent = r.test
      ? "TESTMODUS: online betalen wordt nu getest en er wordt niets echt betaald."
      : "U betaalt bij het bestellen, veilig via Mollie. Wij zien uw bank- of kaartgegevens niet. Daarna krijgt u een voorbeeld van uw website en twee correctierondes.";
    teken();
  }).catch(function () { /* de bestelknop blijft werken */ });

  // Herkomst voor de advertentiemeting: alleen uit de link of de vorige site, geen cookie (eigenaar 30 nov).
  function herkomst() {
    var q = new URLSearchParams(location.search), s = q.get("utm_source"), c = q.get("utm_campaign");
    if (q.get("gclid")) return "google-ads" + (c ? "." + c : "");
    if (s) return s + (c ? "." + c : "");
    if (q.get("fbclid")) return "facebook";
    try { var h = document.referrer ? new URL(document.referrer).hostname.replace(/^www\./, "") : ""; if (h && h !== location.hostname) return h; } catch (e) { /* geen bruikbare vorige site */ }
    return "direct";
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!stap1Goed()) return;
    var velden = {}, k = keuze(), ads = k.extras.indexOf("ads") >= 0;
    new FormData(form).forEach(function (v, n) { if (n !== "pakket" && n !== "extra" && n !== "extra_paginas" && n !== "referentie_intern" && (ads || n.indexOf("ads_") !== 0)) velden[n] = v; });
    form.querySelectorAll("[aria-invalid]").forEach(function (el) { el.removeAttribute("aria-invalid"); });
    status.textContent = "";
    knop.disabled = true;
    fetch("/api/bestel", { method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: id, invultijd: Date.now() - start, referentie_intern: form.elements.referentie_intern.value, pakket: k.pakket, extras: k.extras, paginas: k.paginas, bron: herkomst(), velden: velden }) })
      .then(function (r) { return r.json(); })
      .then(function (r) {
        if (r.ok && /^https:\/\//.test(r.url)) {
          bewaar({ id: r.betaling, ref: r.referentie, velden: alInGevuld(velden) });
          location.href = r.url;
          return;
        }
        if (r.ok && r.besteld) {
          // Zonder online betalen: naar /bedankt, waar de klant ook de gegevens voor de factuur kan aanvullen.
          bewaar({ ref: r.referentie, velden: alInGevuld(velden) });
          location.href = "/bedankt?ref=" + encodeURIComponent(r.referentie) + "&besteld=1";
          return;
        }
        knop.disabled = false;
        if (r.code === "niet_ingesteld") return viaMail(velden);
        var fouten = Object.keys(r.velden || {});
        fouten.forEach(function (n) {
          var el = form.elements[n];
          if (!el || !el.setAttribute) return;
          el.setAttribute("aria-invalid", "true");
          if (el.closest("details")) el.closest("details").open = true; // een fout in het dichtgeklapte deel moet zichtbaar zijn
        });
        var eerste = fouten.map(function (n) { return form.elements[n]; }).filter(function (el) { return el && el.closest; })[0];
        if (eerste && eerste.closest("[data-stap]")) toonStap(Number(eerste.closest("[data-stap]").dataset.stap), true);
        meld(fouten.length ? fouten.map(function (n) { return r.velden[n]; }).join(" ") : r.melding);
      })
      .catch(function () { knop.disabled = false; viaMail(velden); });
  });
})();
