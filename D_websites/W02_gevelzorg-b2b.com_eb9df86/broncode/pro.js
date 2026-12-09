(function () {
  var G = window.GZ;
  var eur = function (n) { return '€ ' + n.toLocaleString('nl-BE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var UNIT = { m2: 'm²', lm: 'lm' };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var params = new URLSearchParams(location.search);
  var root = ($('link[rel=stylesheet][href$="style.css"]').getAttribute('href') || '').replace('style.css', '');
  var CBY = {}; G.calc.forEach(function (c) { CBY[c.id] = c; });

  // mobiel menu
  var btn = $('.menu-btn'), nav = $('#nav');
  if (btn && nav) btn.addEventListener('click', function () {
    var open = nav.classList.toggle('open');
    btn.setAttribute('aria-expanded', open ? 'true' : 'false');
    btn.textContent = open ? 'Sluiten' : 'Menu';
  });
  var who = $('.nav-who');
  if (who) document.addEventListener('click', function (e) { if (!who.contains(e.target)) who.open = false; });

  // prijs van een post voor lijst L en hoeveelheid q -> {lo, hi, vanaf, vol}
  function price(P, q) {
    if (!P) return null;
    var p = P.p, vol = false;
    if (P.vol && q > 500) { p = P.vol; vol = true; }
    var lo = Array.isArray(p) ? p[0] : p, hi = Array.isArray(p) ? p[1] : p;
    return { lo: lo, hi: hi, vanaf: !!P.vanaf, vol: vol };
  }
  function money(lo, hi) { return lo === hi ? eur(lo) : eur(lo) + ' tot ' + eur(hi); }

  document.querySelectorAll('[data-calc]').forEach(function (box, idx) {
    var form = $('form', box), sel = $('.c-dienst', box), opp = $('.c-opp', box), unitLbl = $('.c-unit', box);
    var optsWrap = $('.c-opts-wrap', box), opts = $('.c-opts', box), out = $('.calc-out', box);
    var helper = $('.helper', box), helpBtn = $('.help-btn', box);
    form.querySelectorAll('input[name=hoogte]').forEach(function (r) { r.name = 'hoogte' + idx; });
    form.querySelectorAll('input[name=lijst]').forEach(function (r) { r.name = 'lijst' + idx; });
    var lijst = box.dataset.lijst || params.get('lijst');
    if (lijst) { var lr = form.querySelector('input[value="' + lijst + '"][name=lijst' + idx + ']'); if (lr) lr.checked = true; }
    var preset = box.dataset.preset || params.get('dienst');
    var curL = function () { return form.querySelector('input[name=lijst' + idx + ']:checked').value; };

    function fillSelect() {
      var L = curL(), keep = sel.value || preset;
      sel.innerHTML = '';
      G.calc.forEach(function (c) {
        if (!c[L]) return;
        var o = document.createElement('option'); o.value = c.id; o.textContent = c.naam; sel.appendChild(o);
      });
      if (keep && sel.querySelector('option[value="' + keep + '"]')) sel.value = keep;
    }
    function fillOpts() {
      var c = CBY[sel.value], L = curL(), html = '';
      c.opts.forEach(function (k) {
        var o = G.opts[k];
        if (o.type === 'radio') {
          html += '<p class="opt-sub">' + o.label + '</p>' + o.keuzes.map(function (kz, i) {
            return '<label class="opt-row"><input type="radio" name="o-' + k + idx + '" data-opt="' + k + '" value="' + kz[0] + '"' + (i === 0 ? ' checked' : '') + '><span>' + kz[1] + '<small>+ ' + eur(kz[2]) + ' / m²</small></span></label>';
          }).join('');
          return;
        }
        if (!o[L]) return;
        var P = o[L];
        html += '<label class="opt-row"><input type="checkbox" data-opt="' + k + '"' + (o.default ? ' checked' : '') + '><span>' + o.label +
          '<small>' + (P.vanaf ? 'vanaf ' : '') + eur(P.p) + ' / m²' + (P.vol ? ' (vanaf 500 m²: ' + eur(P.vol) + ')' : '') + '</small></span></label>';
      });
      opts.innerHTML = html;
      optsWrap.hidden = !html;
    }

    helpBtn.addEventListener('click', function () { helper.hidden = !helper.hidden; helpBtn.setAttribute('aria-expanded', helper.hidden ? 'false' : 'true'); });
    helper.addEventListener('input', function (e) {
      e.stopPropagation();
      var n = function (c) { return parseFloat(($(c, helper).value || '').replace(',', '.')) || 0; };
      var m2 = Math.max(0, Math.round(n('.h-b') * n('.h-h') * (n('.h-n') || 1) * (1 - n('.h-r') / 100)));
      $('.res', helper).textContent = m2 ? 'Ongeveer ' + m2 + ' m², ingevuld in het veld hierboven.' : '';
      if (m2) { opp.value = m2; calc(); }
    });

    function offerteLink(summary, c, L) {
      return root + 'offerte/?dienst=' + encodeURIComponent(G.dienst[c.id] || '') + '&type=' + (L === 'A' ? 'aannemers' : '') + '&berekening=' + encodeURIComponent(summary);
    }

    function calc() {
      var c = CBY[sel.value], L = curL(), u = UNIT[c.eenheid];
      unitLbl.textContent = u;
      $('.c-opp-label', box).textContent = c.eenheid === 'lm' ? 'Lengte (lopende meter)' : 'Oppervlakte';
      helpBtn.hidden = c.eenheid !== 'm2'; if (c.eenheid !== 'm2') helper.hidden = true;
      var q = parseFloat(String(opp.value).replace(',', '.')) || 0;
      var hoogte = (form.querySelector('input[name=hoogte' + idx + ']:checked') || {}).value;
      if (q <= 0) { out.innerHTML = '<p class="c-empty">Vul een ' + (c.eenheid === 'lm' ? 'lengte' : 'oppervlakte') + ' in om uw richtprijs te zien.</p>'; return; }

      var lines = [], perDag = [], notes = [], vanaf = false, volUsed = false, desc = [];
      function add(label, P, qty, unit) {
        var pr = price(P, qty); if (!pr) return;
        if (pr.vanaf) vanaf = true; if (pr.vol) volUsed = true;
        lines.push({ t: label + ' (' + qty + ' ' + unit + ' × ' + (pr.lo === pr.hi ? eur(pr.lo) : eur(pr.lo) + '-' + eur(pr.hi).replace('€ ', '')) + ')', lo: qty * pr.lo, hi: qty * pr.hi });
      }
      var base = c[L];
      if (base && !(base.p === 0)) add(c.naam, base, q, u);
      opts.querySelectorAll('[data-opt]').forEach(function (el) {
        if (!el.checked) return;
        var k = el.dataset.opt, o = G.opts[k];
        if (o.type === 'radio') {
          var kz = o.keuzes.filter(function (x) { return x[0] === el.value; })[0];
          if (!opts.querySelector('[data-opt=voegen]') || opts.querySelector('[data-opt=voegen]').checked) { add('Voegmortel: ' + kz[1].toLowerCase(), { p: kz[2] }, q, u); desc.push(kz[1].toLowerCase()); }
          return;
        }
        add(o.label.replace(/ \(.*\)|, verplicht waar nodig/g, ''), o[L], q, u); desc.push(o.label.split(' (')[0].toLowerCase());
      });
      if (c.id === 'voegwerk' && !lines.length) { out.innerHTML = '<p class="c-empty">Kies minstens uitslijpen of voegen.</p>'; return; }
      if (hoogte === 'steiger') {
        if (c.eenheid === 'm2') { lines.push({ t: 'Gevelsteiger, standaard opstelling (± ' + q + ' m²)', lo: q * G.toegang.steiger, hi: q * G.toegang.steiger }); notes.push('Steiger berekend op de opgegeven oppervlakte, exclusief vergunning en bijzondere verankering.'); }
        else perDag.push(['Gevelsteiger', eur(G.toegang.steiger) + ' / m² steigervlak']);
      }
      if (hoogte === 'hoogtewerker') perDag.push(['Hoogtewerker', 'vanaf ' + eur(G.toegang.hoogtewerker) + ' / dag, excl. levering en transport']);
      if (c.machine && c.machine[L]) {
        if (L === 'V' && c.machine.Vgratis500 && q > 500) lines.push({ t: c.machine.naam + ': gratis bij aaneengesloten volume >500 m²', lo: 0, hi: 0 });
        else perDag.push([c.machine.naam, eur(c.machine[L]) + ' / dag']);
      }
      var werf = form.querySelector('.c-werf');
      if (werf && werf.checked) { lines.push({ t: 'Werfinrichting, optioneel (o.a. werftoilet)', lo: G.toegang.minimum, hi: G.toegang.minimum }); desc.push('met werfinrichting'); }
      var lo = 0, hi = 0; lines.forEach(function (l) { lo += l.lo; hi += l.hi; });
      if (volUsed) notes.unshift('Volumetarief toegepast: geldt bij aaneengesloten volumes in één werkfase.');
      if (L === 'A' && q > 500) notes.unshift('Projecten boven 500 m² en repeterende opdrachten calculeren we afzonderlijk. Dit is een indicatie op basis van de lijstprijs.');
      if (c.id === 'betonherstel') notes.push('Betonherstel is indicatief tot na schadeopname (vanaf € 325, verrekenbaar bij opdracht).');

      var rows = lines.map(function (l) { return '<tr><td>' + l.t + '</td><td>' + money(l.lo, l.hi) + '</td></tr>'; }).join('');
      var dag = perDag.length ? '<p class="c-sub">Bijkomend per dag, volgens planning:</p><table class="c-lines c-dag">' + perDag.map(function (p) { return '<tr><td>' + p[0] + '</td><td>' + p[1] + '</td></tr>'; }).join('') + '</table>' : '';
      var total = (vanaf ? 'vanaf ' : '') + money(lo, hi);
      var summary = (L === 'A' ? 'Prijslijst aannemers. ' : 'Prijslijst vastgoed/syndici. ') + c.naam + ', ' + q + ' ' + u + (desc.length ? ' (' + desc.join(', ') + ')' : '') +
        ', toegang: ' + (hoogte === 'steiger' ? 'gevelsteiger' : hoogte === 'hoogtewerker' ? 'hoogtewerker' : 'tot 2 bouwlagen') + '. Richtprijs: ' + total + ' excl. btw' + (perDag.length ? ' + dagkosten' : '') + '.';
      out.innerHTML = '<p class="c-lbl">Uw richtprijs · ' + G.lijsten[L] + '</p><p class="c-total">' + total + ' <span>excl. btw' + (L === 'A' ? ', btw verlegd' : '') + '</span></p>' +
        '<table class="c-lines">' + rows + '<tr class="sum"><td>Totaal excl. btw</td><td>' + total + '</td></tr></table>' + dag +
        notes.map(function (n) { return '<p class="c-note">' + n + '</p>'; }).join('') +
        '<a class="btn btn-primary btn-lg c-cta" href="' + offerteLink(summary, c, L) + '">Vaste offerte aanvragen met deze berekening</a>' +
        '<p class="c-fine">Richtprijs op basis van de prijslijst 2026. Prijzen worden bevestigd na plaatsbezoek, bereikbaarheidstoets en afbakening van de werkzone.</p>';
    }
    form.addEventListener('change', function (e) {
      if (e.target.name === 'lijst' + idx) { fillSelect(); fillOpts(); }
      else if (e.target === sel) fillOpts();
      calc();
    });
    form.addEventListener('input', function (e) { if (e.target === opp) calc(); });
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    fillSelect(); fillOpts(); calc();
  });

  // ---------- offerteformulier ----------
  var af = $('#aanvraag-form');
  if (af) {
    var pd = params.get('dienst'), pb = params.get('berekening'), pt = params.get('type');
    if (pd && $('#f-dienst option[value="' + pd + '"]')) $('#f-dienst').value = pd;
    if (pb) { $('#f-berekening').value = pb; $('#f-berekening-wrap').hidden = false; }
    var tmap = { aannemers: 0, syndici: 1, bedrijven: 2, vastgoed: 3 };
    if (pt in tmap) $('#f-type').selectedIndex = tmap[pt];
    af.addEventListener('submit', function (e) {
      e.preventDefault();
      var ok = true;
      af.querySelectorAll('[required]').forEach(function (f) {
        var bad = f.type === 'checkbox' ? !f.checked : !f.value.trim();
        if (f.type === 'email' && f.value && !/^\S+@\S+\.\S+$/.test(f.value)) bad = true;
        f.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad && ok) { f.focus(); ok = false; }
      });
      if (!ok || busy) return;
      busy = true;
      var btn = $('[data-submit]', af), err = $('.form-err', af);
      err.hidden = true; btn.disabled = true; btn.textContent = 'Bezig met versturen…';
      var dsel = $('#f-dienst'), dienst = dsel.value ? dsel.options[dsel.selectedIndex].text : 'niet gekozen';
      var msg = 'B2B-aanvraag via de professionele site. Bedrijf: ' + af.bedrijf.value.trim() + '. Klant: ' + $('#f-type').value + '. Werken: ' + dienst + '.' +
        (af.berekening && af.berekening.value ? ' Berekening: ' + af.berekening.value : '') + (af.toelichting.value.trim() ? ' Toelichting: ' + af.toelichting.value.trim() : '');
      var d = new FormData();
      d.set('mode', 'simple'); d.set('name', af.naam.value.trim()); d.set('email', af.email.value.trim()); d.set('phone', af.telefoon.value.trim());
      d.set('location', af.postcode.value.trim()); d.set('service', 'nog-te-bepalen'); d.set('message', msg); d.set('privacy', 'on');
      d.set('landingPath', location.pathname); d.set('company_website', '');
      var files = Array.prototype.slice.call(af.bestanden.files || [], 0, 4);
      var finish = function (good, ref, id) {
        busy = false; btn.disabled = false; btn.textContent = 'Offerte aanvragen';
        if (good && window.gzConversie) window.gzConversie('formulier', id || ref || ('pro' + Date.now()));
        if (good) { af.classList.add('done'); if (ref) $('.ok-ref', af).textContent = ref; $('.form-ok', af).focus(); }
      };
      var API = 'https://www.gevelzorg.be/api/pro-aanvraag';
      fetch(API + '/token', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw r; return r.json(); }).then(function (j) {
        return Promise.all(files.map(shrink)).then(function (fs) {
          fs.forEach(function (f) { if (f) d.append('photos', f); });
          d.set('form_token', j.token);
          return fetch(API, { method: 'POST', body: d }).then(function (r) { return r.json().then(function (k) { return { r: r, j: k }; }); });
        });
      }).then(function (res) {
        if (res.r.ok && res.j.ok) return finish(true, res.j.message || '', res.j.id);
        var errs = res.j.errors || {}, first = Object.keys(errs)[0];
        err.textContent = (res.j.message || 'De aanvraag kon niet verstuurd worden.') + (first ? ' ' + errs[first] : '') + ' U kunt ons ook bellen op 0470 98 70 76.';
        err.hidden = false; finish(false);
      }).catch(function (x) {
        if (x && x.status === 404 && /claude|localhost|usercontent/.test(location.hostname)) return finish(true, '(Preview: deze aanvraag is niet echt verstuurd.)');
        var body = 'Naam: ' + af.naam.value + '\nTelefoon: ' + af.telefoon.value + '\nE-mail: ' + af.email.value + '\nPostcode werf: ' + af.postcode.value + '\n\n' + msg;
        var ml = 'mailto:info@gevelzorg.be?subject=' + encodeURIComponent('B2B-aanvraag: ' + dienst + ' - ' + af.bedrijf.value) + '&body=' + encodeURIComponent(body);
        err.innerHTML = 'Verzenden via het formulier lukt nu niet. <a data-conv="pro_aanvraag" href="' + ml + '"><b>Verstuur uw aanvraag per e-mail</b></a> (alles staat al ingevuld) of bel 0470 98 70 76.'; err.hidden = false; finish(false);
      });
    });
    var busy = false;
    function shrink(file) {
      return new Promise(function (resolve) {
        if (!/^image\//.test(file.type)) return resolve(null);
        if (file.size < 900000 && /^image\/(jpeg|png|webp)$/.test(file.type)) return resolve(file);
        var img = new Image(), url = URL.createObjectURL(file);
        img.onload = function () {
          var sc = Math.min(1, 1600 / Math.max(img.width, img.height)), c = document.createElement('canvas');
          c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); URL.revokeObjectURL(url);
          var q = 0.82;
          (function t() { c.toBlob(function (b) { if (b.size > 950000 && q > 0.4) { q -= 0.12; return t(); } resolve(new File([b], 'foto.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', q); })();
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
        img.src = url;
      });
    }
  }
})();

/* v10: scroll-reveal en tellers */
(function () {
  var d = document.documentElement; d.classList.add("js");
  var els = document.querySelectorAll(".rv");
  var count = function (el) {
    var end = parseInt(el.getAttribute("data-count"), 10), t0 = null, dur = 1200;
    var step = function (t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / dur); el.textContent = Math.round(end * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  if (!("IntersectionObserver" in window)) { els.forEach(function (e) { e.classList.add("in"); }); return; }
  var io = new IntersectionObserver(function (en) {
    en.forEach(function (x) {
      if (!x.isIntersecting) return;
      x.target.classList.add("in");
      x.target.querySelectorAll("[data-count]").forEach(count);
      io.unobserve(x.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
  els.forEach(function (e) { io.observe(e); });
})();
/* v11: gevel-anatomie koppelen */
(function () {
  var list = document.querySelectorAll(".anat-list li"), spots = document.querySelectorAll(".iso-anat .hs");
  if (!list.length) return;
  var set = function (n) {
    list.forEach(function (l) { l.classList.toggle("on", l.getAttribute("data-hs") === n); });
    spots.forEach(function (s) { s.classList.toggle("on", s.getAttribute("data-hs") === n); });
  };
  list.forEach(function (l) { l.addEventListener("mouseenter", function () { set(l.getAttribute("data-hs")); }); l.addEventListener("click", function () { set(l.getAttribute("data-hs")); }); });
  spots.forEach(function (s) { s.addEventListener("mouseenter", function () { set(s.getAttribute("data-hs")); }); s.addEventListener("click", function () { set(s.getAttribute("data-hs")); }); });
  var i = 0, auto = setInterval(function () { i = i % list.length + 1; set(String(i)); }, 2600);
  document.querySelector(".anat-grid").addEventListener("mouseenter", function () { clearInterval(auto); }, { once: true });
})();
/* v12: voor/na schuif, zwevende prijsknop met snelformulier */
(function () {
  document.querySelectorAll(".vns-box input").forEach(function (r) {
    var box = r.parentNode;
    r.addEventListener("input", function () { box.style.setProperty("--p", r.value + "%"); });
  });
  var wa = "32470987076", mail = "info@gevelzorg.be";
  var b = document.createElement("button");
  b.className = "qf-btn"; b.type = "button"; b.innerHTML = '<span class="dot"></span>Snel een prijsvoorstel';
  var m = document.createElement("div"); m.className = "qf"; m.setAttribute("role", "dialog"); m.setAttribute("aria-modal", "true"); m.setAttribute("aria-label", "Snel een prijsvoorstel");
  m.innerHTML = '<form class="qf-card"><button type="button" class="qf-x" aria-label="Sluiten">&times;</button><h3>Snel een prijsvoorstel</h3><p>Vul in wat u weet. Het bericht gaat via WhatsApp of e-mail, foto\'s kunt u er meteen bij sturen.</p>' +
    '<label for="qf-n">Naam en bedrijf</label><input id="qf-n" required>' +
    '<div class="qf-row"><div><label for="qf-t">Telefoon</label><input id="qf-t" type="tel" required></div><div><label for="qf-g">Gemeente</label><input id="qf-g"></div></div>' +
    '<label for="qf-w">Welk werk?</label><select id="qf-w"><option>Gevelreiniging</option><option>Uitslijpen en voegwerk</option><option>Silicone- en kitvoegen</option><option>Betonherstel en balkons</option><option>Coating, kalei of schilderwerk</option><option>Isolatie en totale renovatie</option><option>Industrie, daken en terreinen</option><option>Iets anders</option></select>' +
    '<label for="qf-m">Oppervlakte (m², ongeveer)</label><input id="qf-m" inputmode="numeric">' +
    '<div class="qf-acts"><button class="btn btn-primary" data-via="wa" type="submit">Verstuur via WhatsApp</button><button class="btn btn-ghost" data-via="mail" type="submit">Verstuur via e-mail</button></div></form>';
  document.body.appendChild(b); document.body.appendChild(m);
  var f = m.querySelector("form"), via = "wa";
  f.querySelectorAll("[data-via]").forEach(function (x) { x.addEventListener("click", function () { via = x.getAttribute("data-via"); }); });
  var open = function () { m.classList.add("open"); m.querySelector("#qf-n").focus(); };
  var close = function () { m.classList.remove("open"); };
  b.addEventListener("click", open);
  m.addEventListener("click", function (e) { if (e.target === m) close(); });
  m.querySelector(".qf-x").addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); });
  f.addEventListener("submit", function (e) {
    e.preventDefault();
    var v = function (id) { return m.querySelector(id).value.trim(); };
    var t = "Prijsvraag via gevelzorg-b2b.com\nNaam/bedrijf: " + v("#qf-n") + "\nTelefoon: " + v("#qf-t") + "\nGemeente: " + v("#qf-g") + "\nWerk: " + v("#qf-w") + "\nOppervlakte: " + v("#qf-m") + " m²\nPagina: " + location.pathname;
    if (via === "wa") window.open("https://wa.me/" + wa + "?text=" + encodeURIComponent(t), "_blank", "noopener");
    else location.href = "mailto:" + mail + "?subject=" + encodeURIComponent("Prijsvraag " + v("#qf-w")) + "&body=" + encodeURIComponent(t);
    close();
  });
  var shown = false;
  window.addEventListener("scroll", function () { if (!shown && window.scrollY > 500) { b.classList.add("show"); shown = true; } }, { passive: true });
})();
/* v13: dienstenmenu openklappen */
(function () {
  document.querySelectorAll(".svc-nav").forEach(function (n) {
    var t = n.querySelector(".svc-tg");
    t.addEventListener("click", function (e) { e.stopPropagation(); var o = n.classList.toggle("open"); t.setAttribute("aria-expanded", o ? "true" : "false"); });
    document.addEventListener("click", function (e) { if (!n.contains(e.target)) { n.classList.remove("open"); t.setAttribute("aria-expanded", "false"); } });
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") { n.classList.remove("open"); t.setAttribute("aria-expanded", "false"); } });
  });
})();
(function () {
  var n = document.querySelector(".svc-nav"); if (!n) return;
  var m = n.querySelector(".svc-mega");
  var pos = function () { if (innerWidth < 901) return; var r = n.getBoundingClientRect(); var w = m.offsetWidth; var x = (document.documentElement.clientWidth - w) / 2 - r.left; n.style.setProperty("--ml", x + "px"); };
  pos(); addEventListener("resize", pos); n.addEventListener("mouseenter", pos);
})();
/* v14: Google Ads-meting met toestemming (Consent Mode v2). Doet niets zolang er geen Ads-ID is ingesteld. */
(function () {
  var A = window.GZ_ADS; if (!A || !A.id) return;
  window.dataLayer = window.dataLayer || [];
  function gtag() { dataLayer.push(arguments); } window.gtag = gtag;
  gtag("consent", "default", { ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied", analytics_storage: "denied" });
  var loaded = false;
  function load() { if (loaded) return; loaded = true; var s = document.createElement("script"); s.async = true; s.src = "https://www.googletagmanager.com/gtag/js?id=" + A.id; document.head.appendChild(s); gtag("js", new Date()); gtag("config", A.id); }
  function grant() { gtag("consent", "update", { ad_storage: "granted", ad_user_data: "granted", ad_personalization: "granted", analytics_storage: "granted" }); load(); }
  var k = "gz_consent", v = null; try { v = localStorage.getItem(k); } catch (e) {}
  if (v === "ja") grant();
  else if (v !== "nee") {
    var b = document.createElement("div"); b.className = "ck-bar";
    b.innerHTML = '<p>We gebruiken cookies van Google om te meten welke advertenties aanvragen opleveren. Alleen met uw toestemming.</p><div><button class="btn btn-ghost" data-c="nee">Weigeren</button><button class="btn btn-primary" data-c="ja">Toestaan</button></div>';
    document.body.appendChild(b);
    b.addEventListener("click", function (e) { var c = e.target.getAttribute("data-c"); if (!c) return; try { localStorage.setItem(k, c); } catch (x) {} if (c === "ja") grant(); b.remove(); });
  }
  var sent = {};
  function conv(label, ref) { if (!loaded || !label) return; var key = label + (ref || ""); if (sent[key]) return; sent[key] = 1; gtag("event", "conversion", { send_to: A.id + "/" + label, transaction_id: ref || undefined }); }
  window.gzConversie = function (soort, ref) { conv(A.labels[soort], ref); };
  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a,button"); if (!a) return;
    var h = a.getAttribute("href") || "";
    if (h.indexOf("tel:") === 0) conv(A.labels.bellen, "tel" + Date.now());
    else if (h.indexOf("wa.me") > -1 || a.getAttribute("data-via") === "wa") conv(A.labels.whatsapp, "wa" + Date.now());
    else if (a.getAttribute("data-conv")) conv(A.labels[a.getAttribute("data-conv")], a.getAttribute("data-conv") + Date.now());
  }, true);
})();
