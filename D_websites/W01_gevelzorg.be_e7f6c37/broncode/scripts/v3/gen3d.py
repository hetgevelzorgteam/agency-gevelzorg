# Isometrische 3D-tekeningen (SVG) voor GevelZorg Pro. Gegenereerd, geen externe bibliotheken.
import math

C30, S30 = math.cos(math.radians(30)), math.sin(math.radians(30))

def P(x, y, z, s, ox, oy):
    return (ox + (x - y) * C30 * s, oy + (x + y) * S30 * s - z * s)

def poly(pts, s, ox, oy, **attr):
    d = " ".join(f"{a:.1f},{b:.1f}" for a, b in (P(*p, s, ox, oy) for p in pts))
    at = " ".join(f'{k.rstrip("_").replace("_", "-")}="{v}"' for k, v in attr.items())
    return f'<polygon points="{d}" {at}/>'

def line(p1, p2, s, ox, oy, **attr):
    a, b = P(*p1, s, ox, oy), P(*p2, s, ox, oy)
    at = " ".join(f'{k.rstrip("_").replace("_", "-")}="{v}"' for k, v in attr.items())
    return f'<line x1="{a[0]:.1f}" y1="{a[1]:.1f}" x2="{b[0]:.1f}" y2="{b[1]:.1f}" {at}/>'

# kleuren (huisstijl: donker antraciet, baksteenrood, warm beige)
BR_L, BR_R, BR_T = "#b5583a", "#8f4029", "#cf7a5c"      # baksteen links/rechts/boven
BG_L, BG_R, BG_T = "#e9dcc6", "#cdbb9d", "#f4ece0"      # beige gevel
DK_L, DK_R, DK_T = "#2b333c", "#1d242b", "#3a444f"      # antraciet
GL = "#9fc3dc"; GL2 = "#7ea9c7"                          # glas
STEEL = "#e0a44a"                                        # steiger geel/oranje

def hero_building():
    """Appartementsgebouw dat zichzelf opbouwt: steiger komt op, gevel wordt schoongemaakt, hoogwerker beweegt."""
    s, ox, oy = 34, 300, 330
    W, D, H = 6, 5, 9
    o = []
    # schaduw / grond
    o.append(poly([(-1.5, -1.5, 0), (W + 3.5, -1.5, 0), (W + 3.5, D + 2.5, 0), (-1.5, D + 2.5, 0)], s, ox, oy, fill="#e8e4de", class_="g-ground"))
    o.append(poly([(W, 0, 0), (W + 2.2, 0.6, 0), (W + 2.2, D + 1.2, 0), (W, D, 0)], s, ox, oy, fill="#d9d3ca", opacity=".8"))
    # gebouw
    o.append('<g class="g-bld">')
    o.append(poly([(0, D, 0), (W, D, 0), (W, D, H), (0, D, H)], s, ox, oy, fill=BG_L))           # linkse gevel (y=D)
    o.append(poly([(W, 0, 0), (W, D, 0), (W, D, H), (W, 0, H)], s, ox, oy, fill=BG_R))           # rechtse gevel (x=W)
    o.append(poly([(0, 0, H), (W, 0, H), (W, D, H), (0, D, H)], s, ox, oy, fill=BG_T))           # dak
    o.append(poly([(0, 0, H), (W, 0, H), (W, 0, H + .35), (0, 0, H + .35)], s, ox, oy, fill=DK_R))
    o.append(poly([(0, 0, H + .35), (W, 0, H + .35), (W, D, H + .35), (0, D, H + .35)], s, ox, oy, fill=DK_T))
    o.append(poly([(0, D, H), (W, D, H), (W, D, H + .35), (0, D, H + .35)], s, ox, oy, fill=DK_L))
    o.append(poly([(W, 0, H), (W, D, H), (W, D, H + .35), (W, 0, H + .35)], s, ox, oy, fill=DK_R))
    # plint
    o.append(poly([(0, D, 0), (W, D, 0), (W, D, .6), (0, D, .6)], s, ox, oy, fill=DK_L))
    o.append(poly([(W, 0, 0), (W, D, 0), (W, D, .6), (W, 0, .6)], s, ox, oy, fill=DK_R))
    # ramen linkse gevel
    for fl in range(1, 9):
        z = fl * 0.98 + .25
        for i in range(4):
            x0 = .45 + i * 1.4
            o.append(poly([(x0, D, z), (x0 + .8, D, z), (x0 + .8, D, z + .55), (x0, D, z + .55)], s, ox, oy, fill=GL, class_="win"))
    # ramen + balkons rechtse gevel
    for fl in range(1, 9):
        z = fl * 0.98 + .25
        for j in range(3):
            y0 = .45 + j * 1.55
            o.append(poly([(W, y0, z), (W, y0 + .9, z), (W, y0 + .9, z + .6), (W, y0, z + .6)], s, ox, oy, fill=GL2, class_="win"))
        # balkonplaat
        o.append(poly([(W, .3, z - .12), (W + .45, .3, z - .12), (W + .45, D - .3, z - .12), (W, D - .3, z - .12)], s, ox, oy, fill="#f6f1e9"))
        o.append(poly([(W + .45, .3, z - .12), (W + .45, D - .3, z - .12), (W + .45, D - .3, z - .02), (W + .45, .3, z - .02)], s, ox, oy, fill="#bfb39d"))
        o.append(line((W + .45, .3, z + .3), (W + .45, D - .3, z + .3), s, ox, oy, stroke="#5c6670", stroke_width="1.2"))
    o.append('</g>')
    # vuil-laag op linkse gevel die wordt weggepoetst
    o.append('<g class="g-dirt">')
    o.append(poly([(0, D, .6), (W, D, .6), (W, D, H), (0, D, H)], s, ox, oy, fill="#6d6a55", opacity=".42"))
    for k in range(9):
        x = .3 + k * .66
        o.append(poly([(x, D, H), (x + .18, D, H), (x + .1, D, H - 1.6 - (k % 3) * .9), (x, D, H - 1.2)], s, ox, oy, fill="#4f4c3c", opacity=".35"))
    o.append('</g>')
    # schoonmaak-straal (beweegt over de gevel)
    nx, ny = P(W * .5, D + 1.6, H * .55, s, ox, oy)
    o.append(f'<g class="g-spray"><circle cx="{nx:.1f}" cy="{ny:.1f}" r="5" fill="{DK_T}"/><path d="M{nx:.1f},{ny:.1f} l-26,-16 l6,22 z" fill="#cfe8f7" opacity=".85"/><circle cx="{nx-22:.1f}" cy="{ny-6:.1f}" r="2.2" fill="#fff"/><circle cx="{nx-14:.1f}" cy="{ny+4:.1f}" r="1.8" fill="#fff"/></g>')
    # steiger op linkse gevel (lijnen die zich tekenen)
    o.append('<g class="g-scaf" fill="none" stroke="%s" stroke-width="2" stroke-linecap="round">' % STEEL)
    yy = D + .55
    for i in range(7):
        x = i * 1.0
        o.append(line((x, yy, 0), (x, yy, H + .2), s, ox, oy, class_="sc"))
    for fl in range(0, 10):
        z = fl * 0.98 + .1
        o.append(line((0, yy, z), (W, yy, z), s, ox, oy, class_="sc"))
    for i in range(6):
        for fl in range(0, 9, 2):
            o.append(line((i, yy, fl * .98 + .1), (i + 1, yy, (fl + 1) * .98 + .1), s, ox, oy, class_="sc", stroke_opacity=".55"))
    o.append('</g>')
    # hoogwerker rechts
    bx, by = W + 1.6, D * .55
    o.append('<g class="g-lift">')
    o.append(poly([(bx - .6, by - .4, 0), (bx + .6, by - .4, 0), (bx + .6, by + .4, 0), (bx - .6, by + .4, 0)], s, ox, oy, fill="#c0392b"))
    o.append(poly([(bx + .6, by - .4, 0), (bx + .6, by + .4, 0), (bx + .6, by + .4, .45), (bx + .6, by - .4, .45)], s, ox, oy, fill="#962d22"))
    o.append(poly([(bx - .6, by + .4, 0), (bx + .6, by + .4, 0), (bx + .6, by + .4, .45), (bx - .6, by + .4, .45)], s, ox, oy, fill="#b03526"))
    o.append(poly([(bx - .6, by - .4, .45), (bx + .6, by - .4, .45), (bx + .6, by + .4, .45), (bx - .6, by + .4, .45)], s, ox, oy, fill="#d9473a"))
    a, b = P(bx, by, .45, s, ox, oy)
    o.append(f'<g class="g-arm"><line class="arm-l" x1="{a:.1f}" y1="{b:.1f}" x2="{a:.1f}" y2="{b - 150:.1f}" stroke="#3a444f" stroke-width="5" stroke-linecap="round"/><g class="arm-p">')
    o.append(f'<g transform="translate({a:.1f},{b - 150:.1f})"><polygon points="-20,0 8,-12 22,-4 -6,8" fill="{STEEL}"/><polygon points="-20,0 -6,8 -6,14 -20,6" fill="#b97f2b"/><polygon points="-6,8 22,-4 22,2 -6,14" fill="#c98d35"/><circle cx="2" cy="-12" r="4.5" fill="#f2c18d"/><rect x="-1.5" y="-8" width="7" height="9" rx="2" fill="#e8662f"/></g></g></g>')
    o.append('</g>')
    # labels die verschijnen
    lab = []
    for txt, (x, y, z), cls in [("Gevelreiniging", (0.4, D, 7.2), "l1"), ("Voegwerk & herstel", (0.4, D, 4.4), "l2"), ("Coating & schilderwerk", (W, 1.0, 6.2), "l3")]:
        px, py = P(x, y, z, s, ox, oy)
        tx = px - 170 if cls != "l3" else px + 70
        lab.append(f'<g class="g-lab {cls}"><line x1="{px:.1f}" y1="{py:.1f}" x2="{tx + (150 if cls != "l3" else 0):.1f}" y2="{py - 18:.1f}" stroke="#11161c" stroke-width="1" stroke-dasharray="3 3"/><circle cx="{px:.1f}" cy="{py:.1f}" r="4" fill="#b5583a" stroke="#fff" stroke-width="2"/><rect x="{tx:.1f}" y="{py - 34:.1f}" width="150" height="30" rx="4" fill="#11161c"/><text x="{tx + 75:.1f}" y="{py - 14:.1f}" text-anchor="middle" fill="#fff" font-size="12.5" font-weight="600" font-family="Inter,system-ui,sans-serif">{txt}</text></g>')
    o += lab
    return f'<svg class="iso-hero" viewBox="-20 0 670 630" role="img" aria-label="3D-tekening: appartementsgebouw met gevelsteiger, gevelreiniging en hoogwerker">{"".join(o)}</svg>'

def _block(s, ox, oy, W, D, H, L, R, T, y0=0):
    return [poly([(0, y0 + D, 0), (W, y0 + D, 0), (W, y0 + D, H), (0, y0 + D, H)], s, ox, oy, fill=L),
            poly([(W, y0, 0), (W, y0 + D, 0), (W, y0 + D, H), (W, y0, H)], s, ox, oy, fill=R),
            poly([(0, y0, H), (W, y0, H), (W, y0 + D, H), (0, y0 + D, H)], s, ox, oy, fill=T)]

def icon(kind):
    s, ox, oy = 17, 85, 95
    o = []
    o.append(poly([(-.6, -.6, 0), (5.6, -.6, 0), (5.6, 3.6, 0), (-.6, 3.6, 0)], s, ox, oy, fill="#ece7df"))
    if kind == "reiniging":
        o += _block(s, ox, oy, 5, 3, 5, BR_L, BR_R, BR_T)
        o.append(f'<g class="i-clean">' + poly([(0, 3, 0), (5, 3, 0), (5, 3, 5), (0, 3, 5)], s, ox, oy, fill="#5a5644", opacity=".55") + '</g>')
        for i, x in enumerate((1, 2.4, 3.8)):
            a, b = P(x, 3.9, 6, s, ox, oy)
            o.append(f'<circle class="drop d{i}" cx="{a:.1f}" cy="{b:.1f}" r="3.2" fill="#7fc3ea"/>')
    elif kind == "voegwerk":
        o += _block(s, ox, oy, 5, 3, 5, BR_L, BR_R, BR_T)
        for z in range(1, 10):
            o.append(line((0, 3, z * .5), (5, 3, z * .5), s, ox, oy, stroke="#efe6d8", stroke_width="1.6"))
            o.append(line((5, 0, z * .5), (5, 3, z * .5), s, ox, oy, stroke="#d9cbb6", stroke_width="1.4"))
        a, b = P(4.2, 3.3, 3.3, s, ox, oy)
        o.append(f'<g class="i-tool"><rect x="{a - 4:.1f}" y="{b - 22:.1f}" width="8" height="24" rx="2" fill="{DK_T}" transform="rotate(-35 {a:.1f} {b:.1f})"/><rect x="{a - 2:.1f}" y="{b:.1f}" width="14" height="5" rx="1.5" fill="#9aa3ab" transform="rotate(-35 {a:.1f} {b:.1f})"/></g>')
    elif kind == "kalei":
        # rode baksteen met voegen, daarna een dunne kalklaag in borstelbanen: de steen blijft zichtbaar
        o += _block(s, ox, oy, 5, 3, 5, BR_L, BR_R, BR_T)
        rows = 12; hz = 5 / rows
        for r in range(1, rows):
            o.append(line((0, 3, r * hz), (5, 3, r * hz), s, ox, oy, stroke="#e6d6c2", stroke_width="1.1"))
            o.append(line((5, 0, r * hz), (5, 3, r * hz), s, ox, oy, stroke="#c9b49c", stroke_width="1"))
        for r in range(rows):
            off = .5 if r % 2 else 0
            x = off + 1
            while x < 5:
                o.append(line((x, 3, r * hz), (x, 3, (r + 1) * hz), s, ox, oy, stroke="#e6d6c2", stroke_width="1"))
                x += 1
            for y in ((.25, 1.25, 2.25) if r % 2 else (.75, 1.75, 2.75)):
                o.append(line((5, y, r * hz), (5, y, (r + 1) * hz), s, ox, oy, stroke="#c9b49c", stroke_width=".9"))
        # kalklaag in 5 banen, ongelijk dekkend zoals echte kalei
        ops = (".82", ".72", ".85", ".76", ".8")
        for i in range(5):
            o.append(f'<g class="lw" style="animation-delay:{i * .55:.2f}s">' + poly([(i, 3, 0), (i + 1, 3, 0), (i + 1, 3, 5), (i, 3, 5)], s, ox, oy, fill="#f4efe4", opacity=ops[i]) + '</g>')
        o.append('<g class="lw lw-r" style="animation-delay:2.9s">' + poly([(5, 0, 0), (5, 3, 0), (5, 3, 5), (5, 0, 5)], s, ox, oy, fill="#e9e2d4", opacity=".66") + '</g>')
        o.append('<g class="lw lw-r" style="animation-delay:2.9s">' + poly([(0, 0, 5), (5, 0, 5), (5, 3, 5), (0, 3, 5)], s, ox, oy, fill="#f7f3ea", opacity=".7") + '</g>')
        # brede kalkborstel die van links naar rechts strijkt
        a, b = P(0.5, 3.5, 3.2, s, ox, oy)
        o.append(f'<g class="i-brush"><rect x="{a - 9:.1f}" y="{b - 4:.1f}" width="18" height="10" rx="2" fill="#c49a62"/><rect x="{a - 10:.1f}" y="{b + 5:.1f}" width="20" height="9" rx="1" fill="#efe9dc"/><rect x="{a - 2.5:.1f}" y="{b - 26:.1f}" width="5" height="23" rx="2" fill="#8a6440"/></g>')
    elif kind == "coating":
        o += _block(s, ox, oy, 5, 3, 5, BG_L, BG_R, BG_T)
        o.append('<g class="i-paint">' + poly([(0, 3, 0), (5, 3, 0), (5, 3, 5), (0, 3, 5)], s, ox, oy, fill="#4f7a94") + '</g>')
        a, b = P(2.5, 3.6, 4.5, s, ox, oy)
        o.append(f'<g class="i-roller"><rect x="{a - 16:.1f}" y="{b - 7:.1f}" width="32" height="12" rx="5" fill="#4f7a94"/><path d="M{a + 16:.1f},{b - 1:.1f} h8 v22" stroke="{DK_T}" stroke-width="3" fill="none"/></g>')
    elif kind == "beton":
        o += _block(s, ox, oy, 5, 3, 4, "#b9bcbf", "#9da1a5", "#d4d6d8")
        o += [poly([(5, -.2, 2.4), (6.4, -.2, 2.4), (6.4, 3.2, 2.4), (5, 3.2, 2.4)], s, ox, oy, fill="#e3e4e5"),
              poly([(5, 3.2, 2.1), (6.4, 3.2, 2.1), (6.4, 3.2, 2.4), (5, 3.2, 2.4)], s, ox, oy, fill="#a9adb1"),
              poly([(6.4, -.2, 2.1), (6.4, 3.2, 2.1), (6.4, 3.2, 2.4), (6.4, -.2, 2.4)], s, ox, oy, fill="#8d9296")]
        o.append('<g class="i-patch">' + poly([(5.6, 1, 2.42), (6.2, 1, 2.42), (6.2, 2.2, 2.42), (5.6, 2.2, 2.42)], s, ox, oy, fill="#b5583a") + '</g>')
    elif kind == "isolatie":
        o.append('<g class="i-l1">' + "".join(_block(s, ox, oy, 5, .9, 5, "#b9bcbf", "#9da1a5", "#d4d6d8", 0)) + '</g>')
        o.append('<g class="i-l2">' + "".join(_block(s, ox, oy, 5, .8, 5, "#f3d36b", "#d8b54c", "#f8e49a", 1.05)) + '</g>')
        o.append('<g class="i-l3">' + "".join(_block(s, ox, oy, 5, .35, 5, BR_L, BR_R, BR_T, 2.0)) + '</g>')
    elif kind == "industrie":
        o += _block(s, ox, oy, 5.5, 3.4, 3, DK_L, DK_R, DK_T)
        for x in (0.6, 1.9, 3.2, 4.5):
            o.append(poly([(x, 3.4, .1), (x + .9, 3.4, .1), (x + .9, 3.4, 1.6), (x, 3.4, 1.6)], s, ox, oy, fill="#5c6670"))
        a, b = P(1, 1.2, 3, s, ox, oy)
        o.append(f'<g class="i-fan"><circle cx="{a:.1f}" cy="{b - 8:.1f}" r="7" fill="{STEEL}"/><rect x="{a - 1.5:.1f}" y="{b - 15:.1f}" width="3" height="14" fill="#fff"/></g>')
    elif kind == "schilder":
        o += _block(s, ox, oy, 5, 3, 5, "#f4f1ec", "#dcd7cf", "#fbf9f6")
        o.append(poly([(1, 3, 1.2), (2.4, 3, 1.2), (2.4, 3, 3.8), (1, 3, 3.8)], s, ox, oy, fill="#6b4b33"))
        o.append(poly([(3, 3, 2.2), (4.4, 3, 2.2), (4.4, 3, 3.8), (3, 3, 3.8)], s, ox, oy, fill=GL))
        o.append('<g class="i-paint">' + poly([(0, 3, 0), (5, 3, 0), (5, 3, 5), (0, 3, 5)], s, ox, oy, fill="#b5583a", opacity=".18") + '</g>')
    return f'<svg class="iso-ico ico-{kind}" viewBox="0 0 200 190" aria-hidden="true">{"".join(o)}</svg>'

if __name__ == "__main__":
    open("/tmp/nf/hero.svg", "w").write(hero_building())
    print(len(hero_building()))
