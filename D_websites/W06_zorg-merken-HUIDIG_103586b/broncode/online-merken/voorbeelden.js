// Galerij met voorbeeldsites: miniaturen op de juiste schaal en filteren per sector.
(function () {
  function schaal() {
    document.querySelectorAll(".vb-venster iframe").forEach(function (f) { f.style.setProperty("--schaal", (f.parentNode.clientWidth / 1280).toFixed(4)); });
  }
  schaal();
  window.addEventListener("resize", schaal);

  // Miniaturen bewegen alleen als u ernaar kijkt: bij muis erover, of op een gsm zolang ze in beeld zijn.
  // Bij muis erover: de echte site laden in het venster en laten bewegen; bij weggaan terug stil.
  function speel(kaart, aan) {
    var venster = kaart.querySelector(".vb-venster"), f = venster.querySelector("iframe");
    if (aan && !f) {
      f = document.createElement("iframe");
      f.src = venster.dataset.site; f.title = ""; f.tabIndex = -1; f.setAttribute("aria-hidden", "true"); f.setAttribute("scrolling", "no");
      f.style.setProperty("--schaal", (venster.clientWidth / 1280).toFixed(4));
      f.addEventListener("load", function () { try { f.contentDocument.documentElement.classList.add("speel"); } catch (e) {} f.classList.add("klaar"); });
      venster.appendChild(f);
    } else if (f) { try { f.contentDocument.documentElement.classList.toggle("speel", aan); } catch (e) {} f.classList.toggle("klaar", aan); }
  }
  var kaarten = document.querySelectorAll(".vb-kaart");
  if (window.matchMedia("(hover: hover)").matches) kaarten.forEach(function (k) {
    k.addEventListener("mouseenter", function () { speel(k, true); });
    k.addEventListener("mouseleave", function () { speel(k, false); });
    k.addEventListener("focus", function () { speel(k, true); });
    k.addEventListener("blur", function () { speel(k, false); });
  });

  document.querySelectorAll(".vb-filter").forEach(function (groep) {
    var galerij = groep.nextElementSibling;
    groep.addEventListener("click", function (e) {
      var knop = e.target.closest("button[data-filter]");
      if (!knop) return;
      groep.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(b === knop)); });
      galerij.querySelectorAll(".vb-kaart").forEach(function (k) { var f = knop.dataset.filter; k.hidden = f === "beweging" ? k.dataset.beweging !== "ja" : Boolean(f) && k.dataset.sector !== f; });
      schaal();
    });
  });
})();
