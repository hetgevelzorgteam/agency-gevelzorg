# 3D-woning en 3D-iconen (isometrisch, SVG) voor de particuliere site. Eigen tekening, geen externe bibliotheken.
# Realistischer dan v1: baksteentextuur, licht en schaduw, pannen, glas met reflectie, zachte slagschaduw.
import re
from gen3d import P, poly, line, icon as pro_icon, _block

# Gedeelde verlopen en texturen, één keer per pagina (in de kop). Neutraal (wit/zwart met transparantie),
# zodat ze over elke gevelkleur werken, ook in de configurator.
DEFS = ('<svg class="gz-defs" width="0" height="0" aria-hidden="true" focusable="false" style="position:absolute"><defs>'
        # baksteen voorgevel (lagen volgen de x-as: schuin naar rechts-onder)
        '<pattern id="gzBrickL" width="22" height="8" patternUnits="userSpaceOnUse" patternTransform="skewY(30)">'
        '<rect x=".6" y=".6" width="9.8" height="3.1" fill="#000" opacity=".07"/><rect x="11.6" y=".6" width="9.8" height="3.1" fill="#fff" opacity=".06"/>'
        '<rect x="-4.9" y="4.6" width="9.8" height="3.1" fill="#fff" opacity=".05"/><rect x="6.1" y="4.6" width="9.8" height="3.1" fill="#000" opacity=".05"/><rect x="17.1" y="4.6" width="9.8" height="3.1" fill="#000" opacity=".09"/>'
        '<path d="M0 .2H22M0 4.2H22M11 .2V4.2M5.5 4.2V8.2M16.5 4.2V8.2" stroke="#f3e6d6" stroke-opacity=".55" stroke-width=".9" fill="none"/></pattern>'
        '<pattern id="gzBrickR" width="22" height="8" patternUnits="userSpaceOnUse" patternTransform="skewY(-30)">'
        '<rect x=".6" y=".6" width="9.8" height="3.1" fill="#fff" opacity=".05"/><rect x="11.6" y=".6" width="9.8" height="3.1" fill="#000" opacity=".08"/>'
        '<rect x="6.1" y="4.6" width="9.8" height="3.1" fill="#000" opacity=".06"/><rect x="17.1" y="4.6" width="9.8" height="3.1" fill="#fff" opacity=".04"/>'
        '<path d="M0 .2H22M0 4.2H22M11 .2V4.2M5.5 4.2V8.2M16.5 4.2V8.2" stroke="#e6d6c3" stroke-opacity=".45" stroke-width=".9" fill="none"/></pattern>'
        # dakpannen
        '<pattern id="gzTiles" width="16" height="11" patternUnits="userSpaceOnUse" patternTransform="skewY(30)">'
        '<rect width="16" height="11" fill="none"/><rect y="7.5" width="16" height="3.5" fill="#000" opacity=".22"/><rect y="0" width="16" height="2" fill="#fff" opacity=".07"/>'
        '<path d="M8 0V7.5M0 0V7.5" stroke="#000" stroke-opacity=".25" stroke-width=".8"/></pattern>'
        # licht en schaduw
        '<linearGradient id="gzShadeL" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".55" stop-color="#fff" stop-opacity="0"/><stop offset=".9" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".28"/></linearGradient>'
        '<linearGradient id="gzShadeR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".22"/><stop offset=".6" stop-color="#000" stop-opacity=".1"/><stop offset="1" stop-color="#000" stop-opacity=".32"/></linearGradient>'
        '<linearGradient id="gzShadeT" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".22"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>'
        '<linearGradient id="gzRoofLight" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".25"/><stop offset=".6" stop-color="#fff" stop-opacity=".03"/><stop offset="1" stop-color="#fff" stop-opacity=".14"/></linearGradient>'
        '<linearGradient id="gzGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e6f1f7"/><stop offset=".38" stop-color="#9dbdd2"/><stop offset=".62" stop-color="#6f93ad"/><stop offset="1" stop-color="#4d6c84"/></linearGradient>'
        '<linearGradient id="gzGlassR" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#b9d0df"/><stop offset=".5" stop-color="#6f8fa7"/><stop offset="1" stop-color="#3f5a70"/></linearGradient>'
        '<linearGradient id="gzGrass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a7c58c"/><stop offset="1" stop-color="#7ea566"/></linearGradient>'
        '<linearGradient id="gzHedge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6e9a55"/><stop offset="1" stop-color="#3f6532"/></linearGradient>'
        '<radialGradient id="gzLeaf" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="#a9cf86"/><stop offset=".55" stop-color="#6f9a55"/><stop offset="1" stop-color="#3e6631"/></radialGradient>'
        '<radialGradient id="gzShadow" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#1b2026" stop-opacity=".34"/><stop offset=".65" stop-color="#1b2026" stop-opacity=".12"/><stop offset="1" stop-color="#1b2026" stop-opacity="0"/></radialGradient>'
        '<linearGradient id="gzDoor" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#8b4a30"/><stop offset="1" stop-color="#5e2c1b"/></linearGradient>'
        '<linearGradient id="gzPlinth" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#6a717a"/><stop offset="1" stop-color="#40464d"/></linearGradient>'
        '</defs></svg>')

def house(mode="hero", uid="h"):
    """Belgische halfopen woning met zadeldak.
    mode='hero': geanimeerd (steiger, reinigen, voegen, kalei). mode='cfg': statisch, kleuren via CSS-variabelen."""
    s, ox, oy = 46, 330, 330
    W, D, H, R = 6.0, 4.6, 4.4, 7.0   # breedte, diepte, gootlijn, nok
    o = []
    def pp(pts, **a): return poly(pts, s, ox, oy, **a)
    # grond: tuin, oprit, zachte schaduw
    o.append(pp([(-2.4, -1.4, 0), (W + 2.6, -1.4, 0), (W + 2.6, D + 3.4, 0), (-2.4, D + 3.4, 0)], fill="#e9e3d8"))
    o.append(pp([(-2.4, D + .2, 0), (W + 2.6, D + .2, 0), (W + 2.6, D + 3.4, 0), (-2.4, D + 3.4, 0)], fill="url(#gzGrass)"))
    o.append(pp([(2.3, D, 0), (3.4, D, 0), (3.4, D + 3.4, 0), (2.3, D + 3.4, 0)], fill="#d8d1c4"))
    for k in range(6):
        y = D + .25 + k * .55
        o.append(line((2.3, y, 0), (3.4, y, 0), s, ox, oy, stroke="#bfb6a6", stroke_width="1"))
    cx, cy = P(W * .62, D * .62, 0, s, ox, oy)
    o.append(f'<ellipse cx="{cx:.1f}" cy="{cy + 14:.1f}" rx="300" ry="150" fill="url(#gzShadow)"/>')
    # muren
    o.append('<g class="h-walls">')
    sideR = [(W, 0, 0), (W, D, 0), (W, D, H), (W, D / 2, R), (W, 0, H)]
    front = [(0, D, 0), (W, D, 0), (W, D, H), (0, D, H)]
    o.append(pp(sideR, class_="h-fr"))
    o.append(pp(front, class_="h-fl"))
    o.append('<g class="h-joints">' + pp(sideR, fill="url(#gzBrickR)") + pp(front, fill="url(#gzBrickL)") + '</g>')
    o.append(pp(front, fill="url(#gzShadeL)"))
    o.append(pp(sideR, fill="url(#gzShadeR)"))
    # vuil
    o.append('<g class="h-dirt">' + pp([(0, D, .5), (W, D, .5), (W, D, H), (0, D, H)], fill="#4c4a3a", opacity=".36")
             + pp([(W, 0, .5), (W, D, .5), (W, D, H), (W, D / 2, R), (W, 0, H)], fill="#4c4a3a", opacity=".32")
             + "".join(pp([(x, D, H), (x + .16, D, H), (x + .09, D, H - 1.2 - (k % 3) * .6), (x, D, H - .9)], fill="#3c3a2c", opacity=".35") for k, x in enumerate([.3, 1.1, 1.9, 2.7, 3.6, 4.4, 5.3]))
             + pp([(0, D, .5), (W, D, .5), (W, D, 1.3), (0, D, 1.0)], fill="#44633a", opacity=".35") + '</g>')
    if mode == "hero":
        o.append('<g class="h-kalei">' + pp([(0, D, .5), (W, D, .5), (W, D, H), (0, D, H)], fill="#f4f0e8")
                 + pp([(W, 0, .5), (W, D, .5), (W, D, H), (W, D / 2, R), (W, 0, H)], fill="#d9d1c4")
                 + pp([(0, D, .5), (W, D, .5), (W, D, H), (0, D, H)], fill="url(#gzShadeL)") + '</g>')
    # plint
    o.append(pp([(0, D, 0), (W, D, 0), (W, D, .5), (0, D, .5)], fill="url(#gzPlinth)"))
    o.append(pp([(W, 0, 0), (W, D, 0), (W, D, .5), (W, 0, .5)], fill="#3d4349"))
    o.append('</g>')
    # ramen voorgevel met diepte (dag), glas met reflectie, witte dorpel
    def win(x0, z0, w, h):
        r = [pp([(x0 - .1, D, z0 - .1), (x0 + w + .1, D, z0 - .1), (x0 + w + .1, D, z0 + h + .1), (x0 - .1, D, z0 + h + .1)], fill="#262c33"),
             pp([(x0, D - .12, z0 + h), (x0 + w, D - .12, z0 + h), (x0 + w, D, z0 + h), (x0, D, z0 + h)], fill="#000", opacity=".25"),
             pp([(x0, D, z0), (x0 + w, D, z0), (x0 + w, D, z0 + h), (x0, D, z0 + h)], fill="url(#gzGlass)", class_="h-win"),
             pp([(x0 + w * .12, D, z0 + h * .15), (x0 + w * .3, D, z0 + h * .15), (x0 + w * .55, D, z0 + h * .9), (x0 + w * .37, D, z0 + h * .9)], fill="#fff", opacity=".28"),
             line((x0 + w / 2, D, z0), (x0 + w / 2, D, z0 + h), s, ox, oy, stroke="#262c33", stroke_width="2.4"),
             line((x0, D, z0 + h * .62), (x0 + w, D, z0 + h * .62), s, ox, oy, stroke="#262c33", stroke_width="1.6"),
             pp([(x0 - .16, D, z0 - .2), (x0 + w + .16, D, z0 - .2), (x0 + w + .16, D + .14, z0 - .1), (x0 - .16, D + .14, z0 - .1)], fill="#efeae1"),
             pp([(x0 - .16, D + .14, z0 - .1), (x0 + w + .16, D + .14, z0 - .1), (x0 + w + .16, D + .14, z0 - .18), (x0 - .16, D + .14, z0 - .18)], fill="#bdb5a8")]
        return "".join(r)
    o.append(win(.55, .95, 1.3, 1.35))
    o.append(win(4.15, .95, 1.3, 1.35))
    # deur met luifel
    o.append(pp([(2.42, D, .5), (3.28, D, .5), (3.28, D, 2.62), (2.42, D, 2.62)], fill="#262c33"))
    o.append(pp([(2.52, D, .55), (3.18, D, .55), (3.18, D, 2.52), (2.52, D, 2.52)], fill="url(#gzDoor)", class_="h-door"))
    o.append(pp([(2.62, D, 1.7), (3.08, D, 1.7), (3.08, D, 2.38), (2.62, D, 2.38)], fill="url(#gzGlass)", opacity=".85"))
    dx, dy = P(3.05, D, 1.45, s, ox, oy)
    o.append(f'<circle cx="{dx:.1f}" cy="{dy:.1f}" r="2.2" fill="#d9c08a"/>')
    o.append(pp([(2.3, D, 2.75), (3.4, D, 2.75), (3.4, D + .45, 2.68), (2.3, D + .45, 2.68)], fill="#3a4148"))
    for x in (.55, 2.35, 4.15):
        o.append(win(x, 2.95, 1.3, 1.1))
    # zijramen
    o.append(pp([(W, 1.6, 2.9), (W, 3.0, 2.9), (W, 3.0, 3.95), (W, 1.6, 3.95)], fill="#262c33"))
    o.append(pp([(W, 1.68, 2.98), (W, 2.92, 2.98), (W, 2.92, 3.87), (W, 1.68, 3.87)], fill="url(#gzGlassR)", class_="h-win"))
    o.append(pp([(W, 1.95, 5.0), (W, 2.65, 5.0), (W, 2.65, 5.7), (W, 1.95, 5.7)], fill="#262c33"))
    o.append(pp([(W, 2.02, 5.06), (W, 2.58, 5.06), (W, 2.58, 5.64), (W, 2.02, 5.64)], fill="url(#gzGlassR)"))
    # dak: pannen, licht, randen, goot
    roof = [(-.3, D + .4, H - .12), (W + .32, D + .4, H - .12), (W + .32, D / 2, R + .05), (-.3, D / 2, R + .05)]
    o.append(pp(roof, class_="h-roof"))
    o.append(pp(roof, fill="url(#gzTiles)"))
    o.append(pp(roof, fill="url(#gzRoofLight)"))
    o.append(pp([(W + .32, D + .4, H - .12), (W + .32, D / 2, R + .05), (W + .46, D / 2, R - .06), (W + .46, D + .4, H - .25)], fill="#1c2227"))
    o.append(pp([(-.3, D / 2 - .08, R + .05), (W + .32, D / 2 - .08, R + .05), (W + .32, D / 2 + .1, R + .14), (-.3, D / 2 + .1, R + .14)], fill="#2a3138"))
    o.append(pp([(-.3, D + .4, H - .12), (W + .32, D + .4, H - .12), (W + .32, D + .58, H - .3), (-.3, D + .58, H - .3)], fill="#9aa1a8"))
    o.append(pp([(-.3, D + .58, H - .3), (W + .32, D + .58, H - .3), (W + .32, D + .58, H - .42), (-.3, D + .58, H - .42)], fill="#6e757c"))
    # dakvenster
    o.append(pp([(3.9, 3.4, 5.25), (5.0, 3.4, 5.25), (5.0, 3.4, 6.0), (3.9, 3.4, 6.0)], fill="#262c33"))
    o.append(pp([(4.0, 3.4, 5.33), (4.9, 3.4, 5.33), (4.9, 3.4, 5.92), (4.0, 3.4, 5.92)], fill="url(#gzGlass)"))
    # schoorsteen
    cx_, cy_ = 1.0, 1.2
    o.append(pp([(cx_, cy_ + .7, 6.3), (cx_ + .7, cy_ + .7, 6.3), (cx_ + .7, cy_ + .7, 8.0), (cx_, cy_ + .7, 8.0)], class_="h-fl"))
    o.append(pp([(cx_ + .7, cy_, 6.3), (cx_ + .7, cy_ + .7, 6.3), (cx_ + .7, cy_ + .7, 8.0), (cx_ + .7, cy_, 8.0)], class_="h-fr"))
    o.append(pp([(cx_, cy_ + .7, 6.3), (cx_ + .7, cy_ + .7, 6.3), (cx_ + .7, cy_ + .7, 8.0), (cx_, cy_ + .7, 8.0)], fill="url(#gzBrickL)"))
    o.append(pp([(cx_ + .7, cy_, 6.3), (cx_ + .7, cy_ + .7, 6.3), (cx_ + .7, cy_ + .7, 8.0), (cx_ + .7, cy_, 8.0)], fill="url(#gzShadeR)"))
    o.append(pp([(cx_ - .08, cy_ - .08, 8.0), (cx_ + .78, cy_ - .08, 8.0), (cx_ + .78, cy_ + .78, 8.0), (cx_ - .08, cy_ + .78, 8.0)], fill="#59606a"))
    o.append(pp([(cx_ - .08, cy_ + .78, 7.88), (cx_ + .78, cy_ + .78, 7.88), (cx_ + .78, cy_ + .78, 8.0), (cx_ - .08, cy_ + .78, 8.0)], fill="#3f454c"))
    # hagen
    for x0, x1 in ((-2.0, 1.9), (3.8, W + 2.2)):
        o.append(pp([(x0, D + 1.05, 0), (x1, D + 1.05, 0), (x1, D + 1.05, .75), (x0, D + 1.05, .75)], fill="url(#gzHedge)"))
        o.append(pp([(x0, D + .6, .75), (x1, D + .6, .75), (x1, D + 1.05, .75), (x0, D + 1.05, .75)], fill="#86b067"))
        o.append(pp([(x1, D + .6, 0), (x1, D + 1.05, 0), (x1, D + 1.05, .75), (x1, D + .6, .75)], fill="#3f6532"))
    # boom
    tx, ty = P(W + 1.6, D + 2.4, 0, s, ox, oy)
    o.append(f'<g class="h-tree"><ellipse cx="{tx+10:.1f}" cy="{ty+2:.1f}" rx="40" ry="14" fill="#1b2026" opacity=".18"/><path d="M{tx-4:.1f},{ty:.1f} L{tx-2:.1f},{ty-62:.1f} L{tx+2:.1f},{ty-62:.1f} L{tx+4:.1f},{ty:.1f} Z" fill="#6b4a33"/>'
             f'<circle cx="{tx-14:.1f}" cy="{ty-70:.1f}" r="24" fill="url(#gzLeaf)"/><circle cx="{tx+16:.1f}" cy="{ty-74:.1f}" r="26" fill="url(#gzLeaf)"/><circle cx="{tx:.1f}" cy="{ty-98:.1f}" r="28" fill="url(#gzLeaf)"/></g>')
    if mode == "hero":
        sc = ['<g class="h-scaf" fill="none" stroke="#e0a44a" stroke-width="2.4" stroke-linecap="round">']
        yy = D + .5
        for i in range(7):
            sc.append(line((i * 1.0, yy, 0), (i * 1.0, yy, H + .4), s, ox, oy, class_="sc"))
            sc.append(line((i * 1.0, D + .08, 0), (i * 1.0, D + .08, H + .4), s, ox, oy, class_="sc", stroke_opacity=".55"))
        for z in (.05, 1.5, 2.95, 4.4):
            sc.append(line((0, yy, z), (W, yy, z), s, ox, oy, class_="sc"))
            sc.append(poly([(0, D + .08, z), (W, D + .08, z), (W, yy, z), (0, yy, z)], s, ox, oy, fill="#c9a26a", stroke="none", opacity=".5", class_="deck"))
        for i in range(6):
            sc.append(line((i, yy, .05), (i + 1, yy, 1.5), s, ox, oy, class_="sc", stroke_opacity=".5"))
        sc.append('</g>')
        o += sc
        nx, ny = P(W * .5, D + .9, 3.2, s, ox, oy)
        pts = "".join(f'<circle class="pt" cx="{nx-12:.1f}" cy="{ny:.1f}" r="{1.6+(k%3)*.6:.1f}" fill="#fff" style="--dx:{-18-k*5}px;--dy:{-10+k*6}px;animation-delay:-{k*.13:.2f}s"/>' for k in range(7))
        o.append(f'<g class="h-spray"><g class="h-spray-i"><path d="M{nx:.1f},{ny:.1f} l-42,-22 l8,40 z" fill="#cfe8f7" opacity=".8"/>{pts}<rect x="{nx-2:.1f}" y="{ny-4:.1f}" width="26" height="8" rx="3" fill="#2b333c"/></g></g>')
        wx, wy = P(4.6, D + .3, 2.95, s, ox, oy)
        o.append(f'<g class="h-man"><circle cx="{wx:.1f}" cy="{wy-36:.1f}" r="6" fill="#f2c18d"/><path d="M{wx-7:.1f},{wy-44:.1f} a7,6 0 0 1 14,0 z" fill="#f2b632"/><rect x="{wx-7:.1f}" y="{wy-30:.1f}" width="14" height="17" rx="3" fill="#e8662f"/><rect x="{wx-6:.1f}" y="{wy-14:.1f}" width="5" height="14" fill="#2b333c"/><rect x="{wx+1:.1f}" y="{wy-14:.1f}" width="5" height="14" fill="#2b333c"/></g>')
        L = [("1", "Gevel reinigen", (1.2, D, 3.6), "l1", -1),
             ("2", "Voegen herstellen", (1.4, D, 1.6), "l2", -1),
             ("3", "Kalei of coating", (W, 1.0, 3.4), "l3", 1),
             ("4", "Impregneren", (W, 1.6, 5.6), "l4", 1)]
        for n, txt, (x, y, z), cls, side in L:
            px, py = P(x, y, z, s, ox, oy)
            w = 30 + len(txt) * 7.9
            tx2 = px - w - 40 if side < 0 else px + 40
            o.append(f'<g class="h-lab {cls}"><line x1="{px:.1f}" y1="{py:.1f}" x2="{tx2 + (w if side < 0 else 0):.1f}" y2="{py-20:.1f}" stroke="#fff" stroke-width="1" stroke-dasharray="3 3" opacity=".7"/><circle cx="{px:.1f}" cy="{py:.1f}" r="4.5" fill="#d8673f" stroke="#fff" stroke-width="2"/><rect x="{tx2:.1f}" y="{py-36:.1f}" width="{w:.1f}" height="30" rx="15" fill="#fff"/><circle cx="{tx2+15:.1f}" cy="{py-21:.1f}" r="10" fill="#b5583a"/><text x="{tx2+15:.1f}" y="{py-17:.1f}" text-anchor="middle" fill="#fff" font-size="11.5" font-weight="700" font-family="Inter,system-ui,sans-serif">{n}</text><text x="{tx2+31:.1f}" y="{py-16.5:.1f}" fill="#11161c" font-size="12.5" font-weight="600" font-family="Inter,system-ui,sans-serif">{txt}</text></g>')
    cls = "iso-house iso-hero-house" if mode == "hero" else "iso-house cfg-house"
    label = "3D-tekening: woning krijgt een steiger, wordt gereinigd, hervoegd en gekaleid" if mode == "hero" else "3D-voorbeeld van een woning met de gekozen gevelafwerking"
    return f'<svg class="{cls}" viewBox="-40 0 780 620" role="img" aria-label="{label}">{"".join(o)}</svg>'

# ---- iconen: vorm uit de pro-site, met textuur en licht erbovenop ----
_TEX = {"#b5583a": "url(#gzBrickL)", "#8f4029": "url(#gzBrickR)"}
_SHADE = {"#b5583a": "url(#gzShadeL)", "#e9dcc6": "url(#gzShadeL)", "#f4f1ec": "url(#gzShadeL)", "#b9bcbf": "url(#gzShadeL)", "#2b333c": "url(#gzShadeL)",
          "#8f4029": "url(#gzShadeR)", "#cdbb9d": "url(#gzShadeR)", "#dcd7cf": "url(#gzShadeR)", "#9da1a5": "url(#gzShadeR)", "#1d242b": "url(#gzShadeR)",
          "#cf7a5c": "url(#gzShadeT)", "#f4ece0": "url(#gzShadeT)", "#d4d6d8": "url(#gzShadeT)"}

def _realistic(svg):
    def add(m):
        tag = m.group(0)
        f = re.search(r'fill="(#[0-9a-f]{6})"', tag)
        if not f or "opacity" in tag: return tag
        extra = ""
        if f.group(1) in _TEX: extra += tag.replace(f.group(0), f'fill="{_TEX[f.group(1)]}"')
        if f.group(1) in _SHADE: extra += tag.replace(f.group(0), f'fill="{_SHADE[f.group(1)]}"')
        return tag + extra
    svg = re.sub(r'<polygon [^>]*/>', add, svg)
    # zachte slagschaduw onder het blok
    svg = svg.replace('viewBox="0 0 200 190" aria-hidden="true">', 'viewBox="0 0 200 190" aria-hidden="true"><ellipse cx="100" cy="150" rx="78" ry="24" fill="url(#gzShadow)"/>', 1)
    return svg

def icon(kind):
    extra = {"dak": _dak, "kit": _kit, "erker": _erker}
    if kind == "kalei":
        svg = pro_icon("kalei")
    else:
        svg = extra[kind]() if kind in extra else pro_icon(kind)
    return _realistic(svg)

def _frame(o, kind):
    return f'<svg class="iso-ico ico-{kind}" viewBox="0 0 200 190" aria-hidden="true">{"".join(o)}</svg>'

def _base(s, ox, oy):
    return [poly([(-.6, -.6, 0), (5.6, -.6, 0), (5.6, 3.6, 0), (-.6, 3.6, 0)], s, ox, oy, fill="#ece7df")]

def _dak():
    s, ox, oy = 17, 85, 95
    o = _base(s, ox, oy)
    o += _block(s, ox, oy, 5, 3, 3, "#e9dcc6", "#cdbb9d", "#f4ece0")
    roof = [(-.2, 3.3, 2.9), (5.2, 3.3, 2.9), (5.2, 1.5, 4.8), (-.2, 1.5, 4.8)]
    o.append(poly(roof, s, ox, oy, fill="#4a525b"))
    o.append(poly(roof, s, ox, oy, fill="url(#gzTiles)"))
    o.append(poly(roof, s, ox, oy, fill="url(#gzRoofLight)"))
    o.append(poly([(5, 0, 3), (5, 3, 3), (5, 1.5, 4.7)], s, ox, oy, fill="#cdbb9d"))
    o.append('<g class="i-clean">' + poly(roof, s, ox, oy, fill="#6f8a4c", opacity=".6") + '</g>')
    from gen3d import P as _P
    for i, x in enumerate((1, 2.4, 3.8)):
        a, b = _P(x, 3.9, 6, s, ox, oy)
        o.append(f'<circle class="drop d{i}" cx="{a:.1f}" cy="{b:.1f}" r="3.2" fill="#7fc3ea"/>')
    return _frame(o, "dak")

def _kit():
    s, ox, oy = 17, 85, 95
    o = _base(s, ox, oy)
    o += _block(s, ox, oy, 5, 3, 5, "#e9dcc6", "#cdbb9d", "#f4ece0")
    o.append(poly([(1, 3, 1.2), (4, 3, 1.2), (4, 3, 4), (1, 3, 4)], s, ox, oy, fill="#262c33"))
    o.append(poly([(1.15, 3, 1.35), (3.85, 3, 1.35), (3.85, 3, 3.85), (1.15, 3, 3.85)], s, ox, oy, fill="url(#gzGlass)"))
    a, b = P(1, 3, 1.2, s, ox, oy); c, d = P(4, 3, 1.2, s, ox, oy); e, f = P(4, 3, 4, s, ox, oy)
    o.append(f'<path class="i-bead" d="M{a:.1f},{b:.1f} L{c:.1f},{d:.1f} L{e:.1f},{f:.1f}" fill="none" stroke="#f6f3ee" stroke-width="3.2" stroke-linecap="round"/>')
    return _frame(o, "kit")

def _erker():
    s, ox, oy = 17, 85, 95
    o = _base(s, ox, oy)
    o += _block(s, ox, oy, 5, 3, 5, "#b5583a", "#8f4029", "#cf7a5c")
    o.append(poly([(1.2, 3, 1.6), (3.8, 3, 1.6), (3.8, 4, 1.8), (1.2, 4, 1.8)], s, ox, oy, fill="#e3dccf"))
    o.append(poly([(1.2, 4, 1.8), (3.8, 4, 1.8), (3.8, 4, 3.9), (1.2, 4, 3.9)], s, ox, oy, fill="#f2eee6"))
    o.append(poly([(1.5, 4, 2.1), (3.5, 4, 2.1), (3.5, 4, 3.6), (1.5, 4, 3.6)], s, ox, oy, fill="url(#gzGlass)"))
    o.append(poly([(3.8, 3, 1.8), (3.8, 4, 1.8), (3.8, 4, 3.9), (3.8, 3, 3.9)], s, ox, oy, fill="#d7cfc0"))
    o.append(poly([(1.1, 3, 3.9), (3.9, 3, 3.9), (3.9, 4.1, 3.9), (1.1, 4.1, 3.9)], s, ox, oy, fill="#59606a", class_="i-patch"))
    return _frame(o, "erker")
