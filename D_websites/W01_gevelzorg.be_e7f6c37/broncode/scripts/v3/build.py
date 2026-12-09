# Bouwt de vernieuwde particuliere site (november 2026).
# Leest de huidige pages.json (branch fotos-diensten), vervangt home/kop/voet, voegt SEO-pagina's toe
# en schrijft pages.json (met gedeelde delen) + een statische preview.
import json, re, math, html, sys, os, shutil
sys.path.insert(0, os.path.dirname(__file__))
from data import COMBO, REGIONS, CITIES
from data3 import PACKAGES, COMBO_UPDATE, TYPES, ARTICLES
import scenes as SC
COMBO.extend(PACKAGES)
for _c in COMBO:
    _c.update(COMBO_UPDATE.get(_c["slug"], {}))
    _c.setdefault("h1", _c["name"]); _c.setdefault("short", _c["name"]); _c.setdefault("incl", None); _c.setdefault("scene", None)
_g = next(c for c in COMBO if c["slug"] == "gevelrenovatie")
_g.update(name="Gevelrenovatie", h1="Gevelrenovatie", short="Renovatie", lower="een gevelrenovatie",
          lead="Kies het renovatiepakket dat bij uw woning past: isolerend, karaktervol, met authentieke kalei of met een nieuw coatingsysteem. Eén ploeg, één planning en één vaste offerte.")
_ORDER = ['gevelrenovatie', 'isolerende-gevelrenovatie', 'karaktervolle-gevelrenovatie', 'kalei', 'gevelcoating', 'steenstrips', 'gevel-schilderen', 'gevelreiniging', 'dakreiniging']
PKG = ['isolerende-gevelrenovatie', 'karaktervolle-gevelrenovatie', 'kalei', 'gevelcoating']
COMBO.sort(key=lambda c: _ORDER.index(c['slug']))
PRO = 'https://www.gevelzorg-b2b.com'
import iso
from iso import DEFS

REPO = "/home/user/gevelzorg"
SRC = json.load(open("/home/user/v3/orig-pages.json"))
if "_parts" in SRC:
    raise SystemExit("pages.json is al omgezet; start van de originele versie (git show fotos-diensten:src/design/pages.json)")
E = html.escape
SITE = "https://www.gevelzorg.be"

ARROW = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>'
PIN = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z"/><circle cx="12" cy="10" r="3"/></svg>'
TEL = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/></svg>'

home = SRC["/"]["body"]
WA = re.search(r'href="(https://wa\.me/[^"]+)"', home).group(1)
WA_ICO = re.search(r'(<svg class="ico" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2a10.*?</svg>)', home, re.S).group(1)

def section_by_h2(body, h2):
    i = body.find(h2)
    s = body.rfind("<section", 0, i)
    # zoek de bijhorende </section>, rekening houdend met nesting
    depth, k = 0, s
    while True:
        a = body.find("<section", k + 1); b = body.find("</section>", k + 1)
        if a != -1 and a < b: depth += 1; k = a; continue
        if depth == 0: return body[s:b + 10]
        depth -= 1; k = b

# ---------- gedeelde delen ----------
hdr = home[:home.find("</header>") + 9]
hdr = hdr.replace('<a href="/projecten">Realisaties</a>', '<a href="/regios">Regio\'s</a><a href="/projecten">Realisaties</a>')
hdr = hdr.replace('<a href="/werkwijze">Werkwijze</a>', '').replace('<a href="/over-ons">Over ons</a>', '')
hdr = hdr.replace('<button class="menu-btn"', '<a class="m-dienst" href="/diensten">Diensten</a><button class="menu-btn"', 1)
assert 'class="m-dienst"' in hdr
hdr = hdr.replace('<a href="/voor-wie">Syndici & bedrijven</a>', f'<a class="nav-pro" href="{PRO}">Syndici & bedrijven <span>Pro</span></a>')
assert 'nav-pro' in hdr
_cby = {c["slug"]: c for c in COMBO}
_PK_IMG = {"isolerende-gevelrenovatie": "diensten-steenstrips-gevelisolatie-eboard-borgloon-640", "karaktervolle-gevelrenovatie": "mq-album-herenhuis-boogramen",
           "kalei": "mq-kalei-na-voorgevel", "gevelcoating": "mq-album-villa-na"}
_PK_TXT = {"isolerende-gevelrenovatie": "Isolatie, steenstrips of voorzetgevel, nieuwe ramen en deuren.",
           "karaktervolle-gevelrenovatie": "Oude voegen eruit, reinigen of stralen, herstel, nieuw voegwerk en impregnatie.",
           "kalei": "Minerale kalei met de hand opgebracht, voor een tijdloze landelijke look.",
           "gevelcoating": "Herstel, grondlaag en een nieuw coatingsysteem in de kleur van uw keuze."}
_mega_top = ('<div class="mega-pk"><div class="mega-pk-head"><p class="mega-cat"><a href="/gevelrenovatie">Renovatiepakketten</a></p><p>Eén project, één ploeg, één vaste offerte. Kies het pakket dat bij uw woning past.</p>'
             '<a class="mega-types" href="/woningtypes">Advies per type woning →</a></div><div class="mega-pk-cards">' +
             "".join(f'<a class="mega-card" href="/{p}"><img src="/img/{_PK_IMG[p]}.webp" alt="" width="240" height="160" loading="lazy" decoding="async"><b>{E(_cby[p]["h1"])}</b><small>{E(_PK_TXT[p])}</small></a>' for p in PKG) + '</div></div>')
_CAT_IMG = {"#reiniging-behandeling": ("mq-album-reinigen-na", "Vuil, mos en aanslag eraf, zonder de steen te beschadigen."),
            "#renovatie-restauratie": ("mq-album-voegwerk-detail", "Voegen, beton en erkers terug in orde, vakkundig hersteld."),
            "#afwerking-isolatie": ("mq-album-schilderen-na", "Een nieuwe look en een warmere woning in één beweging."),
            "#reiniging-onderhoud": ("mq-dak-hoogtewerker-2", "Dak, oprit en terras weer proper, met de hoogwerker waar nodig.")}
for _a, (_im, _tx) in _CAT_IMG.items():
    _m = re.search(r'<p class="mega-cat"><a href="/diensten' + re.escape(_a) + r'">([^<]+)</a></p>', hdr)
    assert _m, _a
    hdr = hdr.replace(_m.group(0), f'<a class="mega-cat-pic" href="/diensten{_a}"><img src="/img/{_im}.webp" alt="" width="240" height="160" loading="lazy" decoding="async"><span>{_m.group(1)}</span></a><p class="mega-txt">{_tx}</p>', 1)
assert '<div class="mega-cols">' in hdr
hdr = hdr.replace('<div class="mega-cols">', _mega_top + '<div class="mega-cols">', 1)
# Diensten zelf is een link naar de dienstenpagina, het pijltje (of hover) opent het menu
_m = re.search(r'<button class="dd-btn" type="button" aria-expanded="false" aria-controls="mega">Diensten\s*(<svg.*?</svg>)\s*</button>', hdr, re.S)
assert _m
hdr = hdr.replace(_m.group(0), f'<a class="dd-link" href="/diensten">Diensten</a><button class="dd-btn" type="button" aria-expanded="false" aria-controls="mega" aria-label="Menu met alle diensten openen">{_m.group(1)}</button>', 1)
hdr = re.sub(r'(<header class="top">)', DEFS + r'\1', hdr, count=1)
util = (f'<div class="util"><div class="wrap"><span class="util-l"><b>Gratis plaatsbezoek</b> · Eigen vakmensen · Antwoord binnen 1 werkdag</span>'
        f'<span class="util-r"><a class="util-pro" href="{PRO}">Syndicus, VME of bedrijf? Naar GevelZorg Pro →</a><a href="tel:+32470987076">{TEL} 0470 98 70 76</a><a href="{WA}" target="_blank" rel="noopener">{WA_ICO} Stuur een foto</a></span></div></div>\n')
hdr = hdr.replace('<header class="top">', util + '<header class="top">', 1)

tail = home[home.find("</main>") + 7:]
tail = tail.replace('<li><a href="/voor-wie">Syndici & bedrijven</a></li>', f'<li><a href="{PRO}">Prijslijst voor professionals</a></li>')
tail = re.sub(r'<script type="application/ld\+json">.*?</script>', '', tail, flags=re.S)
city_by = {c[1]: c for c in CITIES}
foot_cities = "".join(f'<li><a href="/regios/{s}">{city_by[s][0]}</a></li>' for s in ["gent", "aalst", "sint-niklaas", "antwerpen", "brussel", "brugge", "kortrijk", "oostende", "knokke-heist"])
tail = re.sub(r'(<h3><a href="/regios">Werkgebied</a></h3><ul>).*?(</ul>)', lambda m: m.group(1) + foot_cities + '<li><a href="/regios">Alle steden en gemeenten</a></li>' + m.group(2), tail, flags=re.S)
tail = re.sub(r'(<h3>Diensten</h3><ul>).*?(</ul>)', lambda m: m.group(1) + "".join(f'<li><a href="/{c["slug"]}">{c["name"]}</a></li>' for c in COMBO) + '<li><a href="/diensten">Alle diensten</a></li>' + m.group(2), tail, flags=re.S)

kalei = SRC["/diensten/kalei"]["body"]
FORM = kalei[kalei.find("<form"):kalei.find("</form>") + 7]
FORM = FORM.replace("Femke belt u binnen 1 werkdag terug", "We bellen u binnen 1 werkdag terug")
FORM = FORM.replace('data-service="kalei"', 'data-service="{{SVC}}"').replace('value="kalei-coating" checked>', 'value="kalei-coating">')
assert "{{SVC}}" in FORM and " checked>" not in FORM

def form(svc="", werk="", compact=True, title=None):
    f = FORM.replace("{{SVC}}", svc)
    if not svc: f = f.replace(' data-service=""', '')
    if werk: f = f.replace(f'value="{werk}">', f'value="{werk}" checked>', 1)
    if not compact: f = f.replace('class="msf compact"', 'class="msf"')
    if title: f = f.replace("<h2>Gratis plaatsbezoek aanvragen</h2>", f"<h2>{title}</h2>")
    return f

PARTS = {"header": hdr, "footer": tail, "scenes": SC.all_svgs()}
def tok_form(svc="", werk="", title=""):
    return "{{FORM|%s|%s|%s}}" % (svc, werk, title)

def expand(body):
    body = body.replace("{{HEADER}}", PARTS["header"]).replace("{{FOOTER}}", PARTS["footer"])
    body = re.sub(r"\{\{SCENE\|([a-z]+)\}\}", lambda m: PARTS["scenes"][m.group(1)], body)
    return re.sub(r"\{\{FORM\|([^|]*)\|([^|]*)\|([^}]*)\}\}", lambda m: form(m.group(1), m.group(2), title=m.group(3) or None), body)

# ---------- bouwstenen ----------
import glob as _g
def _big(n):
    fs = sorted(_g.glob(f"{REPO}/public/img/{n}-*.webp"), key=lambda f: int(f.rsplit("-", 1)[1][:-5]))
    fs = [f for f in fs if int(f.rsplit("-", 1)[1][:-5]) <= 1200] or fs
    return "/img/" + os.path.basename(fs[-1])
def bg_of(c): return _big(c["img"])
CITY_BG = {"gent": _big("eigen-herenwoning-gevel"), "ovl": _big("eigen-woning-tuinzijde"), "antw": _big("eigen-zijgevel-na"), "bru": _big("eigen-herenwoning-gevel"), "kust": "/img/kust-villa-steiger-1200.webp", "wvl": _big("eigen-rode-baksteenwoning")}
def eyebrow(t): return f'<p class="eyebrow">{t}</p>'
def crumbs(items):
    h = " / ".join(f'<a href="{u}">{E(t)}</a>' if u else f'<span aria-current="page">{E(t)}</span>' for t, u in items)
    return f'<nav class="crumbs" aria-label="Kruimelpad">{h}</nav>'
def ld(obj): return '<script type="application/ld+json">' + json.dumps(obj, ensure_ascii=False) + '</script>'
def ld_crumbs(items):
    return {"@type": "BreadcrumbList", "itemListElement": [{"@type": "ListItem", "position": i + 1, "name": t, "item": SITE + (u or "")} for i, (t, u) in enumerate(items) if u is not None]}
def ld_faq(faq):
    return {"@type": "FAQPage", "mainEntity": [{"@type": "Question", "name": q, "acceptedAnswer": {"@type": "Answer", "text": a}} for q, a in faq]}
ORG = {"@type": "HomeAndConstructionBusiness", "@id": SITE + "/#bedrijf", "name": "GevelZorg", "url": SITE, "telephone": "+32470987076", "vatID": "BE0799832009"}

MQ = ["album-hoeve-tuinzijde", "kalei-na-voorgevel", "album-ploeg-hoogwerker", "album-herenhuis-boogramen", "album-schilderen-na", "ploeg-steiger", "album-moderne-villa-licht", "album-werf-doek", "album-wit-kader", "herenwoning-gevel", "album-villa-na", "album-landelijke-woning",
      "album-steiger-puntgevel", "album-glaspartij", "album-reinigen-na", "kustvilla-steiger", "album-witte-villa", "album-sierbanden-detail", "album-bungalow-na2", "hoeve-renovatie", "album-veranda-woning", "album-pastorij-stijl", "album-steiger-nieuwbouw", "album-hoeve-landelijk"]
MQ_ALT = {"album-hoeve-tuinzijde": "Hoeve aan de tuinzijde na de gevelwerken", "kalei-na-voorgevel": "Voorgevel na het kaleien", "album-ploeg-hoogwerker": "Onze ploeg aan het werk met de hoogwerker",
 "album-herenhuis-boogramen": "Herenhuis met boogramen na de renovatie", "album-schilderen-na": "Gevel na het schilderen", "ploeg-steiger": "Onze ploeg op de steiger",
 "album-moderne-villa-licht": "Moderne villa met lichte gevel", "album-werf-doek": "Werf met afgeschermde stelling", "album-wit-kader": "Witte gevel met strakke kaders",
 "herenwoning-gevel": "Gevel van een herenwoning", "album-villa-na": "Villa na de gevelwerken", "album-landelijke-woning": "Landelijke woning na de werken",
 "album-steiger-puntgevel": "Steiger tegen een puntgevel", "album-glaspartij": "Woning met grote glaspartij", "album-reinigen-na": "Gevel na het reinigen",
 "kustvilla-steiger": "Villa aan de kust in de steigers", "album-witte-villa": "Witte villa na de gevelwerken", "album-sierbanden-detail": "Detail van sierbanden in de gevel",
 "album-bungalow-na2": "Bungalow na de gevelwerken", "hoeve-renovatie": "Hoeve tijdens de renovatie", "album-veranda-woning": "Woning met veranda na de werken",
 "album-pastorij-stijl": "Woning in pastorijstijl", "album-steiger-nieuwbouw": "Steiger aan een nieuwbouwwoning", "album-hoeve-landelijk": "Landelijke hoeve na de werken"}
def marquee(title=True):
    a, b = MQ[:12], MQ[12:]
    def row(lst, cls):
        imgs = "".join(f'<img src="/img/mq-{n}.webp" width="480" height="320" alt="{E(MQ_ALT[n])}" loading="lazy" decoding="async">' for n in lst)
        dup = "".join(f'<img src="/img/mq-{n}.webp" width="480" height="320" alt="" loading="lazy" decoding="async">' for n in lst)
        return f'<div class="mq-row {cls}"><div class="mq-track">{imgs}<span class="mq-dup" aria-hidden="true">{dup}</span></div></div>'
    head = ('<div class="wrap mq-head"><div>' + eyebrow("Eigen werven") + '<h2>Geen beeldbank. Dit zijn onze ploegen en onze gevels.</h2></div>'
            '<a class="link-arrow light" href="/projecten">Bekijk realisaties ' + ARROW + '</a></div>') if title else ""
    return f'<section class="mq" aria-label="Foto\'s van eigen werven">{head}{row(a, "mq-a")}{row(b, "mq-b")}</section>'

SW = [("Rode baksteen, gereinigd", "#b0553a", "#8a3f29", "1", "reinigen", "gevelreiniging", "Gevelreiniging"),
      ("Witte kalei", "#f1ede5", "#d9d2c5", ".3", "kalei-coating", "kalei", "Kalei"),
      ("Zandkleurige kalei", "#e2d2b5", "#c5b293", ".3", "kalei-coating", "kalei", "Kalei"),
      ("Lichtgrijze gevelcoating", "#cfd1d0", "#aeb1b1", "0", "kalei-coating", "gevelcoating", "Gevelcoating"),
      ("Antraciet gevelverf", "#50565d", "#3b4046", "0", "kalei-coating", "gevel-schilderen", "Gevel schilderen"),
      ("Steenstrips, grijsbruin", "#8a7a6a", "#6c5f52", "1", "isolatie", "steenstrips", "Gevelisolatie met steenstrips")]
def configurator():
    sw = "".join(f'<button type="button" class="sw{" on" if i == 0 else ""}" data-fl="{fl}" data-fr="{fr}" data-jo="{jo}" data-werk="{w}" data-href="/{u}" data-name="{E(n)}" aria-pressed="{"true" if i == 0 else "false"}"><i style="background:{fl}"></i><span>{E(t)}</span></button>'
                 for i, (t, fl, fr, jo, w, u, n) in enumerate(SW))
    return ('<section class="cfg studio"><div class="wrap cfg-wrap"><div class="cfg-txt">' + eyebrow("Speel met uw gevel") +
            '<h2>Hoe ziet uw woning eruit in een nieuwe jas?</h2><p class="lead">Klik op een afwerking en zie meteen het verschil. Op het plaatsbezoek bekijken we kleur, structuur en een proefvlak op uw eigen gevel.</p>'
            f'<div class="sws" role="group" aria-label="Kies een afwerking">{sw}</div>'
            '<p class="cfg-out" aria-live="polite">Gekozen: <b>Rode baksteen, gereinigd</b>. Dat doen we met <a href="/gevelreiniging">gevelreiniging</a>.</p>'
            '<a class="btn btn-primary btn-lg cfg-go" href="#aanvraag" data-werk="reinigen">Plaatsbezoek aanvragen met deze keuze ' + ARROW + '</a>'
            '<p class="small muted">Illustratie. Kleuren op een scherm wijken altijd wat af van de werkelijkheid.</p></div>'
            f'<div class="cfg-art" style="--fl:#b0553a;--fr:#8a3f29;--jo:1">{iso.house("cfg")}</div></div></section>')

def svc_cards(items, cls="svc3d-grid"):
    out = []
    for name, href, ico, txt in items:
        out.append(f'<a class="card svc3d rv" href="{href}">{iso.icon(ico)}<div class="body"><h3>{E(name)}</h3><p>{E(txt)}</p><span class="more">Meer info {ARROW}</span></div></a>')
    return f'<div class="{cls}">' + "".join(out) + '</div>'

def steps3():
    return ('<ol class="how-steps">'
            f'<li class="rv"><span class="how-n">1</span><div class="how-ic">{iso.icon("kit")}</div><h3>Aanvraag in 1 minuut</h3><p>Via het formulier, telefonisch of met een foto via WhatsApp.</p></li>'
            f'<li class="rv"><span class="how-n">2</span><div class="how-ic">{iso.icon("voegwerk")}</div><h3>Gratis plaatsbezoek</h3><p>We bekijken uw gevel ter plaatse en adviseren eerlijk wat nodig is, en wat niet.</p></li>'
            f'<li class="rv"><span class="how-n">3</span><div class="how-ic">{iso.icon("coating")}</div><h3>Vaste offerte en uitvoering</h3><p>U weet vooraf waar u aan toe bent. Onze eigen ploeg voert uit en controleert samen met u.</p></li></ol>')

def numbers():
    return ('<section class="numbers"><div class="wrap">'
            '<div class="rv"><b>€ 0</b><span>voor het plaatsbezoek en de offerte</span></div>'
            '<div class="rv"><b>1 <small>werkdag</small></b><span>en u krijgt antwoord op uw aanvraag</span></div>'
            '<div class="rv"><b>6<small>%</small></b><span>btw bij renovatie van woningen ouder dan 10 jaar</span></div>'
            '<div class="rv"><b data-count="5">5</b><span>regio\'s waar we actief zijn, van de kust tot Brussel</span></div></div></section>')

def pro_band():
    return (f'<section class="pro-band"><div class="wrap pro-in"><div>{eyebrow("Voor syndici, VME\'s en bedrijven")}<h2>Beheert u een appartementsgebouw of bedrijfspand?</h2>'
            '<p>Voor professionele opdrachtgevers hebben we een aparte site met eenheidsprijzen per post, een prijscalculator en offertes per geveldeel.</p></div>'
            f'<a class="btn btn-primary btn-lg" href="{PRO}">Naar GevelZorg Pro {ARROW}</a></div></section>')

def cta_band(title="Benieuwd wat uw gevel nodig heeft?"):
    return (f'<section class="pt0"><div class="wrap"><div class="cta-band x-cta"><div><h2>{title}</h2><p>Vraag een gratis plaatsbezoek aan of stuur een foto van uw gevel via WhatsApp. U krijgt binnen 1 werkdag antwoord.</p></div>'
            f'<div class="btns"><a class="btn btn-primary btn-lg" href="#aanvraag">Gratis plaatsbezoek aanvragen</a>'
            f'<a class="btn btn-line-light btn-lg" href="{WA}" target="_blank" rel="noopener">{WA_ICO} Stuur een foto</a>'
            f'<a class="tel-light" href="tel:+32470987076">{TEL} Of bel 0470 98 70 76</a></div></div></div></section>')


# ---------- ronde 3: fotoalbum, scènes, pakketten ----------
from PIL import Image as _Im
_DIM = {}
def adim(k):
    if k not in _DIM: _DIM[k] = _Im.open(f"{REPO}/public/img/album-{k}-1200.webp").size
    return _DIM[k]
def apic(k, alt, sizes="(max-width:700px) 100vw, 33vw", lazy=True, cls=""):
    w, h = adim(k)
    return (f'<img{" class=" + chr(34) + cls + chr(34) if cls else ""} src="/img/album-{k}-1200.webp" srcset="/img/album-{k}-640.webp 640w, /img/album-{k}-1200.webp {w}w" sizes="{sizes}" '
            f'width="{w}" height="{h}" alt="{E(alt)}"{" loading=" + chr(34) + "lazy" + chr(34) if lazy else ""} decoding="async">')
# voor/na-reeksen uit het fotoalbum: (eerste foto, label, na-foto, titel, onderschrift)
PAIRS = [("schilderen-voor", "Voor", "schilderen-na", "Rode baksteen wordt een strakke witte gevel", "Gevel schilderen · achtergevel en aanbouw"),
         ("reinigen-tijdens", "Tijdens", "reinigen-na", "Garagewoning opnieuw fris", "Gevelreiniging met eigen reinigingswagen"),
         ("villa-voor", "Tijdens", "villa-na", "Moderne villa in het wit", "Steiger tijdens de werken, daarna het resultaat"),
         ("witte-woning-voor", "Tijdens", "witte-woning-na", "Halfopen woning in een nieuwe witte jas", "Van steiger tot oplevering"),
         ("bungalow-voor", "Tijdens", "bungalow-na", "Bungalow in een nieuwe grijze tint", "Rondom afgewerkt, ook de zijgevels"),
         ("puntgevel-voor", "Tijdens", "puntgevel-na", "Puntgevel netjes afgewerkt", "Steiger rond de puntgevel, daarna klaar"),
         ("zijgevel-afgeplakt", "Tijdens", "zijgevel-na", "Zijgevel afgeplakt en afgewerkt", "Ramen en dakrand eerst beschermd"),
         ("p112", "Voor", "p113", "Rijwoning van grijs naar strak wit", "Voorgevel in een nieuwe lichte afwerking")]
def pair_fig(p):
    a, la, b, t, cap = p
    sz = "(max-width:620px) 50vw, 18vw"
    return (f'<figure class="pair rv"><div class="pair-imgs"><div><span class="lbl">{la}</span>{apic(a, la + ": " + t, sz)}</div>'
            f'<div><span class="lbl na">Na</span>{apic(b, "Na: " + t, sz)}</div></div><figcaption><b>{E(t)}</b><span>{E(cap)}</span></figcaption></figure>')
PAIR_FOR = {"gevelreiniging": [1, 5, 2], "karaktervolle-gevelrenovatie": [1, 5, 4], "dakreiniging": [1, 2, 3], "gevel-schilderen": [0, 7, 6], "gevelcoating": [7, 4, 2],
            "kalei": [7, 3, 0], "isolerende-gevelrenovatie": [2, 3, 4], "steenstrips": [2, 3, 4], "gevelrenovatie": [0, 1, 2]}
def pairs_section(n=6, alt=False, title="Het verschil ziet u meteen.", c=None):
    lst = [PAIRS[i] for i in PAIR_FOR[c["slug"]]] if c else PAIRS[:n]
    return (f'<section{" class=" + chr(34) + "alt" + chr(34) if alt else ""}><div class="wrap"><div class="head-row"><div class="section-head">{eyebrow("Uit ons fotoalbum")}<h2>{title}</h2>'
            '<p>Echte werven van GevelZorg: de steiger, de ploeg en het resultaat.</p></div>'
            f'<a class="link-arrow" href="/projecten">Alle realisaties {ARROW}</a></div><div class="grid g3 pairs-home swipe">' + "".join(pair_fig(p) for p in lst) + '</div></div></section>')
GAL = [("hoeve-tuinzijde", "Landelijke woning met pannendak en veranda"), ("herenhuis-boogramen", "Baksteenwoning met boogramen"), ("moderne-villa-licht", "Moderne villa in lichte steen"),
       ("ploeg-hoogwerker", "Onze ploeg aan het werk met de hoogwerker"), ("wit-kader", "Baksteen met witte omkadering"), ("landelijke-woning", "Landelijke woning in oude steen"),
       ("schilderen-na", "Witte achtergevel na het schilderen"), ("werf-doek", "Werf met het GevelZorg-doek"), ("veranda-woning", "Woning met veranda, tuinzijde"),
       ("glaspartij", "Woning met grote glaspartij"), ("sierbanden-detail", "Detail van sierbanden in gele steen"), ("witte-villa", "Witte villa, straatzijde"),
       ("pastorij-stijl", "Woning in pastorijstijl"), ("steiger-puntgevel", "Steiger rond een puntgevel"), ("voegwerk-detail", "Detail van metselwerk en voegen"),
       ("hoeve-landelijk", "Hoeve met oranje pannen"), ("dubbele-garage", "Puntgevel met dubbele garage"), ("zonnepanelen-woning", "Woning met lichte gevelsteen")]
def gallery(items=GAL, title="Een greep uit ons fotoalbum.", sub="Particuliere woningen waar onze ploeg aan de slag ging. Huisnummers en nummerplaten laten we bewust weg."):
    figs = "".join(f'<figure class="gal-i rv">{apic(k, a, "(max-width:700px) 50vw, 25vw")}<figcaption>{E(a)}</figcaption></figure>' for k, a in items)
    return f'<section class="gal-s"><div class="wrap"><div class="section-head">{eyebrow("Fotoalbum")}<h2>{title}</h2><p class="lead">{sub}</p></div><div class="gal">{figs}</div></div></section>'

# ---------- volledig fotoalbum (alle bruikbare particuliere foto's) ----------
ALB = json.load(open("/home/user/v3/album.json"))
ALB["145"]["grp"] = "09-grijze-woning-steiger-en-na"
ALB["139"]["grp"] = "30-losse-woningen"
PROJ_T = {"01": "Halfopen woning in het wit", "02": "Garagewoning gereinigd", "03": "Gele stadswoning", "04": "Puntgevel", "05": "Moderne witte villa",
          "06": "Zijgevel afgeplakt en afgewerkt", "07": "Witte bungalow, tuinzijde", "08": "Rijwoning van grijs naar wit", "09": "Bungalow in een grijze tint",
          "10": "Rode baksteenwoning", "11": "Witte achtergevel", "12": "Baksteen met witte omkadering", "13": "Art-decostadswoning", "14": "Rode rijwoning met sierbanden",
          "15": "Moderne villa met zwembad", "16": "Baksteenwoning met boogramen", "17": "Moderne woning met veranda", "18": "Rijwoning, tuinzijde",
          "19": "Bungalow in grijze steen", "20": "Landelijke hoeve", "21": "Nieuwe zijgevel in baksteen", "23": "Woning met veranda", "24": "Woning met tuin en oprit", "30": "Losse realisaties"}
PROJ = {}
for _n, _v in sorted(ALB.items(), key=lambda kv: (kv[1]["grp"], kv[0])):
    PROJ.setdefault(_v["grp"][:2], []).append(_n)
ALL_P = sorted(ALB)
def ppic(n, sizes="(max-width:700px) 50vw, 25vw"):
    v = ALB[n]; t = PROJ_T[v["grp"][:2]]
    return (f'<img src="/img/album-p{n}-1200.webp" srcset="/img/album-p{n}-640.webp 640w, /img/album-p{n}-1200.webp {v["w"]}w" sizes="{sizes}" width="{v["w"]}" height="{v["h"]}" '
            f'alt="{E(t)}, realisatie van GevelZorg" loading="lazy" decoding="async">')
def pgallery(ids, title, sub, eb="Fotoalbum", alt=False, more=True):
    figs = "".join(f'<figure class="gal-i rv">{ppic(n)}<figcaption>{E(PROJ_T[ALB[n]["grp"][:2]])}</figcaption></figure>' for n in ids)
    lnk = f'<p class="mt"><a class="link-arrow" href="/projecten#album">Het volledige fotoalbum bekijken {ARROW}</a></p>' if more else ""
    return f'<section class="gal-s{" alt" if alt else ""}"><div class="wrap"><div class="section-head">{eyebrow(eb)}<h2>{title}</h2><p class="lead">{sub}</p></div><div class="gal">{figs}</div>{lnk}</div></section>'
def rot(seed, n=8):
    k = (seed * 7) % len(ALL_P)
    return [ALL_P[(k + i * 13) % len(ALL_P)] for i in range(n)]
def album_projects():
    out = []
    for g, ids in PROJ.items():
        t = PROJ_T[g]
        strip = "".join(f'<figure>{ppic(n, "(max-width:700px) 70vw, 30vw")}</figure>' for n in ids)
        out.append(f'<div class="proj rv"><div class="proj-h"><h3>{E(t)}</h3><span>{len(ids)} foto{"s" if len(ids) > 1 else ""}</span></div><div class="proj-strip">{strip}</div></div>')
    return ('<section class="alt" id="album"><div class="wrap"><div class="section-head">' + eyebrow("Volledig fotoalbum") +
            f'<h2>{len(ALB)} foto\'s van onze werven bij particulieren.</h2><p class="lead">Per project: de steiger, de ploeg aan het werk en het resultaat. Huisnummers en nummerplaten maken we onherkenbaar.</p></div>'
            + "".join(out) + '</div></section>')

SCENE_TXT = {"isolatie": ("Zo wordt uw woning warm en stil", "Volg de werf stap voor stap: van koude gevel tot nieuwe steenstrips en nieuwe ramen."),
             "karakter": ("Zo krijgt uw gevel zijn karakter terug", "Oude voegen eruit, steen gereinigd, herstellingen, nieuw voegwerk en een beschermende impregnatie."),
             "kalei": ("Zo komt authentieke kalei op uw gevel", "Voorbereiden, beschermen en de kalei in lagen opbrengen, met de borstel en met de hand."),
             "coating": ("Zo komt een nieuw coatingsysteem op uw gevel", "Herstellen, grondlaag en twee lagen coating. Klik op een kleur om ze te proberen."),
             "reiniging": ("Zo wordt uw gevel weer proper", "Eerst een proefvlak, dan beschermen, reinigen en spoelen. Steen en voeg blijven gespaard."),
             "dak": ("Zo wordt uw dak gereinigd", "Mos en aanslag eraf, zacht spoelen en een behandeling die nieuwe aangroei afremt.")}
def scene_block(c, h3=None, sub=None, extra="", zero="Vandaag"):
    k = c["scene"]
    t, s = SCENE_TXT[k]
    lis = "".join(f'<li><button type="button"><b>{i + 1}</b><span>{E(a)}</span><small>{E(b)}</small></button></li>' for i, (a, b) in enumerate(c["steps"][:4]))
    return (f'<div class="scene sc-{k}" data-stage="0" data-zero="{zero}"><div class="scene-art">{{{{SCENE|{k}}}}}<span class="scene-badge" aria-live="polite">{zero}</span></div>'
            f'<div class="scene-side"><h3>{E(h3 or t)}</h3><p class="sub">{E(sub or s)}</p><ol class="scene-steps">{lis}</ol>{extra}</div></div>')
def scene_section(c, alt=True, head=None):
    head = head or f"Zo pakken we {c['lower']} aan"
    return (f'<section class="{"alt " if alt else ""}scene-s"><div class="wrap"><div class="section-head">{eyebrow("Live werkwijze")}<h2>{E(head)}</h2>'
            '<p class="lead">De animatie speelt de werf stap voor stap af. Klik op een stap om ze zelf te bekijken.</p></div>' + scene_block(c) +
            f'<p class="mt"><a class="link-arrow" href="{c["page"]}">Uitgebreide uitleg over {E(c["lower"])} {ARROW}</a></p></div></section>')
def incl_section(c):
    if not c.get("incl"): return ""
    li = "".join(f"<li>{E(x)}</li>" for x in c["incl"])
    return (f'<section><div class="wrap split-2"><div class="rv">{eyebrow("Wat zit erin")}<h2>Dit zit in {E(c["lower"])}</h2><p class="lead">{E(c["lead"])}</p></div>'
            f'<div class="rv"><div class="sign-box"><ul class="checks">{li}</ul><a class="btn btn-primary" href="#aanvraag">Gratis plaatsbezoek aanvragen {ARROW}</a></div></div></div></section>')
def pkg_tabs(city=None):
    cs = [next(c for c in COMBO if c["slug"] == s) for s in PKG]
    uid = "pk" + (city[1] if city else "")
    tabs = "".join(f'<button type="button" role="tab" id="{uid}-t{i}" aria-controls="{uid}-p{i}" aria-selected="{"true" if i == 0 else "false"}"><i>{i + 1}</i>{E(c["short"])}</button>' for i, c in enumerate(cs))
    panels = ""
    for i, c in enumerate(cs):
        href = f'/{c["slug"]}/{city[1]}' if city else f'/{c["slug"]}'
        inc = '<ul class="pk-incl">' + "".join(f"<li>{E(x)}</li>" for x in (c["incl"] or [])[:5]) + '</ul>'
        ex = inc + f'<a class="btn btn-primary" href="{href}">{E(c["h1"])}{" in " + E(city[0]) if city else ""} {ARROW}</a>'
        panels += f'<div class="pk-panel" role="tabpanel" id="{uid}-p{i}" aria-labelledby="{uid}-t{i}"{"" if i == 0 else " hidden"}>' + scene_block(c, h3=c["h1"], sub=c["lead"], extra=ex) + '</div>'
    return f'<div class="pk-tabs" role="tablist" aria-label="Renovatiepakketten">{tabs}</div>{panels}'
def pkg_section(city=None, alt=False):
    where = f" in {E(city[0])}" if city else ""
    return (f'<section class="{"alt " if alt else ""}scene-s"{"" if city else " id=" + chr(34) + "pk" + chr(34)}><div class="wrap"><div class="section-head">{eyebrow("Of kies een volledig renovatiepakket")}<h2>Kies hoe uw gevel{where} vernieuwd wordt.</h2>'
            '<p class="lead">Isolerend, karaktervol, met authentieke kalei of met een nieuw coatingsysteem. Elk pakket is één project met één ploeg en één vaste offerte. Bekijk live hoe het verloopt.</p></div>'
            + pkg_tabs(city) + '</div></section>')
def type_links(prefix=None):
    return '<div class="type-grid">' + "".join(f'<a href="{(prefix or "/woningtypes") + "/" + t["slug"]}">{E(t["name"])}<small>{E(t["short"])}</small></a>' for t in TYPES) + '</div>'

def faq_html(faq):
    return '<div class="faq">' + "".join(f'<details><summary>{E(q)}</summary><p>{E(a)}</p></details>' for q, a in faq) + '</div>'

def form_section(svc, werk, h2, intro, title=""):
    return (f'<section class="x-form grid-bg" id="aanvraag-sectie"><div class="wrap form-split"><div class="x-form-txt">{eyebrow("Gratis en vrijblijvend")}<h2>{h2}</h2><p class="lead">{intro}</p>'
            '<ul class="checks"><li>Gratis plaatsbezoek en offerte</li><li>Antwoord binnen 1 werkdag</li><li>Eigen vakmensen, één aanspreekpunt</li><li>BA-verzekerd en VCA-gecertificeerd</li><li>Liever praten? Bel <a href="tel:+32470987076">0470 98 70 76</a></li></ul></div>'
            f'<div id="aanvraag"><div class="form-panel">{tok_form(svc, werk, title)}</div></div></div></section>')

def dist(a, b):
    la1, lo1, la2, lo2 = map(math.radians, (a[4], a[5], b[4], b[5]))
    return 6371 * math.acos(min(1, math.sin(la1) * math.sin(la2) + math.cos(la1) * math.cos(la2) * math.cos(lo1 - lo2)))
def near(c, n=8): return sorted((x for x in CITIES if x[1] != c[1]), key=lambda x: dist(c, x))[:n]

def page(title, desc, body, jsonld=None):
    if jsonld: body += ld({"@context": "https://schema.org", "@graph": jsonld})
    return {"title": title, "description": desc, "body": "{{HEADER}}\n<main id=\"main\">" + body + "</main>{{FOOTER}}"}

PAGES = {}

# ---------- home ----------
ba = section_by_h2(home, "Het verschil ziet u meteen.")
faq_home = section_by_h2(home, "Goed om te weten.")
H_SERV = [(c["name"], "/" + c["slug"], c["icon"], c["lead"]) for c in COMBO]
HERO_SL = [("hoeve-tuinzijde", "Landelijke woning, tuinzijde", "center 55%"), ("ploeg-hoogwerker", "Onze ploeg aan het werk met de hoogwerker", "center 40%"),
           ("villa-na", "Moderne villa na de werken", "center 60%"), ("landelijke-woning", "Landelijke woning in oude steen", "center 55%")]
_sl = "".join((f'<div class="hr-sl on" data-cap="{E(c)}" style="--m:url(/img/hero-{k}-800.webp);--d:url(/img/hero-{k}-1400.webp);background-position:{p}"></div>' if i == 0 else
               f'<div class="hr-sl" data-cap="{E(c)}" data-m="/img/hero-{k}-800.webp" data-d="/img/hero-{k}-1400.webp" style="background-position:{p}"></div>') for i, (k, c, p) in enumerate(HERO_SL))
hero = ('<section class="x-hero dark hero-real"><div class="hr-slides" aria-hidden="true">' + _sl + '</div><div class="wrap x-hero-in"><div class="x-hero-txt">' + eyebrow("Gevelspecialist voor uw woning") +
        '<h1>Uw gevel <span class="rot" aria-hidden="true"><span>gereinigd.</span><span>hervoegd.</span><span>gekaleid.</span><span>geschilderd.</span><span>geïsoleerd.</span></span><span class="sr">gereinigd, hervoegd, gekaleid, geschilderd of geïsoleerd.</span><br><em>Door één vaste ploeg.</em></h1>'
        '<p class="lead">Van een frisse, propere gevel tot een volledig nieuwe look. Eigen vakmensen, een gratis plaatsbezoek en een vaste offerte vooraf.</p>'
        f'<div class="hero-ctas"><a class="btn btn-primary btn-lg" href="#aanvraag">Gratis plaatsbezoek aanvragen {ARROW}</a><a class="btn btn-ghost btn-lg btn-wa" href="{WA}" target="_blank" rel="noopener">{WA_ICO} Stuur een foto</a></div>'
        '<ul class="x-ticks"><li>Gratis plaatsbezoek</li><li>BA-verzekerd en VCA</li><li>Antwoord binnen 1 werkdag</li><li>6% btw bij woningen ouder dan 10 jaar</li></ul></div>'
        f'<div class="hr-card"><div class="hr-card-top"><span class="hr-dot"></span>Live: zo verandert uw gevel</div><div class="x-hero-art">{iso.house("hero")}</div>'
        '<a class="hr-card-go" href="#pk">Bekijk de vier renovatiepakketten →</a></div></div>'
        f'<p class="hr-cap"><span class="hr-cap-l">Echte realisatie</span> <span class="hr-cap-t">{E(HERO_SL[0][1])}</span></p></section>')
GROUPS = [("Oost-Vlaanderen", ["gent", "ovl"]), ("Antwerpen en omgeving", ["antw"]), ("Brussel", ["bru"]), ("De kust, van Knokke tot De Panne", ["kust"]), ("West-Vlaanderen", ["wvl"])]
def reg_block(href):
    return '<div class="reg-grid">' + "".join(
        f'<div class="reg rv{" wide" if i == 0 else ""}"><h3>{E(g)}</h3><div class="chips">' + "".join(f'<a href="{href(c)}">{PIN} {E(c[0])}</a>' for c in CITIES if c[3] in ks) + '</div></div>'
        for i, (g, ks) in enumerate(GROUPS)) + '</div>'
regions_block = reg_block(lambda c: f"/regios/{c[1]}")
OTHER = [c for c in COMBO if c["slug"] not in PKG and c["slug"] != "gevelrenovatie"]
H_OTHER = [(c["name"], "/" + c["slug"], c["icon"], c["lead"]) for c in OTHER]
KB_TEASER = ('<section><div class="wrap"><div class="head-row"><div class="section-head">' + eyebrow("Kennisbank") + '<h2>Eerst wat meer weten?</h2><p>Heldere uitleg over isoleren, voegwerk, kalei, coatings, premies en vergunningen.</p></div>'
             f'<a class="link-arrow" href="/kennisbank">Naar de kennisbank {ARROW}</a></div><div class="kb-grid">' +
             "".join(f'<a class="rv" href="/kennisbank/{a["slug"]}"><b>{E(a["title"])}</b><span>{E(a["intro"][:120].rsplit(" ", 1)[0])}…</span></a>' for a in ARTICLES[:6]) + '</div></div></section>')
TYPES_SEC = ('<section class="alt"><div class="wrap"><div class="section-head">' + eyebrow("Per woningtype") + '<h2>Welke renovatie past bij uw woning?</h2>'
             '<p class="lead">Een rijwoning vraagt iets anders dan een hoeve of een jaren 70-woning. Kies uw type woning en zie welke aanpak wij aanraden.</p></div>' + type_links() + '</div></section>')
SVC_STRIP_LINKS = [("Gevelreiniging", "/gevelreiniging"), ("Gevelrenovatie", "/gevelrenovatie"), ("Kalei", "/kalei"), ("Gevelcoating", "/gevelcoating"),
    ("Steenstrips en isolatie", "/steenstrips"), ("Gevel schilderen", "/gevel-schilderen"), ("Gevel hervoegen", "/diensten/uitslijpen-hervoegen"),
    ("Betonherstel", "/diensten/betonherstel"), ("Impregneren", "/diensten/impregneren-hydrofoberen"), ("Dakreiniging", "/dakreiniging"),
    ("Zandstralen en luchtgommen", "/diensten/zandstralen-luchtgommen")]
SVC_STRIP = ('<section class="svc-strip"><div class="wrap"><div class="section-head">' + eyebrow("Wat we doen") + '<h2>Alle gevelwerken onder één dak.</h2>'
             '<p class="lead">Van één losse behandeling tot een volledige renovatie. Kies wat u nodig hebt.</p></div><div class="svc-chips">'
             + "".join(f'<a href="{h}">{E(n)}<span aria-hidden="true">›</span></a>' for n, h in SVC_STRIP_LINKS)
             + f'<a class="all" href="/diensten">Alle 18 diensten {ARROW}</a></div></div></section>')
body = (hero + numbers() + SVC_STRIP + pkg_section() +
        '<section class="alt"><div class="wrap"><div class="section-head">' + eyebrow("Of één specifieke behandeling") + '<h2>Liever gericht één werk laten doen?</h2><p class="lead">Steenstrips, schilderen, reinigen of het dak. Ook herstellingen zoals voegwerk en betonherstel nemen we mee.</p></div>' + svc_cards(H_OTHER, "svc3d-grid g4") +
        f'<p class="center mt"><a class="link-arrow" href="/diensten">Alle werken en technieken bekijken {ARROW}</a></p></div></section>' +
        marquee() + pairs_section(6) + configurator() + pgallery([ALL_P[(i * 5) % len(ALL_P)] for i in range(24)], "Een greep uit ons fotoalbum.", "Echte particuliere woningen waar onze ploeg aan de slag ging. Huisnummers en nummerplaten maken we onherkenbaar.") +
        '<section class="alt"><div class="wrap"><div class="section-head center">' + eyebrow("Zo werkt het") + '<h2>Van eerste vraag tot eindcontrole.</h2></div>' + steps3() + '</div></section>' +
        form_section("", "", "Klaar voor een gevel die weer als nieuw oogt?", "Beantwoord drie korte vragen. We nemen binnen 1 werkdag contact op om een gratis plaatsbezoek in te plannen.") +
        TYPES_SEC +
        '<section><div class="wrap"><div class="section-head">' + eyebrow("Werkgebied") + '<h2>Hier zijn we actief.</h2><p class="lead">Oost-Vlaanderen, Antwerpen, Brussel, de kust van Knokke tot De Panne en West-Vlaanderen. Kies uw gemeente voor meer uitleg bij u in de buurt.</p></div>' + regions_block + '</div></section>' +
        KB_TEASER + pro_band() + faq_home + cta_band())
PAGES["/"] = page(SRC["/"]["title"], SRC["/"]["description"], body)
PAGES["/"]["body"] = PAGES["/"]["body"].replace("{{FOOTER}}", "".join(re.findall(r'<script type="application/ld\+json">.*?</script>', home[home.find("</main>"):], flags=re.S)) + "{{FOOTER}}")

# ---------- dienst x stad ----------
def how_section(c, city=None):
    if c["slug"] == "gevelrenovatie": return pkg_section(city, alt=True)
    if c.get("scene"): return scene_section(c, head=f"Zo pakken we {c['lower']} aan" + (f" in {city[0]}" if city else ""))
    steps = "".join(f'<li class="rv"><span>{i + 1}</span><h3>{E(t)}</h3><p>{E(x)}</p></li>' for i, (t, x) in enumerate(c["steps"]))
    return (f'<section class="alt"><div class="wrap"><div class="section-head">{eyebrow("Werkwijze")}<h2>Zo pakken we {E(c["lower"])} aan</h2></div><ol class="x-steps">{steps}</ol>'
            f'<p class="mt"><a class="link-arrow" href="{c["page"]}">Alles over {E(c["lower"])} {ARROW}</a></p></div></section>')
def type_chips(c):
    if c["slug"] not in PKG: return ""
    return (f'<section><div class="wrap"><h2>{E(c["h1"])} per woningtype</h2><div class="type-grid">' +
            "".join(f'<a href="/{c["slug"]}/{t["slug"]}">{E(t["name"])}<small>{E(t["notes"][c["slug"]][:90].rsplit(" ", 1)[0])}…</small></a>' for t in TYPES) + '</div></div></section>')
def combo_page(c, city):
    name, slug, pc, rk, *_ , deel, note = city
    R = REGIONS[rk]
    cr = [("Home", "/"), (c["name"], "/" + c["slug"]), (name, None)]
    lead = f'{c["lead"]} Gratis plaatsbezoek in {name} en omgeving.'
    hero = (f'<section class="x-hero sub dark" style="--bgimg:url({bg_of(c)})"><div class="wrap x-hero-in form-hero"><div class="x-hero-txt">{crumbs(cr)}'
            + eyebrow(f'{E(c["name"])} · {pc} {E(name)}') + f'<h1>{E(c["name"])} in {E(name)}</h1><p class="lead">{E(lead)}</p>'
            '<ul class="checks"><li>Gratis plaatsbezoek en vaste offerte</li><li>Eigen vakmensen, geen onderaannemers</li><li>BA-verzekerd en VCA-gecertificeerd</li><li>Antwoord binnen 1 werkdag</li><li>6% btw bij woningen ouder dan 10 jaar</li></ul>'
            f'<div class="x-hero-pic">{iso.icon(c["icon"])}</div></div>'
            f'<div id="aanvraag"><div class="form-panel">{tok_form(c["service"], c["werk"], "Gratis plaatsbezoek in " + E(name))}</div></div></div></section>')
    steps = "".join(f'<li class="rv"><span>{i + 1}</span><h3>{E(t)}</h3><p>{E(x)}</p></li>' for i, (t, x) in enumerate(c["steps"]))
    signs = "".join(f"<li>{E(s)}</li>" for s in c["signs"])
    chips = ('<div class="chips">' + "".join(f"<span>{E(d)}</span>" for d in deel) + "</div>") if deel else ""
    nb = near(city)
    others = [x for x in COMBO if x["slug"] != c["slug"]]
    local = (f'<section><div class="wrap split-2"><div class="rv">' + eyebrow(f"{E(c['name'])} in {E(name)}") +
             f'<h2>Waar we op letten in {E(name)}</h2><p>{E(R["txt"])}</p><p>{E(note)}</p>' +
             (f'<p class="muted small">We komen in heel {E(name)}{", ook in " if deel else ""}{E(", ".join(deel[:-1]) + " en " + deel[-1]) if len(deel) > 1 else E(deel[0]) if deel else ""}.</p>' if True else "") +
             f'<div class="tip"><b>Goed om te weten</b><p>{E(R["tip"])}</p></div></div>'
             f'<div class="rv"><div class="sign-box"><h3>Tijd voor {E(c["lower"])}?</h3><p>Herkent u een van deze signalen aan uw woning?</p><ul class="checks">{signs}</ul>'
             f'<a class="btn btn-primary" href="#aanvraag">Laat het gratis bekijken {ARROW}</a></div></div></div></section>')
    body = (hero + how_section(c, city) +
            local + incl_section(c) + marquee(False) + pairs_section(3, alt=True, title="Zo ziet het eruit bij onze klanten.", c=c) +
            pgallery(rot(CITIES.index(city) + 11 * _ORDER.index(c["slug"])), f"Realisaties van onze ploeg, ook voor uw woning in {E(name)}.", "Een selectie uit ons fotoalbum met particuliere woningen.") + type_chips(c) +
            f'<section><div class="wrap split-2"><div class="rv"><div class="price-box"><h2>Wat kost {E(c["lower"])} in {E(name)}?</h2><p>Elke gevel is anders. Na het gratis plaatsbezoek krijgt u een vaste offerte, zonder verrassingen achteraf. Wat de prijs bepaalt:</p>'
            '<ul class="facts"><li>Oppervlakte en hoogte van de gevel</li><li>Staat van steen, voegen en eventuele oude lagen</li><li>Gekozen methode, product en kleur</li><li>Bereikbaarheid: ladder, steiger of hoogwerker</li></ul>'
            '<p class="vat"><span>Is uw woning ouder dan 10 jaar en woont u er zelf? Dan betaalt u in de regel <b>6% btw</b> in plaats van 21%.</span></p></div></div>'
            f'<div class="rv"><h2>Veelgestelde vragen</h2>{faq_html(c["faq"] + [(f"Komen jullie ook langs in {name}?", f"Ja. We plannen het gratis plaatsbezoek in {name} ({pc}) en omgeving op een moment dat u past. U krijgt binnen 1 werkdag antwoord op uw aanvraag.")])}</div></div></section>'
            f'<section class="alt"><div class="wrap links-2"><div><h2>{E(c["name"])} in de buurt</h2><div class="chips">' +
            "".join(f'<a href="/{c["slug"]}/{x[1]}">{PIN} {E(x[0])}</a>' for x in nb) +
            f'<a href="/{c["slug"]}">Alle gemeenten {ARROW}</a></div></div><div><h2>Andere werken in {E(name)}</h2><div class="chips">' +
            "".join(f'<a href="/{o["slug"]}/{slug}">{E(o["name"])}</a>' for o in others) +
            f'<a href="/diensten/uitslijpen-hervoegen">Voegwerk</a><a href="/regios/{slug}">Alles in {E(name)} {ARROW}</a></div></div></div></section>' +
            cta_band(f"{E(c['name'])} in {E(name)}? Vraag uw gratis plaatsbezoek aan."))
    faq_all = c["faq"] + [(f"Komen jullie ook langs in {name}?", f"Ja. We plannen het gratis plaatsbezoek in {name} ({pc}) en omgeving op een moment dat u past.")]
    jl = [ORG, {"@type": "Service", "name": f'{c["name"]} in {name}', "serviceType": c["name"], "provider": {"@id": SITE + "/#bedrijf"},
                "areaServed": {"@type": "City", "name": name, "address": {"@type": "PostalAddress", "postalCode": pc, "addressCountry": "BE"}}},
          ld_crumbs([("Home", "/"), (c["name"], "/" + c["slug"]), (name, f'/{c["slug"]}/{slug}')]), ld_faq(faq_all)]
    t = f'{c["name"]} {name} | Gratis plaatsbezoek | GevelZorg'
    d = f'{c["name"]} in {name} ({pc})? {c["lead"]} Gratis plaatsbezoek, vaste offerte, eigen vakmensen.'
    return page(t, d[:300], body, jl)

for c in COMBO:
    for city in CITIES:
        PAGES[f'/{c["slug"]}/{city[1]}'] = combo_page(c, city)

# ---------- dienst-hubs ----------
for c in COMBO:
    groups = reg_block(lambda x, s=c["slug"]: f"/{s}/{x[1]}")
    steps = "".join(f'<li class="rv"><span>{i + 1}</span><h3>{E(t)}</h3><p>{E(x)}</p></li>' for i, (t, x) in enumerate(c["steps"]))
    cr = [("Home", "/"), (c["name"], None)]
    body = (f'<section class="x-hero sub dark" style="--bgimg:url({bg_of(c)})"><div class="wrap x-hero-in form-hero"><div class="x-hero-txt">{crumbs(cr)}' + eyebrow("Voor particulieren") +
            f'<h1>{E(c["h1"])}</h1><p class="lead">{E(c["lead"])}</p><ul class="checks"><li>Gratis plaatsbezoek en vaste offerte</li><li>Eigen vakmensen</li><li>BA-verzekerd en VCA-gecertificeerd</li><li>Antwoord binnen 1 werkdag</li></ul><div class="x-hero-pic">{iso.icon(c["icon"])}</div></div>'
            f'<div id="aanvraag"><div class="form-panel">{tok_form(c["service"], c["werk"], "")}</div></div></div></section>'
            + how_section(c) + incl_section(c) + pairs_section(3, alt=True, title="Zo ziet het eruit bij onze klanten.", c=c)
            + pgallery(rot(5 + 17 * _ORDER.index(c["slug"]), 12), "Meer foto's van onze werven.", "Particuliere woningen uit ons eigen fotoalbum.") + type_chips(c) + (TYPES_SEC if c['slug'] == 'gevelrenovatie' else '')
            + marquee(False) +
            f'<section><div class="wrap"><div class="section-head">{eyebrow("Werkgebied")}<h2>{E(c["name"])} bij u in de buurt</h2><p class="lead">Kies uw gemeente voor meer uitleg over {E(c["lower"])} in uw regio.</p></div>{groups}</div></section>'
            f'<section class="alt"><div class="wrap narrow"><h2>Veelgestelde vragen</h2>{faq_html(c["faq"])}</div></section>' + cta_band())
    PAGES["/" + c["slug"]] = page(f'{c["name"]} | Gratis plaatsbezoek | GevelZorg', f'{c["name"]} voor uw woning. {c["lead"]} Gratis plaatsbezoek in Oost-Vlaanderen, Antwerpen, Brussel, de kust en West-Vlaanderen.'[:300], body,
                                  [ORG, ld_crumbs([("Home", "/"), (c["name"], "/" + c["slug"])]), ld_faq(c["faq"])])

# ---------- stadspagina's ----------
for city in CITIES:
    name, slug, pc, rk, *_, deel, note = city
    R = REGIONS[rk]
    cr = [("Home", "/"), ("Regio's", "/regios"), (name, None)]
    items = [(f'{x["name"]} in {name}', f'/{x["slug"]}/{slug}', x["icon"], x["lead"]) for x in OTHER]
    nb = near(city)
    chips = ('<div class="chips">' + "".join(f"<span>{E(d)}</span>" for d in deel) + "</div>") if deel else ""
    body = (f'<section class="x-hero sub dark" style="--bgimg:url({CITY_BG[rk]})"><div class="wrap x-hero-in form-hero"><div class="x-hero-txt">{crumbs(cr)}' + eyebrow(f"{pc} {E(name)} · {E(R['prov'])}") +
            f'<h1>Gevelwerken in {E(name)}</h1><p class="lead">Gevel reinigen, kaleien, schilderen, isoleren of herstellen in {E(name)}? Eigen vakmensen, een gratis plaatsbezoek en een vaste offerte vooraf.</p>'
            '<ul class="checks"><li>Gratis plaatsbezoek en offerte</li><li>Antwoord binnen 1 werkdag</li><li>6% btw bij woningen ouder dan 10 jaar</li></ul></div>'
            f'<div id="aanvraag"><div class="form-panel">{tok_form("", "", "Gratis plaatsbezoek in " + E(name))}</div></div></div></section>'
            + pkg_section(city) +
            f'<section class="alt"><div class="wrap"><div class="section-head">{eyebrow("Andere werken")}<h2>Of liever één specifiek werk in {E(name)}?</h2></div>{svc_cards(items)}<p class="mt"><a class="link-arrow" href="/gevelrenovatie/{slug}">Gevelrenovatie in {E(name)} {ARROW}</a></p></div></section>'
            f'<section><div class="wrap split-2"><div class="rv">{eyebrow("Lokaal")}<h2>Gevels in {E(name)}</h2><p>{E(R["txt"])}</p><p>{E(note)}</p>{chips}</div>'
            f'<div class="rv"><div class="tip"><b>Goed om te weten</b><p>{E(R["tip"])}</p></div><div class="tip"><b>Eerst een prijsidee?</b><p>Stuur een foto van uw gevel via <a href="{WA}" target="_blank" rel="noopener">WhatsApp</a> met uw postcode. We laten weten welke aanpak past.</p></div></div></div></section>'
            + marquee(False) + pairs_section(3, title=f"Realisaties van onze ploeg.") + pgallery(rot(CITIES.index(city) * 3 + 1), f"Uit ons fotoalbum, voor woningen zoals in {E(name)}.", "Gevels van particulieren waar onze ploeg aan werkte.", alt=True) + configurator() +
            f'<section><div class="wrap"><h2>Ook in de buurt van {E(name)}</h2><div class="chips">' + "".join(f'<a href="/regios/{x[1]}">{PIN} {E(x[0])}</a>' for x in nb) + f'<a href="/regios/{R["provslug"]}">{E(R["prov"])} {ARROW}</a></div></div></section>'
            + cta_band(f"Gevelwerken in {E(name)}? Vraag uw gratis plaatsbezoek aan."))
    PAGES[f"/regios/{slug}"] = page(f"Gevelwerken {name} | Reinigen, kalei, isolatie | GevelZorg",
                                    f"Gevel laten reinigen, kaleien, schilderen of isoleren in {name} ({pc})? GevelZorg komt gratis langs voor een plaatsbezoek en een vaste offerte. Eigen vakmensen.", body,
                                    [ORG, ld_crumbs([("Home", "/"), ("Regio's", "/regios"), (name, f"/regios/{slug}")])])

# ---------- woningtypes ----------
TYPE_IMG = {"rijwoning": "achtergevel-rijwoning", "herenhuis": "herenhuis-boogramen", "halfopen-woning": "witte-woning-na", "vrijstaande-woning": "villa-na",
            "hoeve": "hoeve-tuinzijde", "jaren-30-woning": "sierbanden-detail", "jaren-70-woning": "puntgevel-na"}
PKGC = [next(c for c in COMBO if c["slug"] == s) for s in PKG]
def sub_hero(cr, eb, h1, lead, img, svc="", werk="", ftitle=""):
    return (f'<section class="x-hero sub dark" style="--bgimg:url(/img/album-{img}-1200.webp)"><div class="wrap x-hero-in form-hero"><div class="x-hero-txt">{crumbs(cr)}' + eyebrow(eb) +
            f'<h1>{E(h1)}</h1><p class="lead">{E(lead)}</p><ul class="checks"><li>Gratis plaatsbezoek en vaste offerte</li><li>Eigen vakmensen, één aanspreekpunt</li><li>BA-verzekerd en VCA-gecertificeerd</li><li>Antwoord binnen 1 werkdag</li></ul></div>'
            f'<div id="aanvraag"><div class="form-panel">{tok_form(svc, werk, ftitle)}</div></div></div></section>')
body = (sub_hero([("Home", "/"), ("Woningtypes", None)], "Per woningtype", "Gevelrenovatie per type woning", "Elke woning vraagt een eigen aanpak. Kies uw type woning en zie welk renovatiepakket we aanraden en waar we extra op letten.", "landelijke-woning")
        + f'<section><div class="wrap"><div class="section-head">{eyebrow("Kies uw woning")}<h2>Welk type woning heeft u?</h2></div>{type_links()}</div></section>' + pkg_section(alt=True) + gallery(GAL[:8]) + cta_band())
PAGES["/woningtypes"] = page("Gevelrenovatie per woningtype | GevelZorg", "Rijwoning, herenhuis, halfopen of vrijstaande woning, hoeve, jaren 30 of jaren 70: zo pakken we de gevelrenovatie aan per type woning. Gratis plaatsbezoek.", body,
                             [ORG, ld_crumbs([("Home", "/"), ("Woningtypes", "/woningtypes")])])
for t in TYPES:
    cr = [("Home", "/"), ("Woningtypes", "/woningtypes"), (t["name"], None)]
    iss = "".join(f"<li>{E(x)}</li>" for x in t["issues"])
    cards = "".join(f'<a class="pkg rv" href="/{c["slug"]}/{t["slug"]}"><span class="n">Pakket {i + 1}</span><h3>{E(c["h1"])}</h3><p>{E(t["notes"][c["slug"]])}</p><span class="more">{E(c["h1"])} voor een {E(t["name"].lower())} {ARROW}</span></a>' for i, c in enumerate(PKGC))
    body = (sub_hero(cr, "Woningtype", f'Gevelrenovatie van een {t["name"].lower()}', t["txt"], TYPE_IMG[t["slug"]], "gevelrenovatie", "", "Gratis plaatsbezoek")
            + f'<section><div class="wrap split-2"><div class="rv">{eyebrow("Waar we op letten")}<h2>Typisch voor een {E(t["name"].lower())}</h2><p>{E(t["txt"])}</p></div><div class="rv"><div class="sign-box"><ul class="checks">{iss}</ul></div></div></div></section>'
            + f'<section class="alt"><div class="wrap"><div class="section-head">{eyebrow("Vier pakketten")}<h2>Welk pakket past bij uw {E(t["name"].lower())}?</h2></div><div class="pkg-grid">{cards}</div></div></section>'
            + pkg_section() + pairs_section(3, alt=True) + f'<section><div class="wrap"><h2>Andere woningtypes</h2>{type_links()}</div></section>' + cta_band())
    PAGES["/woningtypes/" + t["slug"]] = page(f'Gevelrenovatie {t["name"].lower()} | GevelZorg', f'Gevelrenovatie van een {t["name"].lower()}: isolerend, karaktervol, met kalei of een coating. {t["short"]} Gratis plaatsbezoek en vaste offerte.'[:300], body,
                                              [ORG, ld_crumbs([("Home", "/"), ("Woningtypes", "/woningtypes"), (t["name"], "/woningtypes/" + t["slug"])])])
    for c in PKGC:
        cr = [("Home", "/"), (c["name"], "/" + c["slug"]), (t["name"], None)]
        h1 = f'{c["h1"]} van een {t["name"].lower()}'
        faq = c["faq"][:3] + [(f'Is {c["lower"]} geschikt voor een {t["name"].lower()}?', t["notes"][c["slug"]])]
        others = "".join(f'<a href="/{o["slug"]}/{t["slug"]}">{E(o["h1"])}</a>' for o in PKGC if o is not c)
        body = (sub_hero(cr, f'{c["short"]} · {t["name"]}', h1, t["notes"][c["slug"]], TYPE_IMG[t["slug"]], c["service"], c["werk"], "Gratis plaatsbezoek")
                + f'<section><div class="wrap split-2"><div class="rv">{eyebrow(t["name"])}<h2>Waarom dit pakket bij een {E(t["name"].lower())}?</h2><p>{E(t["notes"][c["slug"]])}</p><p>{E(t["txt"])}</p></div>'
                + '<div class="rv"><div class="sign-box"><h3>Waar we op letten</h3><ul class="checks">' + "".join(f"<li>{E(x)}</li>" for x in t["issues"]) + '</ul></div></div></div></section>'
                + scene_section(c) + incl_section(c) + pairs_section(3, alt=True, c=c) + pgallery(rot(TYPES.index(t) * 5 + PKG.index(c["slug"]) * 19), "Uit ons fotoalbum.", "Particuliere woningen waar onze ploeg aan werkte.")
                + f'<section><div class="wrap split-2"><div class="rv"><h2>Veelgestelde vragen</h2>{faq_html(faq)}</div><div class="rv"><h2>Ook interessant</h2><div class="chips">{others}<a href="/woningtypes/{t["slug"]}">Alles over een {E(t["name"].lower())}</a><a href="/{c["slug"]}">{E(c["h1"])} {ARROW}</a></div></div></div></section>'
                + cta_band())
        PAGES[f'/{c["slug"]}/{t["slug"]}'] = page(f'{h1} | GevelZorg', f'{h1}: {t["notes"][c["slug"]]}'[:300], body,
                                                  [ORG, ld_crumbs([("Home", "/"), (c["name"], "/" + c["slug"]), (t["name"], f'/{c["slug"]}/{t["slug"]}')]), ld_faq(faq)])

# ---------- kennisbank ----------
for a in ARTICLES:
    c = next(x for x in COMBO if x["slug"] == a["pkg"])
    cr = [("Home", "/"), ("Kennisbank", "/kennisbank"), (a["title"], None)]
    secs = "".join(f'<h2>{E(h)}</h2>' + "".join(f"<p>{E(p)}</p>" for p in (b if isinstance(b, list) else [b])) for h, b in a["body"])
    rel = "".join(f'<a class="rv" href="/kennisbank/{o["slug"]}"><b>{E(o["title"])}</b><span>{E(o["intro"][:110].rsplit(" ", 1)[0])}…</span></a>' for o in ARTICLES if o is not a and o["pkg"] == a["pkg"])[:3000]
    body = (f'<section class="x-hero sub dark" style="--bgimg:url({bg_of(c)})"><div class="wrap"><div class="x-hero-txt">{crumbs(cr)}' + eyebrow("Kennisbank") + f'<h1>{E(a["title"])}</h1><p class="lead">{E(a["intro"])}</p></div></div></section>'
            + f'<section><div class="wrap split-2 art-split"><article class="article">{secs}<p class="mt"><a class="btn btn-primary" href="/{c["slug"]}">{E(c["h1"])} {ARROW}</a></p></article>'
            + f'<aside class="rv"><div class="sign-box"><h3>Advies voor uw eigen gevel?</h3><p>Tijdens een gratis plaatsbezoek bekijken we wat uw gevel echt nodig heeft.</p><a class="btn btn-primary" href="#aanvraag">Gratis plaatsbezoek {ARROW}</a></div></aside></div></section>'
            + (scene_section(c) if c.get("scene") else "")
            + (f'<section><div class="wrap"><h2>Lees ook</h2><div class="kb-grid">{rel}</div></div></section>' if rel else "")
            + form_section(c["service"], c["werk"], "Vraag een gratis plaatsbezoek aan", "We bekijken uw gevel ter plaatse en geven eerlijk advies, ook als blijkt dat er minder nodig is dan u dacht."))
    PAGES["/kennisbank/" + a["slug"]] = page(f'{a["title"]} | GevelZorg', a["intro"][:300], body,
                                            [ORG, {"@type": "Article", "headline": a["title"], "description": a["intro"], "author": {"@id": SITE + "/#bedrijf"}, "publisher": {"@id": SITE + "/#bedrijf"}},
                                             ld_crumbs([("Home", "/"), ("Kennisbank", "/kennisbank"), (a["title"], "/kennisbank/" + a["slug"])])])
KB_LIST = ('<section class="alt"><div class="wrap"><h2>Artikels over gevelrenovatie</h2><div class="kb-grid">' +
           "".join(f'<a href="/kennisbank/{a["slug"]}"><b>{E(a["title"])}</b><span>{E(a["intro"][:120].rsplit(" ", 1)[0])}…</span></a>' for a in ARTICLES) + '</div></div></section>')

DIENST_GROUPS = {
    "reiniging-behandeling": ("reinigen-na", "Garagewoning na de gevelreiniging",
        "Welke reinigingsmethode past, hangt af van de steen, de voeg en het soort vuil. We testen altijd eerst op een klein proefvlak, beschermen ramen en planten, en kiezen dan de zachtste methode die het werk goed doet. Na het reinigen kunt u de gevel laten impregneren, zodat hij langer proper blijft."),
    "renovatie-restauratie": ("voegwerk-detail", "Detail van metselwerk en voegen",
        "Uitgespoelde voegen, barsten of betonrot laten water binnen en worden snel erger. We slijpen oude voegen uit, herstellen steen en beton en voegen opnieuw in een kleur die bij uw gevel past. Zo blijft het karakter van uw woning behouden en is de gevel weer jaren dicht."),
    "afwerking-isolatie": ("schilderen-na", "Achtergevel na het schilderen in het wit",
        "Wilt u een volledig nieuwe look? Kalei geeft een minerale, landelijke uitstraling, een gevelcoating of gevelverf een strakke en egale afwerking in de kleur van uw keuze. Met steenstrips op isolatie krijgt u een nieuwe gevel én een warmere woning in één project."),
    "reiniging-onderhoud": ("ploeg-hoogwerker", "Onze ploeg aan het werk met de hoogwerker",
        "Ook daken, opritten en terrassen maken we weer proper: mos en aanslag eraf, zonder pannen of klinkers te beschadigen. Waar het hoog is, werken we met een hoogwerker of steiger, zodat alles veilig en netjes verloopt."),
}
_jump = "".join(f'<a href="/diensten#{g}">{n}</a>' for g, n in [("reiniging-behandeling", "Gevelreiniging"), ("renovatie-restauratie", "Voegwerk &amp; herstel"), ("afwerking-isolatie", "Kalei, coating &amp; isolatie"), ("reiniging-onderhoud", "Dak, oprit &amp; bedrijven")])
DIENST_HERO = ('<section class="x-hero sub dark" style="--bgimg:url(/img/album-ploeg-hoogwerker-1200.webp)"><div class="wrap"><div class="x-hero-txt">' + crumbs([("Home", "/"), ("Diensten", None)]) + eyebrow("Diensten voor particulieren") +
               '<h1>Alles voor uw gevel, door één team.</h1><p class="lead">Van reinigen en herstellen tot een volledig nieuwe look of een warmere woning. Kies hieronder een renovatiepakket of spring meteen naar het werk dat u zoekt. Twijfelt u? Stuur een foto, wij zeggen welke aanpak past.</p>'
               f'<div class="hero-ctas"><a class="btn btn-primary btn-lg" href="/offerte">Gratis plaatsbezoek aanvragen {ARROW}</a><a class="btn btn-ghost btn-lg btn-wa" href="{WA}" target="_blank" rel="noopener">{WA_ICO} Stuur een foto</a></div>'
               f'<div class="jump chips">{_jump}' + "".join(f'<a href="/{p}">{E(_cby[p]["h1"])}</a>' for p in PKG) + '</div></div></div></section>')

# ---------- bestaande pagina's: kop/voet delen, Femke weg, steden toevoegen ----------
prov_cities = {"oost-vlaanderen": ["gent", "ovl"], "antwerpen": ["antw"], "brussel": ["bru"], "west-vlaanderen": ["kust", "wvl"]}
svc_combo = {c["service"]: c for c in COMBO}
for route, p in SRC.items():
    if route in PAGES: continue
    b = p["body"]
    if "</header>" not in b:
        PAGES[route] = p; continue
    b = re.sub(r'^.*?</header>', '{{HEADER}}', b, count=1, flags=re.S)
    b = re.sub(r'</main>.*$', '</main>{{FOOTER}}', b, count=1, flags=re.S) if "</main>" in b else b + "</div></section></main>{{FOOTER}}"
    ld_keep = "".join(re.findall(r'<script type="application/ld\+json">.*?</script>', p["body"][p["body"].find("</main>"):], flags=re.S))
    b = b.replace("{{FOOTER}}", ld_keep + "{{FOOTER}}") if ld_keep else b
    b = b.replace("Femke belt u", "We bellen u").replace("Femke", "ons team")
    extra = ""
    m = re.match(r"^/regios/([a-z-]+)$", route)
    if m and m.group(1) in prov_cities:
        lst = [x for x in CITIES if x[3] in prov_cities[m.group(1)]]
        extra = f'<section class="alt"><div class="wrap"><h2>Kies uw gemeente</h2><div class="chips">' + "".join(f'<a href="/regios/{x[1]}">{PIN} {E(x[0])}</a>' for x in lst) + '</div></div></section>'
    if route == "/regios":
        extra = '<section class="alt"><div class="wrap"><h2>Alle steden en gemeenten</h2>' + regions_block + '</div></section>'
    m = re.match(r"^/diensten/([a-z-]+)$", route)
    if m and m.group(1) in svc_combo:
        c = svc_combo[m.group(1)]
        sc_c = next((x for x in COMBO if x["service"] == c["service"] and x.get("scene")), None)
        extra = (scene_section(sc_c, alt=False, head="Live bekeken: zo verloopt het op de werf") if sc_c else "") + pgallery(rot(len(route) * 3 + ord(route[10])), "Uit ons fotoalbum.", "Echte werven bij particulieren, door onze eigen ploeg.") + f'<section class="alt"><div class="wrap"><h2>{E(c["name"])} in uw gemeente</h2><div class="chips">' + "".join(f'<a href="/{c["slug"]}/{x[1]}">{PIN} {E(x[0])}</a>' for x in CITIES) + '</div></div></section>'
    if route == "/diensten":
        b = re.sub(r'<nav class="crumbs" aria-label="Kruimelpad"><a href="/">Home</a> / Diensten</nav>\s*<h1>.*?</h1>\s*<p class="lead">.*?</p>\s*<div class="hero-ctas">.*?</div>\s*', '', b, count=1, flags=re.S)
        for gid, (img, alt, txt) in DIENST_GROUPS.items():
            mm = re.search(r'(<div id="' + gid + r'" class="svc-group"><div class="section-head"><h2>.*?</h2><p>.*?</p>)', b, re.S)
            assert mm, gid
            b = b.replace(mm.group(1) + '</div>', mm.group(1) + f'<p class="grp-more">{E(txt)}</p></div><figure class="grp-pic">{apic(img, alt, "(max-width:900px) 100vw, 60vw")}<figcaption>{E(alt)}</figcaption></figure>', 1)
        b = b.replace('<section class="svc-overview">', DIENST_HERO + pkg_section(alt=True) + '<section class="svc-overview">', 1)
    if route in ("/syndici", "/bedrijven"):
        who = "syndici en VME's" if route == "/syndici" else "bedrijven"
        band = (f'<section class="pro-band"><div class="wrap pro-in"><div>{eyebrow("Prijslijst voor professionals")}<h2>Prijzen per m² voor {who}</h2>'
                '<p>Op GevelZorg Pro vindt u onze eenheidsprijzen per post, een prijscalculator en de werkwijze voor offertes per geveldeel.</p></div>'
                f'<a class="btn btn-primary btn-lg" href="{PRO}">Prijslijst voor professionals {ARROW}</a></div></section>')
        b = b.replace("<h1>Overzicht voor de hele appartementsgebouw</h1>", "<h1>Gevelrenovatie voor syndici en VME's</h1>").replace("<h1>Gevelzorg die uw werking begrijpt</h1>", "<h1>Gevelwerken voor bedrijven en bedrijfsgebouwen</h1>")
        i = b.find('<div class="page-hero'); j = b.find('<section', i)
        assert i != -1 and j != -1, route
        b = b[:j] + band + b[j:]
    if route == "/kennisbank":
        extra = KB_LIST
    if route == "/projecten":
        extra = pairs_section(8, title="Meer voor/na-reeksen uit ons album.") + album_projects()
    if route == "/gevelrenovatie":
        c = svc_combo["gevelrenovatie"]
        extra = f'<section class="alt"><div class="wrap"><h2>Gevelrenovatie in uw gemeente</h2><div class="chips">' + "".join(f'<a href="/gevelrenovatie/{x[1]}">{PIN} {E(x[0])}</a>' for x in CITIES) + '</div></div></section>'
    if extra:
        i = b.rfind('<section class="pt0">')
        b = b[:i] + extra + b[i:] if i != -1 else b.replace("</main>", extra + "</main>")
    PAGES[route] = {**p, "body": b}

for r, p in PAGES.items():
    assert ("{{HEADER}}" in p["body"] and "{{FOOTER}}" in p["body"]) or "</header>" not in SRC.get(r, {"body": "</header>"})["body"], r
    assert "Femke" not in p["body"], r

# Woord "diensten" in de teksten laten opvallen en naar /diensten laten linken
DW = '<a class="dw" href="/diensten">diensten</a>'
NO_DW = {"/diensten", "/contact", "/cookies", "/privacy", "/404", "/beeldverantwoording", "/offerte"}
def _dw_lead(r):
    if r.startswith("/diensten/"):
        return f" Nog iets anders nodig aan uw gevel? Bekijk al onze {DW}."
    if r.startswith("/kennisbank"):
        return f" Wilt u het laten doen? Bekijk onze {DW}."
    return f" Bekijk al onze {DW} voor uw gevel."
for r, p in PAGES.items():
    if r in NO_DW or 'class="dw"' in p["body"]:
        continue
    b = p["body"]
    b = re.sub(r'(<p class="lead">)(.*?)(</p>)', lambda m: m.group(1) + m.group(2) + _dw_lead(r) + m.group(3), b, count=1, flags=re.S)
    # tweede vermelding onder de pakketten
    b = re.sub(r'(Bekijk live hoe het verloopt\.)(</p>)', lambda m: m.group(1) + f" Liever één gerichte ingreep? Kies uit onze {DW}." + m.group(2), b, count=1)
    PAGES[r] = {**p, "body": b}

# Echte foto van uitgebroken ramen en deur voor gevelconstructies verwijderen
for r, p in PAGES.items():
    if "gevelconstructies-verwijderen-hero" in p["body"]:
        PAGES[r] = {**p, "body": re.sub(r'(<img[^>]*gevelconstructies-verwijderen-hero[^>]*alt=")[^"]*(")', r'\1Gevel waar bestaande ramen en een deur zijn uitgebroken\2', p["body"])}

import seo
seo.apply(PAGES, "/home/user/v3/titels-oud-nieuw.csv")
OUT = {"_parts": PARTS | {"form": FORM}}
OUT.update(dict(sorted(PAGES.items())))
json.dump(OUT, open(f"{REPO}/src/design/pages.json", "w"), ensure_ascii=False)
print("pagina's:", len(PAGES), "grootte:", os.path.getsize(f"{REPO}/src/design/pages.json") // 1024, "KB")

# ---------- statische preview ----------
PV = "/home/user/site3"
if os.path.exists(PV): shutil.rmtree(PV)
os.makedirs(PV)
for r, p in PAGES.items():
    depth = 0 if r == "/" else r.count("/")
    pre = "../" * depth if depth else "./"
    body = expand(p["body"])
    def fix(path):
        if path.startswith("//"): return path
        q = path[1:]; h = ""
        if "#" in q: q, h = q.split("#", 1); h = "#" + h
        if q == "" or q.endswith("/"): q += "index.html"
        elif "." not in q.rsplit("/", 1)[-1]: q += "/index.html"
        return pre + q + h
    body = re.sub(r'(href|src)="(/[^"]*)"', lambda m: f'{m.group(1)}="{fix(m.group(2))}"', body)
    body = re.sub(r'url\((/[^)]*)\)', lambda m: f'url({fix(m.group(1))})', body)
    body = re.sub(r'srcset="([^"]*)"', lambda m: 'srcset="' + ", ".join(fix(x.strip().split(" ")[0]) + " " + x.strip().split(" ")[1] for x in m.group(1).split(",")) + '"', body)
    doc = (f'<!doctype html>\n<html lang="nl-BE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">'
           f'<title>{E(p["title"])}</title><meta name="description" content="{E(p["description"])}"><meta name="robots" content="noindex, nofollow">'
           f'<link rel="stylesheet" href="{pre}style.css"></head><body><div class="preview-bar">Voorbeeld van de vernieuwde site. Nog niet online. Het formulier verstuurt hier niets.</div>{body}<script src="{pre}site.js" defer></script></body></html>')
    out = os.path.join(PV, r.strip("/"), "index.html") if r != "/" else os.path.join(PV, "index.html")
    os.makedirs(os.path.dirname(out), exist_ok=True)
    open(out, "w").write(doc)
print("preview:", PV)
