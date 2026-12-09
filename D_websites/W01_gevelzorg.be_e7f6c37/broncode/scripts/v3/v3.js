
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
