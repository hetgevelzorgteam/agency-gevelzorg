(function () {
  // mobiel menu
  var btn = document.querySelector('.menu-btn');
  var nav = document.getElementById('nav');
  if (btn && nav) {
    btn.addEventListener('click', function () {
      var open = nav.classList.toggle('open');
      btn.setAttribute('aria-expanded', open ? 'true' : 'false');
      btn.textContent = open ? 'Sluiten' : 'Menu';
    });
  }

  // dienstenmenu: klik opent, hover opent op desktop
  var dd = document.querySelector('.dd-btn');
  var mega = document.getElementById('mega');
  if (dd && mega) {
    var wrap = dd.parentNode, timer;
    var desk = function () { return window.matchMedia('(min-width:901px)').matches; };
    var setOpen = function (o) {
      if (o && desk()) { mega.style.setProperty('--mega-top', (document.querySelector('.top').getBoundingClientRect().bottom + 8) + 'px'); }
      mega.classList.toggle('open', o); dd.setAttribute('aria-expanded', o ? 'true' : 'false');
    };
    dd.addEventListener('click', function (ev) { ev.stopPropagation(); setOpen(!mega.classList.contains('open')); });
    wrap.addEventListener('mouseenter', function () { if (desk()) { clearTimeout(timer); setOpen(true); } });
    wrap.addEventListener('mouseleave', function () { if (desk()) { timer = setTimeout(function () { setOpen(false); }, 200); } });
    document.addEventListener('click', function (ev) { if (desk() && !wrap.contains(ev.target)) setOpen(false); });
    document.addEventListener('keydown', function (ev) { if (ev.key === 'Escape') { setOpen(false); dd.focus(); } });
    window.addEventListener('scroll', function () { if (desk() && mega.classList.contains('open')) setOpen(true); }, { passive: true });
  }
  document.querySelectorAll('[data-cookie-settings]').forEach(function (b) {
    b.addEventListener('click', function () { window.dispatchEvent(new Event('gevelzorg:privacy-settings')); });
  });
  // zijkolom diensten: op gsm dichtgeklapt
  document.querySelectorAll('[data-side]').forEach(function (d) {
    if (window.matchMedia('(max-width:900px)').matches) d.open = false;
    d.querySelector('summary').addEventListener('click', function (ev) { if (!window.matchMedia('(max-width:900px)').matches) ev.preventDefault(); });
  });

  // voor/na schuifregelaar (duim- en muisvriendelijk via range-input over de hele foto)
  document.querySelectorAll('[data-ba]').forEach(function (el) {
    var input = el.querySelector('.ba-range');
    var before = el.querySelector('.ba-before');
    var handle = el.querySelector('.ba-handle');
    function set(v) {
      before.style.clipPath = 'inset(0 ' + (100 - v) + '% 0 0)';
      handle.style.left = v + '%';
    }
    input.addEventListener('input', function () { set(input.value); el.classList.add('touched'); });
    set(input.value);
  });

  // formulier in 3 stappen
  document.querySelectorAll('[data-msf]').forEach(function (form) {
    var steps = form.querySelectorAll('fieldset[data-step]');
    var bar = form.querySelector('.msf-progress span');
    var count = form.querySelector('.msf-count b');
    var prev = form.querySelector('[data-prev]');
    var next = form.querySelector('[data-next]');
    var submit = form.querySelector('[data-submit]');
    var cur = 0, quick = false;
    var dots = form.querySelectorAll('.msf-steps li');
    function show(i) {
      cur = i;
      dots.forEach(function (d, j) { d.classList.toggle('on', j === i); d.classList.toggle('done', j < i); });
      steps.forEach(function (s, j) { s.hidden = j !== i; });
      bar.style.width = ((i + 1) / steps.length * 100) + '%';
      count.textContent = i + 1;
      prev.hidden = i === 0 || quick;
      next.hidden = i === steps.length - 1;
      submit.hidden = i !== steps.length - 1;
      submit.textContent = quick ? 'Bel mij terug' : 'Verstuur mijn aanvraag';
      if (i === steps.length - 1) renderCaptchaIfReady();
    }
    // Keuze: 3 stappen of enkel contactgegevens (terugbelverzoek)
    form.querySelectorAll('[data-mode]').forEach(function (b) {
      b.addEventListener('click', function () {
        quick = b.dataset.mode === 'quick';
        form.classList.toggle('is-quick', quick);
        form.querySelectorAll('[data-mode]').forEach(function (x) { var on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
        form.querySelector('.quick-intro').hidden = !quick;
        show(quick ? steps.length - 1 : 0);
      });
    });
    function valid(i) {
      var s = steps[i];
      s.classList.remove('err');
      if (i === 0 && !s.querySelector('input[name=werk]:checked')) { s.classList.add('err'); return false; }
      if (i === 1 && !s.querySelector('input[name=gebouw]:checked')) { s.classList.add('err'); return false; }
      var ok = true, why = '';
      s.querySelectorAll('[required]').forEach(function (f) {
        if (quick && f.closest('[data-not-quick]')) { f.setAttribute('aria-invalid', 'false'); return; }
        var v = f.value.trim();
        var bad = f.type === 'checkbox' ? !f.checked : !v;
        if (f.name === 'postcode' && !/^[0-9]{4}$/.test(v)) bad = true;
        if (f.name === 'email' && !/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(v)) bad = true;
        if (f.name === 'telefoon' && v.replace(/\D/g, '').length < 6) bad = true;
        if ((f.name === 'naam' || f.name === 'gemeente' || f.name === 'straat') && v.length < 2) bad = true;
        f.setAttribute('aria-invalid', bad ? 'true' : 'false');
        if (bad && ok) {
          ok = false;
          why = f.type === 'checkbox' ? 'Vink het vakje voor de privacy aan.' : f.name === 'postcode' ? 'Vul een geldige postcode in (4 cijfers).' : f.name === 'email' ? 'Vul een geldig e-mailadres in.' : f.name === 'telefoon' ? 'Vul een geldig telefoonnummer in.' : ({ naam: 'Vul uw naam in.', straat: 'Vul de straat en het huisnummer van de werf in.', gemeente: 'Vul de gemeente in.' })[f.name] || 'Vul dit veld in.';
          f.focus();
          if (f.scrollIntoView) f.scrollIntoView({ block: 'center', behavior: 'smooth' });
        }
      });
      if (i === steps.length - 1 && errBox) showErr(why);
      return ok;
    }
    // tegel kiezen in stap 1 = meteen door
    steps[0].addEventListener('change', function () { if (valid(0)) setTimeout(function () { show(1); }, 180); });
    next.addEventListener('click', function () { if (valid(cur)) show(cur + 1); });
    prev.addEventListener('click', function () { show(cur - 1); });
    // Meting: zelfde event als de rest van de site (src/lib/events.ts), alleen vaste velden, geen contactgegevens.
    function metric(event, service) {
      var landing = location.pathname;
      try { landing = sessionStorage.getItem('gz:landing') || landing; } catch { /* optioneel */ }
      window.dispatchEvent(new CustomEvent('gevelzorg:event', { detail: { event: event, service: service, page_path: location.pathname, landing_page: landing, mode: 'simple' } }));
    }
    form.addEventListener('focusin', function () { if (!form.classList.contains('done')) document.body.classList.add('form-busy'); if (!form.dataset.started) { form.dataset.started = '1'; metric('form_start', serviceOf()); } });
    var SVC = { 'reinigen': 'gevelreiniging-impregnatie', 'voegwerk': 'uitslijpen-hervoegen', 'kalei-coating': 'kalei', 'isolatie': 'steenstrips-gevelisolatie', 'dak-oprit': 'dak-oprit-terrasreiniging', 'weet-niet': 'nog-te-bepalen' };
    function label(name) { var c = form.querySelector('input[name=' + name + ']:checked'); return c ? c.closest('label').textContent.trim() : ''; }
    function serviceOf() {
      var w = form.querySelector('input[name=werk]:checked');
      var preset = form.dataset.service, presetTile = form.querySelector('input[name=werk][checked]');
      if (preset && w && presetTile && w.value === presetTile.value) return preset;
      return w ? SVC[w.value] || 'nog-te-bepalen' : 'nog-te-bepalen';
    }
    var errBox = form.querySelector('.form-err');
    function showErr(msg) { errBox.textContent = msg; errBox.hidden = !msg; }
    var token = null, tokenAt = 0, widget = null;
    function getToken() {
      return fetch('/api/aanvraag/token', { cache: 'no-store' }).then(function (r) { if (!r.ok) throw r; return r.json(); }).then(function (j) { token = j.token; tokenAt = Date.now(); return token; });
    }
    // De server aanvaardt een token pas na 2 s en tot 2 u oud (antispam). Haal hem vroeg op
    // en wacht bij verzenden zo nodig even, zodat een echte aanvraag nooit als te snel geweigerd wordt.
    function freshToken() {
      var age = Date.now() - tokenAt;
      if (token && age > 2500 && age < 90 * 60 * 1000) return Promise.resolve(token);
      var ready = token && age < 90 * 60 * 1000 ? Promise.resolve(token) : getToken();
      return ready.then(function (t) {
        var wait = Math.max(0, 2600 - (Date.now() - tokenAt));
        return new Promise(function (r) { setTimeout(function () { r(t); }, wait); });
      });
    }
    form.addEventListener('focusin', function () { if (!token) getToken().catch(function () { /* opnieuw bij verzenden */ }); });
    var cfg = document.getElementById('gz-cfg');
    var siteKey = cfg && cfg.dataset.turnstile;
    function renderCaptcha() {
      if (!siteKey || widget !== null) return;
      var box = form.querySelector('.captcha');
      var go = function () { widget = window.turnstile.render(box, { sitekey: siteKey }); };
      if (window.turnstile) return go();
      if (!document.getElementById('cf-ts')) { var sc = document.createElement('script'); sc.id = 'cf-ts'; sc.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; sc.async = true; document.head.appendChild(sc); }
      var t = setInterval(function () { if (window.turnstile) { clearInterval(t); go(); } }, 200);
    }
    function shrink(file) {
      return new Promise(function (resolve) {
        if (file.size < 900000 && /^image\/(jpeg|png|webp)$/.test(file.type)) return resolve(file);
        var img = new Image(), url = URL.createObjectURL(file);
        img.onload = function () {
          var max = 1600, sc = Math.min(1, max / Math.max(img.width, img.height));
          var c = document.createElement('canvas'); c.width = Math.round(img.width * sc); c.height = Math.round(img.height * sc);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          URL.revokeObjectURL(url);
          var q = 0.82;
          (function tryQ() { c.toBlob(function (b) { if (b.size > 950000 && q > 0.4) { q -= 0.12; return tryQ(); } resolve(new File([b], (file.name || 'foto').replace(/\.\w+$/, '') + '.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', q); })();
        };
        img.onerror = function () { URL.revokeObjectURL(url); resolve(null); };
        img.src = url;
      });
    }
    // Concept bewaren: wie wegklikt en terugkomt, hoeft niet alles opnieuw in te vullen (enkel op dit toestel).
    var DRAFT = 'gz:aanvraag';
    function saveDraft() {
      var o = { quick: quick, step: cur };
      ['werk', 'gebouw', 'timing'].forEach(function (n) { var c = form.querySelector('input[name=' + n + ']:checked'); if (c) o[n] = c.value; });
      ['naam', 'telefoon', 'straat', 'postcode', 'gemeente', 'email'].forEach(function (n) { if (form[n]) o[n] = form[n].value; });
      if (form.privacy) o.privacy = form.privacy.checked;
      try { localStorage.setItem(DRAFT, JSON.stringify(o)); } catch (e) { /* optioneel */ }
    }
    function restoreDraft() {
      var o; try { o = JSON.parse(localStorage.getItem(DRAFT) || 'null'); } catch (e) { o = null; }
      if (!o) return;
      var any = false;
      ['werk', 'gebouw', 'timing'].forEach(function (n) { if (!o[n]) return; var c = form.querySelector('input[name=' + n + '][value="' + o[n] + '"]'); if (c) { c.checked = true; any = true; } });
      ['naam', 'telefoon', 'straat', 'postcode', 'gemeente', 'email'].forEach(function (n) { if (o[n] && form[n]) { form[n].value = o[n]; any = true; } });
      if (o.privacy && form.privacy) form.privacy.checked = true;
      if (!any) return;
      if (o.quick) { var qb = form.querySelector('[data-mode=quick]'); if (qb) qb.click(); }
      else if (o.step > 0 && o.step < steps.length) show(o.step);
      document.body.classList.add('form-busy');
    }
    form.addEventListener('input', saveDraft);
    form.addEventListener('input', function (ev) { var t = ev.target; if (t.getAttribute && t.getAttribute('aria-invalid') === 'true') { t.setAttribute('aria-invalid', 'false'); showErr(''); } });
    form.addEventListener('change', saveDraft);
    form.querySelectorAll('[data-next],[data-prev],[data-mode]').forEach(function (b) { b.addEventListener('click', function () { setTimeout(saveDraft, 0); }); });
    var busy = false;
    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      if (busy || !valid(cur)) return;
      busy = true; showErr('');
      var btn = form.querySelector('[data-submit]'); btn.disabled = true; btn.textContent = 'Bezig met versturen…';
      var d = new FormData();
      var service = quick ? (form.dataset.service || 'nog-te-bepalen') : serviceOf();
      d.set('mode', 'simple');
      d.set('name', form.naam.value.trim());
      d.set('email', form.email.value.trim());
      d.set('phone', form.telefoon.value.trim());
      var straat = !quick && form.straat ? form.straat.value.trim() : '';
      var plaats = (form.postcode.value.trim() + ' ' + (form.gemeente ? form.gemeente.value.trim() : '')).trim();
      d.set('location', straat ? straat + ', ' + plaats : plaats);
      d.set('service', service);
      var timing = label('timing');
      d.set('message', quick ? 'Terugbelverzoek via de website: graag telefonisch contact opnemen.' : 'Aanvraag gratis plaatsbezoek. Werk: ' + (label('werk') || '-') + '. Gebouw: ' + (label('gebouw') || '-') + '. Start: ' + (timing || 'niet opgegeven') + '.');
      d.set('privacy', 'on');
      d.set('landingPath', location.pathname);
      // Herkomst zonder cookies: wat de klant zelf kiest, plus utm/gclid en externe verwijzer van deze pagina.
      var hk = [];
      if (!quick && form.bron && form.bron.value) hk.push('Klant: ' + form.bron.value);
      try {
        var q = new URLSearchParams(location.search);
        if (q.get('gclid') || q.get('gbraid') || q.get('wbraid')) hk.push('Google Ads-klik');
        ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term'].forEach(function (k) { var v = q.get(k); if (v) hk.push(k.slice(4) + '=' + v.slice(0, 60)); });
        var ref = document.referrer ? new URL(document.referrer).hostname : '';
        if (ref && ref !== location.hostname) hk.push('via ' + ref);
      } catch (e) { /* optioneel */ }
      if (hk.length) d.set('herkomst', hk.join(' | ').slice(0, 300));
      d.set('company_website', '');
      var files = quick ? [] : Array.prototype.slice.call(form.foto.files || [], 0, 4);
      var done = function (ok, ref) {
        busy = false; btn.disabled = false; btn.textContent = quick ? 'Bel mij terug' : 'Verstuur mijn aanvraag';
        if (ok) { form.classList.add('done'); document.body.classList.remove('form-busy'); try { localStorage.removeItem(DRAFT); } catch (e) { /* optioneel */ } if (ref) form.querySelector('.ok-ref').textContent = ref; form.querySelector('.form-ok').focus(); }
      };
      freshToken().then(function () {
        renderCaptcha();
        if (siteKey) { var r = window.turnstile && widget !== null ? window.turnstile.getResponse(widget) : ''; if (!r) { showErr('Bevestig de spamcontrole hierboven en klik opnieuw op verzenden.'); done(false); return null; } d.set('cf-turnstile-response', r); }
        return Promise.all(files.map(shrink)).then(function (fs) {
          fs.forEach(function (f) { if (f) d.append('photos', f); });
          d.set('form_token', token);
          return fetch('/api/aanvraag', { method: 'POST', body: d }).then(function (r) { return r.json().then(function (j) { return { r: r, j: j }; }); });
        });
      }).then(function (res) {
        if (!res) return;
        if (res.r.ok && res.j.ok) {
          if (!res.j.duplicate) metric(res.j.test === true ? 'test_enquiry_received' : 'generate_lead', service);
          done(true, res.j.message || '');
        } else {
          var errs = res.j.errors || {}, first = Object.keys(errs)[0];
          showErr((res.j.message || 'De aanvraag kon niet verstuurd worden.') + (first ? ' ' + errs[first] : '') + ' U kunt ons ook bellen op 0470 98 70 76.');
          if (widget !== null && window.turnstile) window.turnstile.reset(widget);
          done(false);
        }
      }).catch(function () {
        showErr('Verzenden lukt nu niet. Bel ons op 0470 98 70 76 of stuur een WhatsApp, dan helpen we u meteen verder.');
        done(false);
      });
    });
    form.addEventListener('change', function (ev) { if (ev.target.name === 'akkoord' || ev.target.name === 'privacy') renderCaptchaIfReady(); });
    function renderCaptchaIfReady() { if (siteKey) renderCaptcha(); }
    show(0);
    restoreDraft();
  });
  // Aanvraag: altijd meteen bij het formulier uitkomen, niet bij de tekst erboven.
  (function () {
    var onOfferte = /\/offerte(\/(index\.html)?)?$/.test(location.pathname);
    if (onOfferte) document.body.classList.add('on-offerte');
    function toForm(panel, smooth) {
      var top = document.querySelector('header.top');
      var off = (top ? top.offsetHeight : 0) + 12;
      var y = panel.getBoundingClientRect().top + window.pageYOffset - off;
      window.scrollTo({ top: Math.max(0, y), behavior: smooth ? 'smooth' : 'auto' });
    }
    document.addEventListener('click', function (ev) {
      var a = ev.target.closest && ev.target.closest('a[href="#aanvraag"]');
      if (!a) return;
      var panel = document.querySelector('#aanvraag .form-panel') || document.querySelector('#aanvraag form');
      if (!panel) return;
      ev.preventDefault();
      toForm(panel, true);
    });
    var start = onOfferte ? document.querySelector('.form-panel') : (location.hash === '#aanvraag' ? document.querySelector('#aanvraag .form-panel') : null);
    if (start) {
      if ('scrollRestoration' in history) history.scrollRestoration = 'manual';
      requestAnimationFrame(function () { toForm(start, false); });
    }
  })();
})();

/* v3: beweging, tellers, 3D-kantelen en gevelconfigurator (november 2026) */
(function () {
  var d = document, root = d.documentElement;
  root.classList.add('js');
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var rv = [].slice.call(d.querySelectorAll('.rv'));
  if (!('IntersectionObserver' in window) || reduce) rv.forEach(function (e) { e.classList.add('in'); });
  else {
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (x) { if (x.isIntersecting) { x.target.classList.add('in'); io.unobserve(x.target); } });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    rv.forEach(function (e) { io.observe(e); });
  }
  // tellers
  var cs = [].slice.call(d.querySelectorAll('[data-count]'));
  if ('IntersectionObserver' in window && !reduce) {
    var co = new IntersectionObserver(function (en) {
      en.forEach(function (x) {
        if (!x.isIntersecting) return; co.unobserve(x.target);
        var el = x.target, n = +el.dataset.count, t0 = null;
        function step(t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / 1200); el.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))); if (p < 1) requestAnimationFrame(step); }
        requestAnimationFrame(step);
      });
    }, { threshold: 0.6 });
    cs.forEach(function (e) { e.textContent = '0'; co.observe(e); });
  }
  // 3D-kantelen van de dienstkaarten
  if (window.matchMedia && matchMedia('(pointer:fine)').matches && !reduce) {
    d.querySelectorAll('.svc3d').forEach(function (c) {
      c.addEventListener('mousemove', function (e) {
        var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
        c.style.setProperty('--ry', (x * 9).toFixed(2) + 'deg'); c.style.setProperty('--rx', (-y * 9).toFixed(2) + 'deg');
      });
      c.addEventListener('mouseleave', function () { c.style.setProperty('--ry', '0deg'); c.style.setProperty('--rx', '0deg'); });
    });
  }
  // gevelconfigurator
  d.querySelectorAll('.cfg').forEach(function (box) {
    var art = box.querySelector('.cfg-art'), out = box.querySelector('.cfg-out'), go = box.querySelector('.cfg-go');
    box.querySelectorAll('.sw').forEach(function (b) {
      b.addEventListener('click', function () {
        box.querySelectorAll('.sw').forEach(function (o) { o.classList.toggle('on', o === b); o.setAttribute('aria-pressed', o === b ? 'true' : 'false'); });
        art.style.setProperty('--fl', b.dataset.fl); art.style.setProperty('--fr', b.dataset.fr); art.style.setProperty('--jo', b.dataset.jo);
        art.classList.remove('pop'); void art.offsetWidth; art.classList.add('pop');
        var a = d.createElement('a'); a.href = b.dataset.href; a.textContent = b.dataset.name.toLowerCase();
        out.innerHTML = ''; out.append('Gekozen: '); var s = d.createElement('b'); s.textContent = b.querySelector('span').textContent; out.append(s, '. Dat doen we met ', a, '.');
        go.dataset.werk = b.dataset.werk;
      });
    });
    go.addEventListener('click', function () {
      var r = d.querySelector('#aanvraag input[name=werk][value="' + go.dataset.werk + '"]');
      if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); }
    });
  });
})();
/* v3 ronde 3: 3D-scènes per pakket, stap voor stap, en tabbladen met pakketten */
(function () {
  var d = document;
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DUR = [2200, 3600, 3600, 3600, 4600];
  d.querySelectorAll('.scene').forEach(function (sc) {
    var lis = [].slice.call(sc.querySelectorAll('.scene-steps li')), badge = sc.querySelector('.scene-badge');
    var labels = [sc.dataset.zero || 'Vandaag'].concat(lis.map(function (l) { return l.querySelector('span').textContent; }));
    var st = 0, t = null, vis = false, hold = 0;
    function set(n) {
      st = n; sc.dataset.stage = n;
      lis.forEach(function (l, i) { l.classList.toggle('on', i + 1 === n); l.classList.toggle('done', i + 1 < n); l.style.setProperty('--dur', DUR[n] + 'ms'); });
      if (badge) badge.textContent = n === 0 ? labels[0] : (n === lis.length ? 'Stap ' + n + ' · ' + labels[n] : 'Stap ' + n + ' · ' + labels[n]);
    }
    function tick() {
      clearTimeout(t);
      if (!vis || reduce) return;
      t = setTimeout(function () {
        if (Date.now() < hold) { tick(); return; }
        set(st >= lis.length ? 0 : st + 1); tick();
      }, DUR[st] || 3000);
    }
    lis.forEach(function (l, i) {
      l.querySelector('button').addEventListener('click', function () {
        hold = Date.now() + 9000; sc.classList.add('paused'); set(i + 1); clearTimeout(t);
        setTimeout(function () { sc.classList.remove('paused'); tick(); }, 9000);
      });
    });
    sc.querySelectorAll('.swatches rect').forEach(function (r) {
      r.addEventListener('click', function () { sc.style.setProperty('--coat', r.getAttribute('fill')); hold = Date.now() + 6000; });
    });
    if (reduce) { set(lis.length); return; }
    set(0);
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { en.forEach(function (x) { vis = x.isIntersecting; if (vis) tick(); else clearTimeout(t); }); }, { threshold: .35 }).observe(sc);
    } else { vis = true; tick(); }
  });
  d.querySelectorAll('.pk-tabs').forEach(function (tabs) {
    var bs = [].slice.call(tabs.querySelectorAll('button'));
    bs.forEach(function (b) {
      b.addEventListener('click', function () {
        bs.forEach(function (o) {
          var on = o === b; o.setAttribute('aria-selected', on ? 'true' : 'false');
          var p = d.getElementById(o.getAttribute('aria-controls')); if (p) p.hidden = !on;
        });
      });
    });
  });
})();
/* ronde 3: dienstenmenu opent bij hover op desktop, klik op "Diensten" gaat naar de dienstenpagina */
(function () {
  var dd = document.querySelector('.nav-dd'), btn = dd && dd.querySelector('.dd-btn'), mega = document.getElementById('mega'), t = null;
  if (!dd || !btn || !mega || !window.matchMedia) return;
  var hov = matchMedia('(hover: hover) and (min-width: 901px)');
  function isOpen() { return mega.classList.contains('open'); }
  dd.addEventListener('mouseenter', function () { if (!hov.matches) return; clearTimeout(t); if (!isOpen()) btn.click(); });
  dd.addEventListener('mouseleave', function () { if (!hov.matches) return; clearTimeout(t); t = setTimeout(function () { if (isOpen()) btn.click(); }, 280); });
})();
/* home-hero: echte foto's wisselen */
(function () {
  var sl = [].slice.call(document.querySelectorAll('.hr-sl')), cap = document.querySelector('.hr-cap-t'), i = 0;
  if (sl.length < 2 || (window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches)) return;
  function prep(el) { if (el.getAttribute('data-m')) { el.style.setProperty('--m', 'url(' + el.getAttribute('data-m') + ')'); el.style.setProperty('--d', 'url(' + el.getAttribute('data-d') + ')'); el.removeAttribute('data-m'); } }
  setTimeout(function () { prep(sl[1]); }, 3500);
  setInterval(function () {
    if (document.hidden) return;
    sl[i].classList.remove('on'); i = (i + 1) % sl.length; prep(sl[i]); sl[i].classList.add('on'); prep(sl[(i + 1) % sl.length]);
    if (cap) cap.textContent = sl[i].getAttribute('data-cap');
  }, 7000);
})();
