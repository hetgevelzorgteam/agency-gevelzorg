# Titels tot ongeveer 60 tekens en omschrijvingen tot ongeveer 155, met een lijst oud en nieuw.
import html, re, csv

TMAX, DMAX = 60, 155

TITLE = {
    "/": "Gevelreiniging en gevelrenovatie voor uw woning | GevelZorg",
    "/syndici": "Gevelrenovatie voor syndici en VME's | GevelZorg",
    "/bedrijven": "Gevelwerken voor bedrijven en bedrijfsgebouwen | GevelZorg",
    "/particulieren": "Gevelrenovatie voor particulieren | GevelZorg",
    "/projecten": "Realisaties gevelrenovatie: voor en na | GevelZorg",
    "/contact": "Contact en gratis plaatsbezoek | GevelZorg",
    "/werkwijze": "Werkwijze: van plaatsbezoek tot eindcontrole | GevelZorg",
    "/kennisbank": "Kennisbank gevelrenovatie en gevelonderhoud | GevelZorg",
    "/regios": "Ons werkgebied voor gevelwerken | GevelZorg",
    "/diensten": "Diensten: gevelreiniging, kalei en renovatie | GevelZorg",
}
DESC = {
    "/": "Gevel laten reinigen, hervoegen, kaleien of isolerend renoveren? Eigen vakmensen, gratis plaatsbezoek en een vaste offerte voor uw woning.",
    "/syndici": "Gevelrenovatie en gevelonderhoud voor appartementsgebouwen. Duidelijke scope en planning voor syndici en VME's. Prijzen per m² op GevelZorg Pro.",
    "/bedrijven": "Gevelreiniging en gevelrenovatie voor bedrijfsgebouwen, met aandacht voor planning, toegang en werkzones. Prijzen per m² op GevelZorg Pro.",
}
# Korte namen voor de pagina's pakket x woningtype.
PKG_T = {"isolerende-gevelrenovatie": "Isolerende gevelrenovatie", "karaktervolle-gevelrenovatie": "Karaktervolle gevelrenovatie",
         "kalei": "Kalei", "gevelcoating": "Gevelcoating"}
TYPE_T = {"rijwoning": "rijwoning", "herenhuis": "herenhuis", "halfopen-woning": "halfopen woning", "vrijstaande-woning": "villa",
          "hoeve": "hoeve", "jaren-30-woning": "jaren 30-woning", "jaren-70-woning": "jaren 70-woning"}


def fit_title(route, t):
    if route in TITLE: return TITLE[route]
    parts = route.strip("/").split("/")
    if len(parts) == 2 and parts[0] in PKG_T and parts[1] in TYPE_T:
        t = f"{PKG_T[parts[0]]} van een {TYPE_T[parts[1]]} | GevelZorg"
    u = html.unescape(t)
    if len(u) > TMAX: u = u.replace(" | Gratis plaatsbezoek | GevelZorg", " | GevelZorg")
    if len(u) > TMAX: u = u.replace(" | Reinigen, kalei, isolatie | GevelZorg", " | GevelZorg")
    if len(u) > TMAX and u.endswith(" | GevelZorg") and len(u) - 12 <= TMAX + 4: u = u[:-12]
    return u


def fit_desc(route, d):
    if route in DESC: return DESC[route]
    u = re.sub(r"\s+", " ", html.unescape(d)).strip()
    if len(u) <= DMAX: return u
    out = ""
    for s in re.split(r"(?<=[.!?])\s+", u):
        if len((out + " " + s).strip()) <= DMAX: out = (out + " " + s).strip()
        else: break
    if len(out) < 70:
        out = u[:DMAX - 1].rsplit(" ", 1)[0].rstrip(",;:") + "…"
    if "plaatsbezoek" not in out and len(out) + 21 <= DMAX and out.endswith("."):
        out += " Gratis plaatsbezoek."
    return out


def apply(pages, report):
    rows = []
    for r, p in pages.items():
        if r == "/404": continue
        nt, nd = fit_title(r, p["title"]), fit_desc(r, p["description"])
        rows.append((r, html.unescape(p["title"]), nt, html.unescape(p["description"]), nd))
        p["title"], p["description"] = nt, nd
    with open(report, "w", newline="") as f:
        w = csv.writer(f); w.writerow(["pagina", "titel oud", "titel nieuw", "omschrijving oud", "omschrijving nieuw"]); w.writerows(rows)
    return rows
