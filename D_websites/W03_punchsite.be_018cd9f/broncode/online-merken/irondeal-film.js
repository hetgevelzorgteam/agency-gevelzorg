(function () {
  var film = document.querySelector(".id-film");
  if (!film) return;
  var alle = function (s) { return Array.prototype.slice.call(document.querySelectorAll(s)); };
  var mails = alle(".id-mail"), punten = alle(".id-punten i"), sectoren = alle(".id-sector"), stappen = alle(".id-verhaal li");
  var knop = film.querySelector(".id-pauze"), tel = film.querySelector(".id-tel"), ping = film.querySelector(".id-ping");
  var rustig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var stap = 0, sector = 0, stil = rustig, gelezen = -1, typen = 0;
  function zet(lijst, i) { lijst.forEach(function (el, n) { el.classList.toggle("aan", n === i); }); }
  // Een animatie opnieuw laten starten.
  function opnieuw(el, klasse) { el.classList.remove(klasse); void el.offsetWidth; el.classList.add(klasse); }
  // De eerste zin van een mail verschijnt letter per letter.
  function typ(mail) {
    clearInterval(typen);
    mails.forEach(function (m) { var p = m.querySelector("p"); if (p && p.dataset.tekst) p.textContent = p.dataset.tekst; });
    var p = mail.querySelector("p");
    if (!p || stil) return;
    var tekst = p.dataset.tekst || (p.dataset.tekst = p.textContent), n = 0;
    p.textContent = "";
    typen = setInterval(function () { n += 2; p.textContent = tekst.slice(0, n); if (n >= tekst.length) clearInterval(typen); }, 28);
  }
  function toonStap(i) {
    stap = i; zet(mails, i); zet(punten, i); zet(stappen, i);
    if (stil) return;
    ping.textContent = i ? "New email: " + mails[i].querySelector("h4").textContent : "Request sent";
    opnieuw(ping, "nu"); opnieuw(tel, "tril");
    typ(mails[i]);
  }
  function volgendeSector() {
    sector = (sector + 1) % sectoren.length;
    zet(sectoren, sector);
    opnieuw(film, "stuur");
  }
  // Leest de bezoeker een stap, dan toont de telefoon die stap. Bovenaan speelt de film vanzelf.
  function volgScroll() {
    var midden = window.innerHeight * 0.68, nu = -1;
    stappen.forEach(function (li, n) { if (li.getBoundingClientRect().top < midden) nu = n; });
    film.style.setProperty("--draai", (Math.sin(window.scrollY / 260) * 14).toFixed(1) + "deg");
    if (nu !== gelezen) { gelezen = nu; if (nu >= 0) { toonStap(nu); volgendeSector(); } }
  }
  // De telefoon kantelt mee met de muis.
  film.parentNode.addEventListener("pointermove", function (e) {
    if (stil || e.pointerType !== "mouse") return;
    film.style.setProperty("--kantel-y", ((e.clientX / window.innerWidth + -0.7) * 22).toFixed(1) + "deg");
    film.style.setProperty("--kantel-x", ((0.5 + -e.clientY / window.innerHeight) * 12).toFixed(1) + "deg");
  });
  setInterval(function () { if (!stil && !document.hidden && gelezen < 0) toonStap((stap + 1) % mails.length); }, 3600);
  setInterval(function () { if (!stil && !document.hidden) volgendeSector(); }, 4200);
  function stilzetten(waarde) {
    stil = waarde;
    film.classList.toggle("stil", stil);
    if (stil) typ(mails[stap]);
    knop.textContent = stil ? "Play" : "Pause";
    knop.setAttribute("aria-pressed", String(stil));
  }
  knop.addEventListener("click", function () { stilzetten(!stil); });
  if (rustig) stilzetten(true);
  window.addEventListener("scroll", volgScroll, { passive: true });
  volgScroll();
})();
