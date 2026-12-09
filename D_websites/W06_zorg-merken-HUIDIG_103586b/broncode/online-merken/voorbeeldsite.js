// Voorbeeldsites van PunchSite: verschijnen bij scrollen, diepte bij scrollen en muis, en een formulier dat niets verstuurt.
(function () {
  var delen = document.querySelectorAll(".toon");
  var stil = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  // In een miniatuur (iframe op /voorbeelden) meteen alles tonen en de vaste knop verbergen.
  var inMiniatuur = window.self !== window.top || /[?&]stil(=|&|$)/.test(location.search);
  if (inMiniatuur || stil || !("IntersectionObserver" in window)) delen.forEach(function (el) { el.classList.add("in"); });
  else {
    var kijker = new IntersectionObserver(function (items) {
      items.forEach(function (i) { if (i.isIntersecting) { i.target.classList.add("in"); kijker.unobserve(i.target); } });
    }, { rootMargin: "0px 0px -8% 0px" });
    delen.forEach(function (el) { kijker.observe(el); });
  }
  if (inMiniatuur) document.documentElement.classList.add("mini");
  if (inMiniatuur) document.querySelectorAll(".vb-zwevend").forEach(function (el) { el.hidden = true; });

  if (!stil && !inMiniatuur) {
    // Diepte: de scène in de kop schuift trager mee dan de pagina.
    var lagen = document.querySelectorAll("[data-parallax]");
    window.addEventListener("scroll", function () {
      var y = window.scrollY;
      lagen.forEach(function (l) { l.style.transform = "translateY(" + (y * 0.12).toFixed(1) + "px)"; });
    }, { passive: true });
    // Kantelen met de muis (3D kop en dienstkaartjes).
    document.querySelectorAll("[data-kantel]").forEach(function (el) {
      el.addEventListener("pointermove", function (e) {
        var r = el.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
        el.style.transform = "perspective(900px) rotateY(" + (x * 10).toFixed(2) + "deg) rotateX(" + (-y * 10).toFixed(2) + "deg)";
      });
      el.addEventListener("pointerleave", function () { el.style.transform = ""; });
    });
  }

  var form = document.querySelector("[data-vb-formulier]");
  if (form) form.addEventListener("submit", function (e) {
    e.preventDefault();
    form.querySelector("[data-vb-melding]").hidden = false;
  });
})();
