// English version of template/offerte.js. Same server contract; server messages are mapped by their code.
(function () {
  var f = document.getElementById("quote");
  if (!f) return;
  var status = document.getElementById("quote-status");
  var button = f.querySelector('button[type="submit"]');
  var label = button.textContent;
  var start = Date.now();
  var busy = false;
  var id = newId();
  var messages = {
    velden: "Please check the highlighted fields.",
    te_snel: "That was very quick. Wait a few seconds and send again.",
    bezig: "Your request is already being sent. Please wait.",
    te_vaak: "Too many requests in a row. Try again in fifteen minutes, or email us.",
    te_groot: "Your message is too long. Please shorten it.",
    niet_ingesteld: "Online sending is not switched on yet.",
    verzenden: "We could not confirm that your request arrived.",
    fotos: "These photos could not be used. Choose up to 3 ordinary photos."
  };

  var query = new URLSearchParams(location.search);
  var service = query.get("dienst"), item = query.get("item");
  if (service && f.elements.dienst.querySelector('option[value="' + CSS.escape(service) + '"]')) f.elements.dienst.value = service;
  if (item && f.elements.vraag) f.elements.vraag.value = "Subject: " + item.slice(0, 120) + "\n";

  function newId() {
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + Math.random().toString(36).slice(2, 8);
  }
  function fields() {
    var v = {};
    new FormData(f).forEach(function (value, name) { if (name !== "referentie_intern") v[name] = String(value); });
    return v;
  }
  // Foto's worden in de browser verkleind tot JPEG van hoogstens 1280 beeldpunten.
  function verklein(file) {
    return createImageBitmap(file).then(function (beeld) {
      var schaal = Math.min(1, 1280 / Math.max(beeld.width, beeld.height));
      var doek = document.createElement("canvas");
      doek.width = Math.round(beeld.width * schaal);
      doek.height = Math.round(beeld.height * schaal);
      var tekenen = doek.getContext("2d");
      tekenen.fillStyle = "#fff";
      tekenen.fillRect(0, 0, doek.width, doek.height);
      tekenen.drawImage(beeld, 0, 0, doek.width, doek.height);
      return doek.toDataURL("image/jpeg", 0.72).split(",")[1];
    });
  }
  function fotos() {
    var kies = f.querySelector("[data-fotos]");
    if (!kies || !kies.files.length) return Promise.resolve(undefined);
    if (kies.files.length > 3) return Promise.reject(new Error("fotos"));
    return Promise.all(Array.prototype.map.call(kies.files, verklein)).catch(function () { throw new Error("fotos"); });
  }
  function mailLink() {
    var v = fields(), choice = f.elements.dienst.options[f.elements.dienst.selectedIndex].text;
    var lines = Object.keys(v).map(function (n) { return n + ": " + (n === "dienst" ? choice : v[n]); });
    return "mailto:" + f.dataset.email + "?subject=" + encodeURIComponent(f.dataset.merk + " request: " + choice) + "&body=" + encodeURIComponent(lines.join("\n"));
  }
  function show(kind, text, fallback) {
    status.className = "quote-status " + kind;
    status.textContent = "";
    var p = document.createElement("p");
    p.textContent = text;
    status.appendChild(p);
    if (fallback) {
      var a = document.createElement("a");
      a.className = "button secondary";
      a.href = mailLink();
      a.textContent = "Send with your email program";
      status.appendChild(a);
    }
    status.focus();
  }
  function reset() {
    busy = false;
    button.disabled = false;
    button.textContent = label;
  }

  f.addEventListener("submit", function (e) {
    e.preventDefault();
    if (busy) return;
    busy = true;
    button.disabled = true;
    button.textContent = "Sending…";
    status.className = "quote-status";
    status.textContent = "";
    f.querySelectorAll("[aria-invalid]").forEach(function (el) { el.removeAttribute("aria-invalid"); });
    var stop = new AbortController();
    var timer = setTimeout(function () { stop.abort(); }, 30000);
    fotos().then(function (beelden) {
      return fetch("/api/aanvraag", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: id, invultijd: Date.now() - start, referentie_intern: f.elements.referentie_intern.value, velden: fields(), fotos: beelden }),
        signal: stop.signal
      });
    }).then(function (r) { return r.json(); }).then(function (r) {
      if (r.ok) {
        f.classList.add("verzonden");
        show("gelukt", "We have your request and will email you. Your reference is " + r.referentie + ".");
        return;
      }
      Object.keys(r.velden || {}).forEach(function (n) { if (f.elements[n]) f.elements[n].setAttribute("aria-invalid", "true"); });
      var selfFix = r.code === "velden" || r.code === "te_snel" || r.code === "bezig";
      show("mislukt", messages[r.code] || "Sending did not work. Please reload the page or contact us.", !selfFix);
      reset();
    }).catch(function (fout) {
      if (fout && fout.message === "fotos") show("mislukt", messages.fotos, false);
      else show("mislukt", "We could not confirm that your request arrived. Check your connection and try again.", true);
      reset();
    }).finally(function () { clearTimeout(timer); });
  });
})();
