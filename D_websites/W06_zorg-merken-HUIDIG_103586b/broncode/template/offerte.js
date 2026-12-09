// Offerteformulier: één verzending tegelijk, duidelijke melding, en e-mail als uitweg.
(function () {
  var f = document.getElementById("quote");
  if (!f) return;
  var status = document.getElementById("quote-status");
  var knop = f.querySelector('button[type="submit"]');
  var knopTekst = knop.textContent;
  var start = Date.now();
  var bezig = false;
  var id = nieuwId();

  var q = new URLSearchParams(location.search);
  var pakket = q.get("pakket"), dienst = q.get("dienst");
  if (pakket && f.elements.vraag) f.elements.vraag.value = "Interesse in: " + pakket;
  if (dienst && f.elements.dienst.querySelector('option[value="' + CSS.escape(dienst) + '"]')) f.elements.dienst.value = dienst;

  function nieuwId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2, 8);
  }
  function velden() {
    var v = {};
    new FormData(f).forEach(function (waarde, naam) { if (naam !== "referentie_intern") v[naam] = String(waarde); });
    return v;
  }
  function mailLink() {
    var v = velden(), keuze = f.elements.dienst.options[f.elements.dienst.selectedIndex].text;
    var regels = Object.keys(v).map(function (n) { return n + ": " + (n === "dienst" ? keuze : v[n]); });
    return "mailto:" + f.dataset.email + "?subject=" + encodeURIComponent("Offerteaanvraag " + f.dataset.merk + ": " + keuze) + "&body=" + encodeURIComponent(regels.join("\n"));
  }
  function meld(soort, tekst, uitweg) {
    status.className = "quote-status " + soort;
    status.textContent = "";
    var p = document.createElement("p");
    p.textContent = tekst;
    status.appendChild(p);
    if (uitweg) {
      var a = document.createElement("a");
      a.className = "button secondary";
      a.href = mailLink();
      a.textContent = "Verstuur via uw e-mailprogramma";
      status.appendChild(a);
      var b = document.createElement("p");
      b.textContent = "Of bel " + f.dataset.telefoon + ".";
      status.appendChild(b);
    }
    status.focus();
  }

  f.addEventListener("submit", function (e) {
    e.preventDefault();
    if (bezig) return;
    bezig = true;
    knop.disabled = true;
    knop.textContent = "Bezig met verzenden…";
    status.className = "quote-status";
    status.textContent = "";
    f.querySelectorAll("[aria-invalid]").forEach(function (el) { el.removeAttribute("aria-invalid"); });
    var stop = new AbortController();
    var klok = setTimeout(function () { stop.abort(); }, 30000);
    fetch("/api/aanvraag", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: id, invultijd: Date.now() - start, referentie_intern: f.elements.referentie_intern.value, velden: velden() }),
      signal: stop.signal
    }).then(function (r) { return r.json(); }).then(function (r) {
      if (r.ok) {
        f.classList.add("verzonden");
        meld("gelukt", "Bedankt, uw aanvraag is verzonden. Uw referentie is " + r.referentie + ". We nemen snel contact met u op.");
        window.dispatchEvent(new CustomEvent("aanvraag:verzonden", { detail: { id: id } }));
        return;
      }
      Object.keys(r.velden || {}).forEach(function (n) { if (f.elements[n]) f.elements[n].setAttribute("aria-invalid", "true"); });
      var zelfHerstelbaar = r.code === "velden" || r.code === "te_snel" || r.code === "bezig";
      meld("mislukt", r.melding || "Verzenden is niet gelukt.", !zelfHerstelbaar);
      herstel();
    }).catch(function () {
      meld("mislukt", "We konden niet bevestigen dat uw aanvraag is aangekomen. Controleer uw verbinding en probeer opnieuw.", true);
      herstel();
    }).finally(function () { clearTimeout(klok); });
  });

  // Het id blijft hetzelfde, zodat opnieuw proberen geen tweede bericht oplevert.
  function herstel() {
    bezig = false;
    knop.disabled = false;
    knop.textContent = knopTekst;
  }
})();
