// Beweging voor alle merksites: scroll-onthulling in 3D, kantelende kaarten en diepte in de hero.
// Geen bibliotheken. Respecteert "minder beweging" van het besturingssysteem.
(function () {
  var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  document.documentElement.classList.add("js");
  if (reduce) { document.documentElement.classList.add("reduce"); return; }

  // 0. Fotoschuif in de showroom-hero.
  var slides = document.querySelectorAll(".sr-slide"), dots = document.querySelectorAll(".sr-dots span");
  if (slides.length > 1) {
    var cur = 0;
    setInterval(function () {
      slides[cur].classList.remove("on"); if (dots[cur]) dots[cur].classList.remove("on");
      cur = (cur + 1) % slides.length;
      slides[cur].classList.add("on"); if (dots[cur]) dots[cur].classList.add("on");
    }, 5500);
  }

  // 1. Onthullen bij scrollen, met kleine vertraging per element in dezelfde rij.
  var targets = document.querySelectorAll(".section h2, .section .eyebrow, .section .lead, .card, .gallery figure, .steps li, .split > div, .story-row, .faq details, .b2b-band, .towns li, .sr-style, .sr-card, .sr-steps li, .sr-masonry a, .sh-cat, .sh-table-wrap");
  targets.forEach(function (el) {
    el.classList.add("reveal");
    var siblings = el.parentElement ? Array.prototype.indexOf.call(el.parentElement.children, el) : 0;
    el.style.setProperty("--d", Math.min(siblings, 8) * 70 + "ms");
  });
  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    targets.forEach(function (el) { io.observe(el); });
  } else { targets.forEach(function (el) { el.classList.add("in"); }); }

  // 2. Kaarten en hero-beeld kantelen mee met de muis (alleen met een echte muis).
  if (window.matchMedia("(hover: hover) and (pointer: fine)").matches) {
    document.querySelectorAll(".card, .tilt, .gallery figure").forEach(function (el) {
      el.addEventListener("mousemove", function (ev) {
        var r = el.getBoundingClientRect(), x = (ev.clientX - r.left) / r.width - 0.5, y = (ev.clientY - r.top) / r.height - 0.5;
        el.style.setProperty("--rx", (-y * 8).toFixed(2) + "deg");
        el.style.setProperty("--ry", (x * 10).toFixed(2) + "deg");
        el.style.setProperty("--mx", (x * 100 + 50).toFixed(1) + "%");
        el.style.setProperty("--my", (y * 100 + 50).toFixed(1) + "%");
      });
      el.addEventListener("mouseleave", function () { el.style.removeProperty("--rx"); el.style.removeProperty("--ry"); });
    });
  }

  // 3. Diepte (parallax) in de hero en in de fotoverhalen tijdens het scrollen.
  var layers = document.querySelectorAll("[data-depth]");
  if (layers.length) {
    var ticking = false;
    var update = function () {
      var y = window.scrollY;
      layers.forEach(function (el) {
        var d = parseFloat(el.getAttribute("data-depth")) || 0;
        var r = el.getBoundingClientRect();
        var offset = el.hasAttribute("data-relative") ? (r.top + r.height / 2 - window.innerHeight / 2) : y;
        el.style.setProperty("--py", (offset * d).toFixed(1) + "px");
      });
      ticking = false;
    };
    window.addEventListener("scroll", function () { if (!ticking) { ticking = true; requestAnimationFrame(update); } }, { passive: true });
    update();
  }
})();
