// Achtergrond van de startpagina: een draaiende wereldbol van lichtpunten met routes vanuit België.
// De landmassa's zijn een ruwe schets met ovalen, geen landkaart. Geen externe bestanden.
(function () {
  var doek = document.querySelector(".id-lucht canvas");
  if (!doek || !doek.getContext) return;
  var ctx = doek.getContext("2d"), podium = doek.closest(".id-podium"), rad = Math.PI / 180;
  // [breedtegraad, lengtegraad, halve hoogte, halve breedte]
  var LAND = [[52,10,9,16],[46,2,6,9],[40,-4,5,6],[64,16,8,9],[55,-3,5,4],[60,45,14,30],[62,100,13,42],[66,150,8,25],[35,105,15,22],[22,78,12,10],[15,102,8,9],[36,53,8,15],[24,45,9,11],[18,10,16,26],[0,22,15,17],[-18,25,15,11],[8,40,7,9],[-20,47,7,3],[48,-100,16,30],[62,-110,11,36],[34,-95,8,18],[20,-101,8,7],[73,-40,9,18],[-8,-58,14,19],[-28,-62,13,9],[-45,-70,9,4],[-25,134,12,19],[-2,115,5,14],[37,138,7,3]];
  var punten = [], lat, lon;
  function vec(la, lo) { var c = Math.cos(la * rad); return [c * Math.sin(lo * rad), Math.sin(la * rad), c * Math.cos(lo * rad)]; }
  for (lat = -56; lat <= 78; lat += 2.6) {
    var stap = 2.6 / Math.max(Math.cos(lat * rad), 0.2);
    for (lon = -180; lon < 180; lon += stap) {
      for (var i = 0; i < LAND.length; i++) {
        var l = LAND[i], dla = (lat + -l[0]) / l[2], dlo = (lon + -l[1]) / l[3];
        if (dla * dla + dlo * dlo <= 1) { punten.push(vec(lat, lon)); break; }
      }
    }
  }
  var THUIS = vec(50.8, 4.4);
  var DOELEN = [[42,21],[41,29],[25,55],[6,3],[-1,37],[-26,28],[19,73],[31,121],[40,-74],[-23,-46],[55,37],[34,-7],[41,20]].map(function (d) { return vec(d[0], d[1]); });
  var sterren = [];
  for (var s = 0; s < 90; s++) sterren.push([Math.random(), Math.random(), Math.random() * 6.28, 0.6 + Math.random() * 1.2]);
  var breedte = 0, hoogte = 0, tijd = 0, vorige = 0, zichtbaar = true;
  var rustig = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  function maat() {
    var schaal = Math.min(window.devicePixelRatio || 1, 1.5);
    breedte = doek.clientWidth; hoogte = doek.clientHeight;
    doek.width = breedte * schaal; doek.height = hoogte * schaal;
    ctx.setTransform(schaal, 0, 0, schaal, 0, 0);
    teken();
  }
  // Draait rond de aardas en kantelt, zodat Europa vooraan blijft.
  function draai(p, hoek) {
    var c = Math.cos(hoek), q = Math.sin(hoek), x = p[0] * c + -p[2] * q, z = p[2] * c + p[0] * q;
    var k = 24 * rad, ck = Math.cos(k), sk = Math.sin(k);
    return [x, p[1] * ck + -z * sk, z * ck + p[1] * sk];
  }
  function mix(a, b, t) {
    var x = a[0] + (b[0] + -a[0]) * t, y = a[1] + (b[1] + -a[1]) * t, z = a[2] + (b[2] + -a[2]) * t;
    var n = Math.sqrt(x * x + y * y + z * z), h = (1 + 0.28 * Math.sin(Math.PI * t)) / n;
    return [x * h, y * h, z * h];
  }
  function teken() {
    var smal = breedte < 920;
    var r = smal ? breedte * 0.78 : Math.min(breedte * 0.34, hoogte * 0.66);
    var mx = smal ? breedte * 0.7 : breedte * 0.72, my = smal ? hoogte * 0.34 : hoogte * 0.56;
    var hoek = (18 + 38 * Math.sin(tijd * 0.11)) * rad;
    ctx.clearRect(0, 0, breedte, hoogte);
    sterren.forEach(function (st) {
      ctx.fillStyle = "rgba(190,220,255," + (0.18 + 0.32 * Math.abs(Math.sin(tijd * 0.7 + st[2]))) + ")";
      ctx.fillRect(st[0] * breedte, st[1] * hoogte, st[3], st[3]);
    });
    var gloed = ctx.createRadialGradient(mx, my, r * 0.7, mx, my, r * 1.35);
    gloed.addColorStop(0, "rgba(40,120,255,.34)"); gloed.addColorStop(1, "rgba(40,120,255,0)");
    ctx.fillStyle = gloed; ctx.beginPath(); ctx.arc(mx, my, r * 1.35, 0, 7); ctx.fill();
    var bol = ctx.createRadialGradient(mx + -r * 0.4, my + -r * 0.5, r * 0.1, mx, my, r);
    bol.addColorStop(0, "#163b73"); bol.addColorStop(1, "#071530");
    ctx.fillStyle = bol; ctx.beginPath(); ctx.arc(mx, my, r, 0, 7); ctx.fill();
    ctx.strokeStyle = "rgba(127,208,255,.55)"; ctx.lineWidth = 1.2; ctx.stroke();
    punten.forEach(function (p) {
      var v = draai(p, hoek);
      if (v[2] <= 0.02) return;
      ctx.fillStyle = "rgba(127,208,255," + (0.18 + 0.7 * v[2]) + ")";
      var d = 1 + 1.7 * v[2];
      ctx.fillRect(mx + v[0] * r, my + -v[1] * r, d, d);
    });
    DOELEN.forEach(function (doel, n) {
      var deel = (tijd * 0.22 + n * 0.37) % 1.6, kop = Math.min(deel, 1), vorig = null;
      for (var j = 0; j <= 36; j++) {
        var t = j / 36, v = draai(mix(THUIS, doel, t), hoek);
        var punt = v[2] > 0 ? [mx + v[0] * r, my + -v[1] * r] : null;
        if (punt && vorig) {
          var licht = t <= kop && kop + -t < 0.35;
          ctx.strokeStyle = licht ? "rgba(255,184,28," + (1 + -(kop + -t) / 0.35) + ")" : "rgba(255,184,28,.16)";
          ctx.lineWidth = licht ? 2.4 : 1;
          ctx.beginPath(); ctx.moveTo(vorig[0], vorig[1]); ctx.lineTo(punt[0], punt[1]); ctx.stroke();
        }
        vorig = punt;
      }
      var eind = draai(doel, hoek);
      if (eind[2] > 0) {
        var puls = deel > 1 ? (deel + -1) / 0.6 : 0;
        ctx.fillStyle = "#ffb81c"; ctx.beginPath(); ctx.arc(mx + eind[0] * r, my + -eind[1] * r, 2.6, 0, 7); ctx.fill();
        if (puls) { ctx.strokeStyle = "rgba(255,184,28," + (1 + -puls) + ")"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(mx + eind[0] * r, my + -eind[1] * r, 3 + puls * 18, 0, 7); ctx.stroke(); }
      }
    });
    var thuis = draai(THUIS, hoek);
    if (thuis[2] > 0) { ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(mx + thuis[0] * r, my + -thuis[1] * r, 4.5, 0, 7); ctx.fill(); }
  }
  // Ongeveer 30 beelden per seconde; stil bij Pause, verborgen tabblad of als de bezoeker voorbij is.
  function lus(nu) {
    window.requestAnimationFrame(lus);
    var verschil = nu + -vorige;
    if (verschil < 32) return;
    vorige = nu;
    if (!zichtbaar || document.hidden || podium.querySelector(".id-film.stil")) return;
    tijd += Math.min(verschil, 100) / 1000;
    teken();
  }
  if (window.IntersectionObserver) new IntersectionObserver(function (e) { zichtbaar = e[0].isIntersecting; }).observe(podium);
  window.addEventListener("resize", maat);
  tijd = 3;
  maat();
  if (!rustig) window.requestAnimationFrame(lus);
})();
