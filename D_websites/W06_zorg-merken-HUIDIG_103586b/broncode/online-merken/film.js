// Regisseur van de PunchSite-film: scènes wisselen, typen, voortgang, pauze, groot scherm en confetti.
(function () {
  var film = document.querySelector("[data-film]");
  if (!film) return;
  var doek = film.querySelector(".film-doek"), podium = film.querySelector(".film-podium");
  var scenes = film.querySelectorAll(".scene"), knoppen = film.querySelectorAll("[data-film-ga]");
  var stap = film.querySelector("[data-film-stap]"), uitleg = film.querySelector("[data-film-uitleg]");
  var pauzeKnop = film.querySelector("[data-film-pauze]"), grootKnop = film.querySelector("[data-film-groot]");
  // TEMPO versnelt de bewegingen en het typen; DUUR is de tijd per stap zonder stem.
  var TEMPO = Number(film.dataset.tempo) || 1.35, DUUR = Number(film.dataset.duur) || 4400, rustig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var nu = -1, verstreken = 0, vorige = null, gepauzeerd = rustig, zichtbaar = true, tikkers = [];
  var stem = maakStem(film.querySelector("[data-film-stem]"));

  // Het podium is 1280 x 800; op smalle schermen tonen we het stuk met de actie (x 500 tot 1280).
  function schaal() {
    var w = doek.clientWidth, h = doek.clientHeight, smal = w < 900 || film.classList.contains("demo"), groot = film.classList.contains("groot");
    var vanaf = smal ? 500 : 0, breed = 1280 - vanaf;
    var s = Math.min(w / breed, h / 800);
    if (!smal && !groot) s = Math.min(Math.max(w / 1280, h / 800), h / 760);
    var x = smal || groot ? (w - breed * s) / 2 - vanaf * s : w - 1280 * s;
    podium.style.transform = "translate(" + x + "px," + (h - 800 * s) / 2 + "px) scale(" + s + ")";
  }

  function tik(scene) {
    tikkers.forEach(clearTimeout);
    tikkers = [];
    scene.querySelectorAll("[data-tik]").forEach(function (el) {
      var tekst = el.dataset.tik;
      if (rustig) { el.textContent = tekst; return; }
      el.textContent = "";
      var i = 0;
      tikkers.push(setTimeout(function volgende() {
        el.textContent = tekst.slice(0, ++i);
        if (i < tekst.length) tikkers.push(setTimeout(volgende, 28 / TEMPO));
      }, Number(el.dataset.na || 0) / TEMPO));
    });
  }

  function confetti() {
    var vak = film.querySelector(".f-confetti");
    if (!vak || vak.childElementCount) return;
    var kleuren = ["#ff4f6d", "#ffd66b", "#6a5cff", "#2fb58a", "#ffffff"];
    for (var i = 0; i < 70; i++) {
      var c = document.createElement("i");
      c.style.cssText = "left:" + (480 + Math.random() * 780) + "px;background:" + kleuren[i % 5] + ";--d:" + (0.8 + Math.random() * 1.8).toFixed(2) + "s;--t:" + (2.2 + Math.random() * 2).toFixed(2) + "s;--r:" + Math.round(Math.random() * 900) + "deg";
      vak.appendChild(c);
    }
  }

  function toon(i) {
    nu = (i + scenes.length) % scenes.length;
    verstreken = 0;
    scenes.forEach(function (s, n) {
      s.classList.remove("aan");
      if (n === nu) { void s.offsetWidth; s.classList.add("aan"); }
    });
    if (scenes[nu].getAnimations) scenes[nu].getAnimations({ subtree: true }).forEach(function (a) { a.playbackRate = TEMPO; });
    knoppen.forEach(function (k, n) {
      k.classList.toggle("klaar", n < nu);
      k.classList.toggle("actief", n === nu);
      if (n === nu) k.setAttribute("aria-current", "step"); else k.removeAttribute("aria-current");
      k.querySelector("i").style.transform = "scaleX(" + (n < nu ? 1 : 0) + ")";
    });
    stap.textContent = knoppen[nu].dataset.titel;
    uitleg.textContent = knoppen[nu].dataset.uitleg;
    if (nu === 6) confetti();
    tik(scenes[nu]);
    if (stem) stem.spreek(nu);
    film.dispatchEvent(new CustomEvent("film-stap", { detail: knoppen[nu].querySelector("span").textContent }));
  }

  function lus(t) {
    var loopt = !gepauzeerd && zichtbaar && !document.hidden;
    if (stem) stem.loop(loopt);
    if (vorige !== null && loopt) {
      verstreken += Math.min(t - vorige, 250); // ruim genoeg voor trage toestellen, zonder sprong na een ander tabblad
      var deel = Math.min(verstreken / DUUR, 1);
      knoppen[nu].querySelector("i").style.transform = "scaleX(" + deel + ")";
      // Met geluid wacht de volgende stap tot de zin uitgesproken is (met een grens als de stem hapert).
      if (deel >= 1 && (!stem || !stem.bezig() || verstreken > 15000)) toon(nu + 1);
    }
    vorige = t;
    requestAnimationFrame(lus);
  }

  function pauze(aan) {
    gepauzeerd = aan;
    film.classList.toggle("stil", aan && !rustig);
    pauzeKnop.textContent = aan ? "▶" : "II";
    pauzeKnop.setAttribute("aria-label", aan ? "Film afspelen" : "Film pauzeren");
  }

  // De ingesproken stem: eigen geluidsbestanden als ze er zijn, anders een natuurlijke Nederlandse stem van het toestel.
  // Zonder een van beide blijft de geluidsknop verborgen: liever stil dan een robotstem.
  function maakStem(knop) {
    if (!knop) return null;
    var bestanden = JSON.parse(knop.dataset.bestanden || "[]"), zinnen = JSON.parse(knop.dataset.zinnen || "[]");
    var praat = window.speechSynthesis, gekozen = null, audio = bestanden.length ? new Audio() : null;
    var aan = false, bezig = false, stil = false, beurt = 0;

    function zoekStem() {
      var nl = praat.getVoices().filter(function (v) { return /^nl/i.test(v.lang) && /natural|neural|online|premium|enhanced|google/i.test(v.name); });
      nl.sort(function (a, b) { return punten(b) - punten(a); });
      gekozen = nl[0] || null;
      knop.hidden = !gekozen;
    }
    function punten(v) { return (/natural|neural/i.test(v.name) ? 2 : 0) + (/BE/i.test(v.lang) ? 1 : 0); }
    if (audio) knop.hidden = false;
    else if (praat) { zoekStem(); praat.addEventListener("voiceschanged", zoekStem); }
    else return null;

    function zwijg() { beurt++; bezig = false; if (audio) audio.pause(); else praat.cancel(); }
    function spreek(i) {
      if (!aan) return;
      zwijg();
      var mijn = beurt, klaar = function () { setTimeout(function () { if (mijn === beurt) bezig = false; }, 300); };
      bezig = true;
      if (audio) {
        audio.src = bestanden[i];
        audio.onended = audio.onerror = klaar;
        var p = audio.play();
        if (p) p.catch(klaar);
      } else {
        var zin = new SpeechSynthesisUtterance(zinnen[i]);
        zin.voice = gekozen; zin.lang = gekozen.lang; zin.rate = 1.03;
        zin.onend = zin.onerror = klaar;
        praat.speak(zin);
      }
      stil = false;
    }

    // Browsers staan geluid pas toe na een klik, dus de film begint dan opnieuw bij stap 1.
    knop.addEventListener("click", function () {
      aan = !aan;
      knop.setAttribute("aria-pressed", String(aan));
      knop.textContent = aan ? "Geluid uit" : "Met geluid";
      if (aan) { pauze(false); toon(0); } else zwijg();
    });
    window.addEventListener("pagehide", zwijg);

    return {
      spreek: spreek,
      bezig: function () { return aan && bezig; },
      // Pauze of uit beeld: het geluid stopt mee en gaat verder waar het was.
      loop: function (loopt) {
        if (!aan || !bezig || stil !== loopt) return;
        stil = !loopt;
        if (audio) { if (loopt) audio.play(); else audio.pause(); } else if (loopt) praat.resume(); else praat.pause();
      },
    };
  }

  knoppen.forEach(function (k) { k.addEventListener("click", function () { toon(Number(k.dataset.filmGa)); }); });
  pauzeKnop.addEventListener("click", function () { pauze(!gepauzeerd); });
  if (grootKnop) grootKnop.addEventListener("click", function () {
    var groot = film.classList.toggle("groot");
    grootKnop.setAttribute("aria-pressed", String(groot));
    grootKnop.textContent = groot ? "Tekst tonen" : "Film groot";
    schaal();
    if (groot) toon(0);
  });
  window.addEventListener("resize", schaal);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (e) { zichtbaar = e[0].isIntersecting; }, { threshold: 0.15 }).observe(film);
    var kijker = new IntersectionObserver(function (lijst) {
      lijst.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("zichtbaar"); kijker.unobserve(e.target); } });
    }, { threshold: 0.2 });
    document.querySelectorAll(".rol > li").forEach(function (li) { kijker.observe(li); });
    document.documentElement.classList.add("rolt");
  }
  film.classList.add("speelt");
  schaal();
  toon(rustig ? 6 : 0);
  pauze(rustig);
  requestAnimationFrame(lus);
})();
