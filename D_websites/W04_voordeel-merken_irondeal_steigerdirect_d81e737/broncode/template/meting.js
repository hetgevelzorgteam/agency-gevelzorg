// Advertentiemeting. Zonder toestemming wordt niets van Google geladen of verstuurd.
// Dit bestand staat alleen op een merksite als in template/meting.mjs een Ads-ID en minstens één label staat.
(function () {
  var bron = document.getElementById("meting-config");
  if (!bron) return;
  var cfg = JSON.parse(bron.textContent);
  var SLEUTEL = "toestemming:v1";
  var HALF_JAAR = 180 * 86400000;
  var akkoord = false, gekozen = false, geladen = false, paneel = null;
  var gemeld = {};

  try {
    var bewaard = JSON.parse(localStorage.getItem(SLEUTEL));
    if (bewaard && Date.now() - bewaard.op < HALF_JAAR) { gekozen = true; akkoord = bewaard.advertenties === true; }
  } catch (e) { /* onleesbare voorkeur telt als geen toestemming */ }

  function gtag() { window.dataLayer.push(arguments); }
  function laad() {
    if (geladen) return;
    geladen = true;
    window.dataLayer = window.dataLayer || [];
    gtag("consent", "default", { analytics_storage: "denied", ad_storage: "denied", ad_user_data: "denied", ad_personalization: "denied" });
    gtag("consent", "update", { ad_storage: "granted", ad_user_data: "granted" });
    gtag("set", { allow_ad_personalization_signals: false, allow_enhanced_conversions: false });
    gtag("js", new Date());
    gtag("config", cfg.ads, { send_page_view: false });
    var s = document.createElement("script");
    s.async = true;
    s.src = "https://www.googletagmanager.com/gtag/js?id=" + encodeURIComponent(cfg.ads);
    document.head.appendChild(s);
  }
  function conversie(soort, extra) {
    if (!akkoord || !cfg[soort]) return;
    var gegevens = { send_to: cfg.ads + "/" + cfg[soort] };
    if (extra) gegevens.transaction_id = extra;
    gtag("event", "conversion", gegevens);
  }

  function wis() {
    var delen = location.hostname.split(".");
    document.cookie.split(";").forEach(function (c) {
      var naam = c.split("=")[0].trim();
      if (!/^_gc(l|k)/.test(naam)) return;
      document.cookie = naam + "=;Max-Age=0;path=/";
      for (var i = 0; i < delen.length - 1; i++) document.cookie = naam + "=;Max-Age=0;path=/;domain=." + delen.slice(i).join(".");
    });
  }
  function kies(ja) {
    var wasGeladen = geladen;
    akkoord = ja; gekozen = true;
    try { localStorage.setItem(SLEUTEL, JSON.stringify({ advertenties: ja, op: Date.now() })); } catch (e) { /* keuze geldt dan alleen op deze pagina */ }
    sluit();
    if (ja) { if (wasGeladen) gtag("consent", "update", { ad_storage: "granted", ad_user_data: "granted" }); else laad(); return; }
    if (wasGeladen) { gtag("consent", "update", { ad_storage: "denied", ad_user_data: "denied" }); wis(); location.reload(); }
    else wis();
  }

  function sluit() { if (paneel) { paneel.remove(); paneel = null; } }
  function toon() {
    if (paneel) return;
    paneel = document.createElement("section");
    paneel.className = "toestemming";
    paneel.setAttribute("role", "dialog");
    paneel.setAttribute("aria-labelledby", "toestemming-titel");
    paneel.innerHTML = '<h2 id="toestemming-titel">Mogen we advertenties meten?</h2>' +
      "<p>Met uw toestemming gebruiken we cookies van Google om te zien of een advertentie tot een aanvraag, telefoontje of WhatsAppbericht leidt. Zonder toestemming laden we niets van Google. <a href=\"/privacy\">Lees meer</a></p>" +
      '<div class="toestemming-knoppen"><button type="button" class="button secondary" data-keuze="nee">Weigeren</button><button type="button" class="button secondary" data-keuze="ja">Toestaan</button></div>';
    paneel.addEventListener("click", function (e) {
      var k = e.target.getAttribute("data-keuze");
      if (k) kies(k === "ja");
    });
    document.body.appendChild(paneel);
  }

  if (akkoord) laad();
  if (!gekozen) toon();

  document.addEventListener("click", function (e) {
    if (!e.target.closest) return;
    if (e.target.closest("[data-cookievoorkeuren]")) { toon(); return; }
    var link = e.target.closest("a[href]");
    if (!link) return;
    var href = link.getAttribute("href");
    if (href.indexOf("tel:") === 0) conversie("bellen");
    else if (/^https:\/\/(wa\.me|api\.whatsapp\.com)\//.test(href)) conversie("whatsapp");
  });
  window.addEventListener("aanvraag:verzonden", function (e) {
    var id = e.detail.id;
    if (gemeld[id]) return;
    gemeld[id] = true;
    conversie("formulier", id);
  });
})();
