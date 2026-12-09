// De "knal"-laag bovenop de film: vonken, flitsende overgangen, grote woorden, diepte bij muisbeweging,
// kantelende pakketkaarten, optellende prijzen en blokken die binnenspringen. Wie minder beweging vraagt, krijgt niets hiervan.
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var muis = window.matchMedia("(pointer: fine)").matches;
  var maak = function (soort, klasse) { var el = document.createElement(soort); el.className = klasse; el.setAttribute("aria-hidden", "true"); return el; };
  var opnieuw = function (el, klasse) { el.classList.remove(klasse); void el.offsetWidth; el.classList.add(klasse); };
  var kan = "IntersectionObserver" in window;
  document.documentElement.classList.add("knalt");

  var film = document.querySelector(".film.knal");
  if (film) {
    var doek = film.querySelector(".film-doek"), podium = film.querySelector(".film-podium");
    var woord = maak("div", "k-woord"), doekje = maak("canvas", "k-vonken"), veeg = maak("div", "k-veeg");
    doek.prepend(doekje, woord);
    doek.append(veeg);

    var pen = doekje.getContext("2d"), vonken = [], b = 0, h = 0, zichtbaar = true;
    var kleuren = ["#ff4f6d", "#ffd66b", "#6a5cff", "#2fb58a", "#ffffff"];
    function maat() {
      var s = Math.min(window.devicePixelRatio || 1, 1.5);
      b = doek.clientWidth; h = doek.clientHeight;
      doekje.width = b * s; doekje.height = h * s;
      pen.setTransform(s, 0, 0, s, 0, 0);
    }
    function vonk(x, y, vx, vy, leven) { vonken.push({ x: x, y: y, vx: vx, vy: vy, leven: leven, dik: 1 + Math.random() * 2.5, kleur: kleuren[Math.floor(Math.random() * kleuren.length)] }); }
    function knal() {
      var x = b * (b < 900 ? 0.5 : 0.7), y = h * 0.45;
      for (var i = 0; i < (b < 900 ? 28 : 60); i++) {
        var hoek = Math.random() * Math.PI * 2, kracht = 4 + Math.random() * 11;
        vonk(x, y, Math.cos(hoek) * kracht, Math.sin(hoek) * kracht, 38 + Math.random() * 30);
      }
    }
    var vorige = 0;
    function teken(t) {
      requestAnimationFrame(teken);
      if (!zichtbaar || document.hidden || film.classList.contains("stil")) { vorige = t; return; }
      var f = Math.min((t - vorige) / 16.7, 3) || 1; // gelijk tempo op trage en snelle schermen
      vorige = t;
      pen.clearRect(0, 0, b, h);
      if (vonken.length < (b < 900 ? 14 : 34)) vonk(Math.random() * b, h + 10, (Math.random() - 0.5) * 0.6, -1.5 - Math.random() * 3, 200);
      for (var i = vonken.length - 1; i >= 0; i--) {
        var v = vonken[i];
        v.x += v.vx * f; v.y += v.vy * f; v.leven -= f;
        if (v.leven < 70) { v.vx *= 0.95; v.vy *= 0.95; }
        if (v.leven <= 0 || v.y < -20) { vonken.splice(i, 1); continue; }
        pen.globalAlpha = Math.min(v.leven / 30, 0.85);
        pen.strokeStyle = v.kleur; pen.lineWidth = v.dik; pen.lineCap = "round";
        pen.beginPath(); pen.moveTo(v.x, v.y); pen.lineTo(v.x - v.vx * 3, v.y - v.vy * 3); pen.stroke();
      }
    }
    maat();
    window.addEventListener("resize", maat);
    if (kan) new IntersectionObserver(function (e) { zichtbaar = e[0].isIntersecting; }).observe(film);
    requestAnimationFrame(teken);

    film.addEventListener("film-stap", function (e) {
      woord.textContent = e.detail;
      opnieuw(woord, "aan"); opnieuw(veeg, "aan"); opnieuw(doek, "klap");
      knal();
    });
    woord.textContent = "Aanvraag";
    woord.classList.add("aan");

    // Na de opening begint de film opnieuw bij stap 1, zodat niemand het begin mist. Klikken slaat de opening over.
    var intro = film.querySelector(".k-intro");
    if (intro) {
      var klaar = false, start = function () {
        if (klaar) return;
        klaar = true;
        intro.remove();
        film.querySelector('[data-film-ga="0"]').click();
      };
      intro.addEventListener("animationend", function (e) { if (e.target === intro) start(); });
      intro.addEventListener("click", start);
      setTimeout(start, 3100);
    }

    if (muis) {
      film.addEventListener("pointermove", function (e) {
        var r = film.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        podium.style.translate = (-x * 34).toFixed(1) + "px " + (-y * 22).toFixed(1) + "px";
        woord.style.translate = (x * 60).toFixed(1) + "px 0";
      });
      film.addEventListener("pointerleave", function () { podium.style.translate = woord.style.translate = ""; });
    }
  }

  // Pakketkaarten kantelen mee met de muis, met een lichtvlek die volgt.
  if (muis) document.querySelectorAll(".pakket").forEach(function (kaart) {
    kaart.addEventListener("pointermove", function (e) {
      var r = kaart.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
      kaart.style.setProperty("--rx", ((0.5 - y) * 9).toFixed(2) + "deg");
      kaart.style.setProperty("--ry", ((x - 0.5) * 11).toFixed(2) + "deg");
      kaart.style.setProperty("--mx", (x * 100).toFixed(0) + "%");
      kaart.style.setProperty("--my", (y * 100).toFixed(0) + "%");
      kaart.classList.add("k-kantel");
    });
    kaart.addEventListener("pointerleave", function () { kaart.classList.remove("k-kantel"); });
  });

  if (!kan) return;
  // Prijzen tellen één keer op zodra ze in beeld komen en eindigen altijd op het echte bedrag.
  function telOp(el) {
    var tekst = el.textContent, doel = Number(tekst.replace(/\D/g, "")), begin = null;
    requestAnimationFrame(function stap(t) {
      if (begin === null) begin = t;
      var deel = Math.min((t - begin) / 800, 1);
      el.textContent = deel < 1 ? tekst.replace(/\d+/, Math.round(doel * (1 - Math.pow(1 - deel, 3)))) : tekst;
      if (deel < 1) requestAnimationFrame(stap);
    });
    setTimeout(function () { el.textContent = tekst; }, 1500); // vangnet als het tabblad niet tekent
  }
  var prijzen = new IntersectionObserver(function (lijst) {
    lijst.forEach(function (e) { if (e.isIntersecting) { prijzen.unobserve(e.target); telOp(e.target); } });
  }, { threshold: 0.8 });
  document.querySelectorAll(".pakket .prijs strong").forEach(function (el) { prijzen.observe(el); });

  var binnen = new IntersectionObserver(function (lijst) {
    lijst.forEach(function (e) { if (e.isIntersecting) { binnen.unobserve(e.target); e.target.classList.add("k-in"); } });
  }, { threshold: 0.12 });
  document.querySelectorAll(".sectie h2, .pakket, .card, .band h2, .band .button").forEach(function (el, i) {
    if (el.closest("form") || el.getBoundingClientRect().top < window.innerHeight) return; // formulieren en wat al in beeld staat, blijven staan
    el.style.setProperty("--wacht", (i % 3) * 0.12 + "s");
    el.classList.add("k-wacht");
    binnen.observe(el);
  });
})();
