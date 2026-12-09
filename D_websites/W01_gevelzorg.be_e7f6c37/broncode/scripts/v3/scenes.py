# Volwaardige 3D-scènes per renovatiepakket (isometrisch SVG, eigen tekening).
# Elke scène is een stuk gevel als architectuurmaquette, met doorsnede, en toont stap voor stap het werk.
# De stap staat in data-stage op de omhullende .scene (0 = vandaag, 1..4 = stappen); CSS doet de rest.
import math, random

C, S = math.cos(math.radians(30)), math.sin(math.radians(30))
s = 58.0
W, H, T = 7.0, 19 * 0.27, 0.9            # breedte, hoogte (19 lagen), dikte van de muur
CH, BL = 0.27, 0.62                       # laaghoogte en steenlengte incl. voeg
J = 0.05                                  # voegbreedte
WX0, WX1, WZ0, WZ1 = 2.48, 4.6, 5 * CH, 14 * CH   # raamopening
OX, OY = 120.0, 380.0

def P(x, y, z): return (OX + (x - y) * C * s, OY + (x + y) * S * s - z * s)
def pts(L): return " ".join(f"{a:.1f},{b:.1f}" for a, b in (P(*p) for p in L))
def poly(L, **a):
    at = " ".join(f'{k.rstrip("_").replace("_", "-")}="{v}"' for k, v in a.items())
    return f'<polygon points="{pts(L)}" {at}/>'
def f2(v): return f"{v:.3f}".rstrip("0").rstrip(".")

# affiene afbeelding van een vlak naar het scherm, zodat we in vlakcoördinaten kunnen tekenen
def m_front(y):   # vlak y=cte, u=x, v=z
    return f'matrix({f2(C*s)},{f2(S*s)},0,{f2(-s)},{f2(OX - y*C*s)},{f2(OY + y*S*s)})'
def m_side(x):    # vlak x=cte, u=y, v=z
    return f'matrix({f2(-C*s)},{f2(S*s)},0,{f2(-s)},{f2(OX + x*C*s)},{f2(OY + x*S*s)})'
def m_top(z):     # vlak z=cte, u=x, v=y
    return f'matrix({f2(C*s)},{f2(S*s)},{f2(-C*s)},{f2(S*s)},{f2(OX)},{f2(OY - z*s)})'
def G(m, inner, cls="", extra=""):
    c = f' class="{cls}"' if cls else ""
    return f'<g transform="{m}"{c}{extra}>{inner}</g>'
def R(x, y, w, h, fill, **a):
    at = "".join(f' {k.rstrip("_").replace("_", "-")}="{v}"' for k, v in a.items())
    return f'<rect x="{f2(x)}" y="{f2(y)}" width="{f2(w)}" height="{f2(h)}" fill="{fill}"{at}/>'

RED = ["#9c4a32", "#a65237", "#8e432d", "#b05a3c", "#93492f", "#86402b", "#a8583b", "#9a5034", "#b4633f"]
OLD = ["#7f4a36", "#8a503a", "#744331", "#93583f", "#6f412f", "#865040", "#7a4837"]
YEL = ["#c9a46a", "#bf9a62", "#d0ae76", "#b8915a", "#c4a26f"]
STRIP = ["#8a7b6c", "#7d6f61", "#958676", "#6f6356", "#a09080", "#857565", "#7a6a5c"]

def bricks(pal, seed, hole=True, x0=0.0, x1=W, rows=19, pal2=None, split=None, cls_row=False):
    """Stenen in halfsteensverband op een vlak (vlakcoördinaten u=x, v=z). Raamopening blijft vrij."""
    rnd = random.Random(seed); out = []
    for r in range(rows):
        z = r * CH; row = []
        off = (BL / 2) if r % 2 else 0.0
        x = x0 - off
        while x < x1:
            a, b = max(x, x0), min(x + BL - J, x1)
            segs = [(a, b)]
            if hole and WZ0 <= z < WZ1:
                segs = []
                if a < WX0: segs.append((a, min(b, WX0 - J / 2)))
                if b > WX1: segs.append((max(a, WX1 + J / 2), b))
            for (p, q) in segs:
                if q - p < 0.06: continue
                pal_ = pal2 if (pal2 and split and p > split + rnd.uniform(-.6, .6)) else pal
                col = rnd.choice(pal_)
                row.append(R(p, z + J / 2, q - p, CH - J, col))
            x += BL
        out.append(f'<g class="row" style="--i:{r}">' + "".join(row) + '</g>' if cls_row else "".join(row))
    return "".join(out)

def section_lines(y0, y1, color="#e9dfcf", op=".7"):
    """Voeglijnen in een doorsnede (vlak x=W): horizontale lijnen per laag."""
    return "".join(R(y0, r * CH, y1 - y0, J * .8, color, opacity=op) for r in range(20))

def defs(k):
    return (f'<defs>'
            f'<linearGradient id="{k}Lf" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset=".5" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".22"/></linearGradient>'
            f'<linearGradient id="{k}Ao" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".28"/><stop offset=".12" stop-color="#000" stop-opacity="0"/></linearGradient>'
            f'<linearGradient id="{k}Gl" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#e8f2f8"/><stop offset=".4" stop-color="#9dbdd2"/><stop offset=".7" stop-color="#6c8fa8"/><stop offset="1" stop-color="#4a6880"/></linearGradient>'
            f'<linearGradient id="{k}Go" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#c9d3c5"/><stop offset=".5" stop-color="#8d9c8f"/><stop offset="1" stop-color="#5f6e64"/></linearGradient>'
            f'<linearGradient id="{k}Dirt" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="{f2(H)}"><stop offset="0" stop-color="#4e5a3a" stop-opacity=".55"/><stop offset=".3" stop-color="#4b4a3c" stop-opacity=".28"/><stop offset=".75" stop-color="#3d3b33" stop-opacity=".22"/><stop offset="1" stop-color="#2f2d28" stop-opacity=".42"/></linearGradient>'
            f'<radialGradient id="{k}Sh" cx=".5" cy=".5" r=".5"><stop offset="0" stop-color="#0b0f13" stop-opacity=".45"/><stop offset=".7" stop-color="#0b0f13" stop-opacity=".12"/><stop offset="1" stop-color="#0b0f13" stop-opacity="0"/></radialGradient>'
            f'<linearGradient id="{k}Ins" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f1ead0"/><stop offset="1" stop-color="#d9cfa9"/></linearGradient>'
            f'<pattern id="{k}Foam" width=".5" height=".5" patternUnits="userSpaceOnUse"><circle cx=".12" cy=".14" r=".03" fill="#b9ad84" opacity=".6"/><circle cx=".36" cy=".33" r=".025" fill="#b9ad84" opacity=".5"/><circle cx=".27" cy=".06" r=".02" fill="#fff" opacity=".6"/></pattern>'
            f'<clipPath id="{k}Cf"><path clip-rule="evenodd" d="M0 0H{f2(W)}V{f2(H)}H0Z M{f2(WX0)} {f2(WZ0)}V{f2(WZ1)}H{f2(WX1)}V{f2(WZ0)}Z"/></clipPath>'
            f'</defs>')

def ground(k, extra_front=0.0):
    o = []
    o.append(poly([(-.9, -T - .5, 0), (W + .7, -T - .5, 0), (W + .7, 1.7, 0), (-.9, 1.7, 0)], fill="#d9d2c6"))
    o.append(poly([(W + .7, -T - .5, 0), (W + .7, 1.7, 0), (W + .7, 1.7, -.25), (W + .7, -T - .5, -.25)], fill="#a59d90"))
    o.append(poly([(-.9, 1.7, 0), (W + .7, 1.7, 0), (W + .7, 1.7, -.25), (-.9, 1.7, -.25)], fill="#bdb5a8"))
    # tegels van het terras
    o.append(G(m_top(0), "".join(R(-.9 + i * .86, .05 + extra_front, .82, 1.6 - extra_front, "#cfc7b9" if i % 2 else "#d6cfc2") for i in range(10)), extra=f' clip-path="none"'))
    cx, cy = P(W * .55, .3, 0)
    o.append(f'<ellipse cx="{cx:.1f}" cy="{cy + 10:.1f}" rx="300" ry="100" fill="url(#{k}Sh)"/>')
    return "".join(o)

def wall_body(k, pal, seed, mortar_cls="mortar", pal2=None, split=None, joint_col="#c9bca8"):
    """Bestaande muur: bovenvlak, doorsnede rechts, voorgevel met stenen, raamopening met dag."""
    o = []
    # bovenvlak (doorsnede bovenaan)
    o.append(G(m_top(H), R(0, -T, W, T, "#c98a6e") + "".join(R(i * BL, -T, J, T, "#e2d2bf", opacity=".7") for i in range(1, 12)) + R(0, -T, W, T, "#fff", opacity=".12")))
    # doorsnede rechts
    o.append(G(m_side(W), R(-T, 0, T, H, "#8d4a33") + section_lines(-T, 0) + R(-T, 0, T, H, "#000", opacity=".18")))
    # voorgevel: voeg (mortel) + stenen + licht
    face = R(0, 0, W, H, joint_col, class_=mortar_cls) + f'<g class="bricks">{bricks(pal, seed, pal2=pal2, split=split)}</g>'
    face += R(0, 0, W, H, f"url(#{k}Lf)") + R(0, 0, W, H, f"url(#{k}Ao)")
    o.append(G(m_front(0), face, extra=f' clip-path="url(#{k}Cf)"'))
    return "".join(o)

def opening(k, y_back, y_front, jamb="#9a5a40", sill="#b8b0a2", cls=""):
    """Dag van de raamopening: zijkant (x=WX0) en onderkant (z=WZ0) tussen y_back en y_front."""
    c = f' class="{cls}"' if cls else ""
    return (f'<g{c}>' + G(m_side(WX0), R(y_back, WZ0, y_front - y_back, WZ1 - WZ0, jamb) + R(y_back, WZ0, y_front - y_back, WZ1 - WZ0, "#000", opacity=".25"))
            + G(m_top(WZ0), R(WX0, y_back, WX1 - WX0, y_front - y_back, sill)) + '</g>')

def window(k, y, style="old", cls=""):
    fr = {"old": "#6b4a33", "new": "#2b3136"}[style]
    gl = f"url(#{k}Go)" if style == "old" else f"url(#{k}Gl)"
    t = .14 if style == "old" else .08
    w, h = WX1 - WX0, WZ1 - WZ0
    inner = R(WX0, WZ0, w, h, fr)
    mid = WX0 + w / 2
    inner += R(WX0 + t, WZ0 + t, w / 2 - t * 1.5, h - 2 * t, gl) + R(mid + t / 2, WZ0 + t, w / 2 - t * 1.5, h - 2 * t, gl)
    if style == "old":
        inner += R(WX0 + t, WZ0 + h * .66, w - 2 * t, .07, fr)
    inner += f'<path d="M{f2(WX0 + .3)} {f2(WZ0 + .3)}L{f2(WX0 + .6)} {f2(WZ0 + .3)}L{f2(WX0 + .95)} {f2(WZ1 - .3)}L{f2(WX0 + .65)} {f2(WZ1 - .3)}Z" fill="#fff" opacity=".22"/>'
    if style == "new":
        inner += f'<rect class="glint" x="{f2(WX0)}" y="{f2(WZ0)}" width=".35" height="{f2(h)}" fill="#fff" opacity=".0"/>'
    c = f' class="{cls}"' if cls else ""
    return f'<g{c}>' + G(m_front(y), inner) + '</g>'

def sill(y_front, cls="", col="#e9e4da"):
    x0, x1, z = WX0 - .12, WX1 + .12, WZ0
    c = f' class="{cls}"' if cls else ""
    return (f'<g{c}>' + poly([(x0, y_front - .1, z), (x1, y_front - .1, z), (x1, y_front + .2, z - .05), (x0, y_front + .2, z - .05)], fill=col)
            + poly([(x0, y_front + .2, z - .05), (x1, y_front + .2, z - .05), (x1, y_front + .2, z - .17), (x0, y_front + .2, z - .17)], fill="#bdb5a8")
            + poly([(x1, y_front - .1, z), (x1, y_front + .2, z - .05), (x1, y_front + .2, z - .17), (x1, y_front - .1, z - .12)], fill="#a59d90") + '</g>')

def plants():
    o = []
    for (x, y, r) in ((-0.5, .7, 22), (W + .35, 1.2, 26), (-.3, 1.45, 16)):
        a, b = P(x, y, 0)
        o.append(f'<g class="plant"><ellipse cx="{a + 6:.1f}" cy="{b + 3:.1f}" rx="{r * 1.2:.0f}" ry="{r * .35:.0f}" fill="#000" opacity=".15"/>'
                 f'<circle cx="{a - r * .4:.1f}" cy="{b - r * .6:.1f}" r="{r * .7:.0f}" fill="#5f8a4a"/><circle cx="{a + r * .4:.1f}" cy="{b - r * .7:.1f}" r="{r * .75:.0f}" fill="#6f9a55"/><circle cx="{a:.1f}" cy="{b - r * 1.15:.1f}" r="{r * .7:.0f}" fill="#86b067"/></g>')
    return "".join(o)

def drops(k, n=9):
    """Waterdruppels die afparelen (stap impregneren / waterafstotend)."""
    rnd = random.Random(7); o = []
    for i in range(n):
        x, z = rnd.uniform(.4, W - .4), rnd.uniform(H * .45, H - .3)
        if WX0 - .2 < x < WX1 + .2 and WZ0 - .2 < z < WZ1 + .3: x = WX1 + .5 + (i % 3) * .5
        a, b = P(x, 0.02, z)
        o.append(f'<g class="drop" style="--d:{i * .37:.2f}s;--x:{a:.1f}px;--y:{b:.1f}px"><path d="M0 -7 C4 -1 5 2 5 4 A5 5 0 0 1 -5 4 C-5 2 -4 -1 0 -7Z" fill="#9fd3f2" stroke="#fff" stroke-width="1" stroke-opacity=".8"/><circle cx="-1.6" cy="2.2" r="1.3" fill="#fff" opacity=".85"/></g>')
    return '<g class="drops">' + "".join(o) + '</g>'

def wrap(k, inner, label):
    # viewBox: ruim rond de maquette
    return (f'<svg class="scene-svg" viewBox="40 10 560 640" role="img" aria-label="{label}">' + defs(k) + inner + '</svg>')

def dirt_bands(k, n=6, cls="dirt"):
    """Vuil in horizontale banden (worden van boven naar onder weggewerkt)."""
    o = []
    hb = H / n
    for i in range(n):
        z0 = H - (i + 1) * hb
        o.append(f'<g class="band" style="--i:{i}">' + R(0, z0, W, hb + .01, f"url(#{k}Dirt)") + '</g>')
    # zwarte strepen onder de dorpel en bovenaan
    rnd = random.Random(3)
    streaks = "".join(f'<path d="M{f2(x)} {f2(WZ0 - .05)}l.08 0l-.03 -{f2(rnd.uniform(.6, 1.2))}z" fill="#2c2a25" opacity=".45"/>' for x in [WX0 + .2 + i * .35 for i in range(6)])
    streaks += "".join(f'<path d="M{f2(x)} {f2(H)}l.1 0l-.04 -{f2(rnd.uniform(.5, 1.1))}z" fill="#2c2a25" opacity=".35"/>' for x in [.3, 1.2, 1.9, 5.1, 5.9, 6.6])
    o.append(f'<g class="streaks">{streaks}</g>')
    # groene aanslag onderaan
    o.append(f'<g class="moss">' + R(0, 0, W, .55, "#4f6b37", opacity=".38") + "".join(f'<ellipse cx="{f2(x)}" cy=".5" rx=".5" ry=".22" fill="#5d7a3f" opacity=".35"/>' for x in (.4, 1.6, 2.9, 5.0, 6.4)) + '</g>')
    return G(m_front(0.001), f'<g class="{cls}" clip-path="url(#{k}Cf)">' + "".join(o) + '</g>')

def crack():
    d = "M1.25 4.6 L1.5 4.05 L1.32 3.5 L1.7 2.95 L1.55 2.4 L1.95 1.9 L1.8 1.4"
    return f'<path class="crack" d="{d}" fill="none" stroke="#231d18" stroke-width=".045" stroke-linecap="round" stroke-linejoin="round"/>'

# ---------------- scènes ----------------
def scene_isolatie():
    k = "si"; o = [ground(k, .7)]
    o.append(wall_body(k, OLD, 11))
    o.append(opening(k, -.45, 0, cls="op-old"))
    o.append(window(k, -.45, "old", "win-old"))
    o.append(sill(0, "sill-old"))
    # warmteverlies: golven die uit de muur ontsnappen
    hw = []
    for i, (x, z) in enumerate(((1.0, 3.9), (5.6, 4.2), (1.4, 1.6), (5.4, 1.8), (3.5, 4.6))):
        a, b = P(x, .1, z)
        hw.append(f'<g class="heat" style="--d:{i * .45:.2f}s" transform="translate({a:.1f},{b:.1f})"><path d="M0 0 q-10 6 -20 2 t-20 4 t-20 2" fill="none" stroke="#ef6b3a" stroke-width="5" stroke-linecap="round"/><path d="M-58 6 l-12 2 l9 -9" fill="none" stroke="#ef6b3a" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/></g>')
    o.append('<g class="heats">' + "".join(hw) + '</g>')
    # isolatieplaten (4 platen, schuiven één voor één aan)
    yi = .55
    panels = [(0, 0, 3.5, H / 2), (3.5, 0, W - 3.5, H / 2), (0, H / 2, 3.5, H / 2), (3.5, H / 2, W - 3.5, H / 2)]
    ins = []
    for i, (x, z, w, h) in enumerate(panels):
        body = R(x + .015, z + .015, w - .03, h - .03, f"url(#{k}Ins)") + R(x, z, w, h, f"url(#{k}Foam)") + R(x, z, w, h, f"url(#{k}Lf)")
        ins.append(f'<g class="panel" style="--i:{i}">' + G(m_front(yi), f'<g clip-path="url(#{k}Cf)">{body}</g>') + '</g>')
    ins_side = G(m_side(W), R(0, 0, yi, H, "#d8cda4") + "".join(R(0, z, yi, .02, "#b9ad84") for z in (H / 2,)) + R(0, 0, yi, H, "#000", opacity=".14"))
    ins_top = G(m_top(H), R(0, 0, W, yi, "#efe7c8"))
    o.append('<g class="l-ins">' + ins_side + ins_top + "".join(ins) + opening(k, 0, yi, jamb="#d8cda4", sill="#e3d9b4") + '</g>')
    # steenstrips: laag per laag van onder naar boven
    ys = yi + .08
    strips = G(m_front(ys), f'<g clip-path="url(#{k}Cf)">' + R(0, 0, W, H, "#cfc6b8", class_="sj") + bricks(STRIP, 5, cls_row=True) + R(0, 0, W, H, f"url(#{k}Lf)", class_="sl") + '</g>')
    s_side = G(m_side(W), R(yi, 0, .08, H, "#6f6356") + R(yi, 0, .08, H, "#000", opacity=".2"))
    s_top = G(m_top(H), R(0, yi, W, .08, "#7d6f61"))
    o.append('<g class="l-strip">' + s_side + s_top + strips + opening(k, yi, ys, jamb="#7d6f61", sill="#8a7b6c") + '</g>')
    # nieuwe ramen en dorpel in het isolatievlak
    o.append(window(k, .25, "new", "win-new"))
    o.append(sill(ys, "sill-new", "#4a5157"))
    # warm interieurlicht
    a, b = P((WX0 + WX1) / 2, .25, (WZ0 + WZ1) / 2)
    o.append(f'<g class="warm"><ellipse cx="{a:.1f}" cy="{b:.1f}" rx="60" ry="70" fill="#ffc46b" opacity=".35"/></g>')
    o.append(plants())
    return wrap(k, "".join(o), "3D-scène: een woning krijgt isolatie aan de buitenkant, steenstrips en nieuwe ramen")

def scene_karakter():
    k = "sk"; o = [ground(k)]
    o.append(wall_body(k, RED, 21, joint_col="#a69c8c"))
    o.append(opening(k, -.4, 0))
    o.append(window(k, -.4, "new"))
    # beschadigde steen en barst
    dmg = G(m_front(.002), f'<g class="damage">{crack()}<path d="M5.05 2.2 L5.6 2.2 L5.62 2.4 L5.4 2.43 L5.2 2.35 L5.05 2.42Z" fill="#5d2f20"/></g>'
            f'<g class="repair">{R(5.03, 2.2 + J / 2, BL - J, CH - J, "#a95a3c")}</g>')
    o.append(dmg)
    # vuil
    o.append(dirt_bands(k))
    o.append(sill(0, "", "#d7d1c6"))
    # slijptol op voeg (stap 1)
    a, b = P(.4, .05, 3 * CH)
    o.append(f'<g class="tool grinder" style="--tx:{5.8 * C * s:.1f}px;--ty:{5.8 * S * s:.1f}px"><g transform="translate({a:.1f},{b:.1f})"><circle r="11" fill="#c6ccd1" stroke="#59616a" stroke-width="2"/><rect x="4" y="-22" width="34" height="13" rx="5" fill="#e8662f" transform="rotate(-20)"/>'
             + "".join(f'<line class="spark" style="--r:{-60 + i * 22}deg" x1="0" y1="0" x2="-16" y2="0" stroke="#ffcf5a" stroke-width="2" stroke-linecap="round"/>' for i in range(6)) + '</g></g>')
    # zandstraalpistool (stap 2)
    a, b = P(-.1, .9, H - .2)
    o.append(f'<g class="tool blaster"><g transform="translate({a:.1f},{b:.1f})"><path d="M0 0 l60 -14 l6 14 l-60 14z" fill="#d4c9b5" opacity=".55"/>'
             + "".join(f'<circle class="grain" style="--d:{i * .11:.2f}s" cx="{8 + i * 6}" cy="{(i % 3 - 1) * 4}" r="{1.4 + (i % 2)}" fill="#f1e8d6"/>' for i in range(9))
             + '<rect x="-30" y="-6" width="30" height="12" rx="4" fill="#2b333c"/></g></g>')
    # spuit voor impregnatie (stap 4)
    o.append(drops(k))
    o.append(plants())
    return wrap(k, "".join(o), "3D-scène: oude voegen eruit, gevel reinigen, herstellen, nieuw voegwerk en impregnatie")

def scene_kalei():
    k = "sl"; o = [ground(k)]
    o.append(wall_body(k, RED, 31, pal2=YEL, split=3.9, joint_col="#bfb3a1"))
    o.append(opening(k, -.4, 0))
    o.append(window(k, -.4, "new"))
    # herstelde plek en wat vuil
    o.append(dirt_bands(k, 3, "dirt light"))
    # afplakband rond het raam
    tape = (R(WX0 - .06, WZ0 - .06, WX1 - WX0 + .12, .06, "#4e8fd1") + R(WX0 - .06, WZ1, WX1 - WX0 + .12, .06, "#4e8fd1")
            + R(WX0 - .06, WZ0, .06, WZ1 - WZ0, "#4e8fd1") + R(WX1, WZ0, .06, WZ1 - WZ0, "#4e8fd1"))
    # kalei: penseelstreken (twee lagen)
    def strokes(cls, op, seed):
        rnd = random.Random(seed); ps = []
        for i in range(12):
            z = H - .25 - i * .44
            d = f"M-.4 {f2(z)} C1.5 {f2(z + rnd.uniform(-.25, .25))} 3 {f2(z + rnd.uniform(-.25, .25))} 4.2 {f2(z)} S6.5 {f2(z + rnd.uniform(-.2, .2))} 7.6 {f2(z)}"
            o_ = float(op) * rnd.uniform(.75, 1.15)
            ps.append(f'<path d="{d}" pathLength="1" style="--i:{i}" fill="none" stroke="#f5f1ea" stroke-opacity="{o_:.2f}" stroke-width=".62" stroke-linecap="round"/>')
        return f'<g class="{cls}">' + "".join(ps) + '</g>'
    brush = "".join(f'<path d="M{f2(x)} 0V{f2(H)}" stroke="#fff" stroke-opacity=".08" stroke-width=".02"/>' for x in [i * .17 for i in range(42)])
    o.append(G(m_front(.003), f'<g clip-path="url(#{k}Cf)">' + strokes("coat1", ".34", 1) + strokes("coat2", ".40", 2) + f'<g class="brushtex">{brush}</g></g>' + f'<g class="tape">{tape}</g>'))
    # borstel die meebeweegt
    a, b = P(-.2, .2, H - .3)
    o.append(f'<g class="tool brush" style="--tx:{7 * C * s:.1f}px;--ty:{7 * S * s:.1f}px;--dz:{(H - .6) * s:.1f}px"><g transform="translate({a:.1f},{b:.1f})"><rect x="-4" y="-30" width="8" height="26" rx="3" fill="#a07a52"/><rect x="-12" y="-6" width="24" height="10" rx="2" fill="#5a4a3a"/><rect x="-12" y="3" width="24" height="7" fill="#f2eee6"/></g></g>')
    o.append(sill(0, "", "#e9e4da"))
    # zonlicht dat over het resultaat schuift
    o.append(G(m_front(.004), f'<g clip-path="url(#{k}Cf)"><g class="sun"><rect x="-2" y="0" width="1.4" height="{f2(H)}" fill="#fff" opacity=".4" transform="skewX(-20)"/></g></g>'))
    o.append(plants())
    return wrap(k, "".join(o), "3D-scène: een bakstenen gevel wordt voorbereid en in twee lagen gekaleid")

def scene_coating():
    k = "sc"; o = [ground(k)]
    # oude pleister/geschilderde gevel
    o.append(G(m_top(H), R(0, -T, W, T, "#d8cfbf")))
    o.append(G(m_side(W), R(-T, 0, T, H, "#b9ad98") + R(-T, 0, T, H, "#000", opacity=".14")))
    base = R(0, 0, W, H, "#d9ccb2")
    rnd = random.Random(4)
    patches = "".join(f'<ellipse cx="{f2(rnd.uniform(.3, 6.7))}" cy="{f2(rnd.uniform(.5, 4.8))}" rx="{f2(rnd.uniform(.3, .8))}" ry="{f2(rnd.uniform(.2, .5))}" fill="#bfae8e" opacity=".55"/>' for _ in range(10))
    cracks = ('<g class="cracks"><path d="M.9 4.7 L1.2 4.1 L1.05 3.6 L1.4 3.0" fill="none" stroke="#5c5244" stroke-width=".035"/>'
              '<path d="M5.4 1.2 L5.7 1.8 L5.55 2.3 L5.9 2.9" fill="none" stroke="#5c5244" stroke-width=".035"/><path d="M3.2 .3 L3.5 .9 L3.35 1.2" fill="none" stroke="#5c5244" stroke-width=".03"/></g>')
    fill = ('<g class="filler"><path d="M.9 4.7 L1.2 4.1 L1.05 3.6 L1.4 3.0" fill="none" stroke="#f1ece2" stroke-width=".14" stroke-linecap="round"/>'
            '<path d="M5.4 1.2 L5.7 1.8 L5.55 2.3 L5.9 2.9" fill="none" stroke="#f1ece2" stroke-width=".14" stroke-linecap="round"/><path d="M3.2 .3 L3.5 .9 L3.35 1.2" fill="none" stroke="#f1ece2" stroke-width=".12" stroke-linecap="round"/></g>')
    n = 8; hb = H / n
    primer = "".join(f'<g class="band" style="--i:{i}">' + R(0, H - (i + 1) * hb, W, hb + .01, "#f4f1ea", opacity=".8") + '</g>' for i in range(n))
    coat = "".join(f'<g class="band" style="--i:{i}">' + R(0, H - (i + 1) * hb, W, hb + .01, "var(--coat,#cfd3cf)") + '</g>' for i in range(n))
    face = base + patches + f'<g class="greenish">{R(0, 0, W, .7, "#6b7d4c", opacity=".25")}</g>' + cracks + fill + f'<g class="primer">{primer}</g><g class="coat">{coat}</g>' + R(0, 0, W, H, f"url(#{k}Lf)") + R(0, 0, W, H, f"url(#{k}Ao)")
    o.append(G(m_front(0), face, extra=f' clip-path="url(#{k}Cf)"'))
    o.append(G(m_side(W), f'<g class="coat-side">{R(-T, 0, .06, H, "var(--coat,#cfd3cf)")}</g>'))
    o.append(opening(k, -.4, 0, jamb="#c9bda6", sill="#cfc4ae"))
    o.append(window(k, -.4, "new"))
    o.append(sill(0, "", "#e9e4da"))
    # verfroller
    a, b = P(.1, .3, H - .2)
    o.append(f'<g class="tool roller" style="--tx:{6.6 * C * s:.1f}px;--ty:{6.6 * S * s:.1f}px;--dz:{(H - .5) * s:.1f}px"><g transform="translate({a:.1f},{b:.1f})"><rect x="-26" y="-9" width="52" height="16" rx="7" fill="#f4f1ea" stroke="#8b8f93" stroke-width="2"/><path d="M26 0 h10 v26 h-6" fill="none" stroke="#59616a" stroke-width="3"/><rect x="26" y="24" width="8" height="28" rx="3" fill="#e8662f"/></g></g>')
    o.append(drops(k))
    # kleurstalen
    sw = '<text x="440" y="58" fill="#cfd5da" font-size="12" font-weight="600" font-family="Inter,system-ui,sans-serif">Kies een kleur</text>' + "".join(f'<rect x="{440 + i * 38}" y="68" width="30" height="30" rx="7" fill="{c}" stroke="#fff" stroke-width="2"/>' for i, c in enumerate(("#cfd3cf", "#e8e1d3", "#a9b4ad", "#55606a")))
    o.append(f'<g class="swatches">{sw}</g>')
    o.append(plants())
    return wrap(k, "".join(o), "3D-scène: een gevel wordt hersteld, voorbehandeld en voorzien van een nieuwe coating")

def scene_reiniging():
    k = "sr"; o = [ground(k)]
    o.append(wall_body(k, RED, 41, joint_col="#cdbfab"))
    o.append(opening(k, -.4, 0))
    o.append(window(k, -.4, "new"))
    o.append(dirt_bands(k))
    # proefvlak (stap 1)
    o.append(G(m_front(.004), f'<g class="testpatch"><rect x="5.2" y="1.0" width=".9" height=".9" fill="none" stroke="#fff" stroke-width=".04" stroke-dasharray=".12 .08"/></g>'))
    a, b = P(5.65, .05, 1.45)
    o.append(f'<g class="loupe" transform="translate({a:.1f},{b:.1f})"><circle r="26" fill="#fff" fill-opacity=".12" stroke="#fff" stroke-width="4"/><path d="M18 18 l18 18" stroke="#2b333c" stroke-width="8" stroke-linecap="round"/></g>')
    # afschermen (stap 2): folie voor het raam
    o.append(G(m_front(.05), f'<g class="foil"><rect x="{f2(WX0 - .1)}" y="{f2(WZ0 - .1)}" width="{f2(WX1 - WX0 + .2)}" height="{f2(WZ1 - WZ0 + .2)}" fill="#dfeaf2" opacity=".55" stroke="#4e8fd1" stroke-width=".05"/>'
                         + "".join(f'<path d="M{f2(WX0 + i * .5)} {f2(WZ0)}l.3 {f2(WZ1 - WZ0)}" stroke="#fff" stroke-width=".03" opacity=".7"/>' for i in range(5)) + '</g>'))
    o.append(sill(0, "", "#d7d1c6"))
    a, b = P(-.1, .9, H - .2)
    o.append(f'<g class="tool blaster"><g transform="translate({a:.1f},{b:.1f})"><path d="M0 0 l60 -14 l6 14 l-60 14z" fill="#cfe8f7" opacity=".6"/>'
             + "".join(f'<circle class="grain" style="--d:{i * .11:.2f}s" cx="{8 + i * 6}" cy="{(i % 3 - 1) * 4}" r="{1.4 + (i % 2)}" fill="#fff"/>' for i in range(9))
             + '<rect x="-30" y="-6" width="30" height="12" rx="4" fill="#2b333c"/></g></g>')
    o.append(drops(k))
    o.append(plants())
    return wrap(k, "".join(o), "3D-scène: een vervuilde gevel wordt getest, afgeschermd, gereinigd en geïmpregneerd")

def scene_dak():
    k = "sd"; o = [ground(k)]
    ze, ye, L = 2.4, .7, 3.6          # goot hoogte, goot y, lengte dakvlak
    cy, cz = math.cos(math.radians(38)), math.sin(math.radians(38))
    def m_roof():
        a, b = C * s, S * s
        c_, d = C * s * cy, -(S * s * cy + s * cz)
        e, f = OX - C * s * ye, OY + S * s * ye - s * ze
        return f'matrix({f2(a)},{f2(b)},{f2(c_)},{f2(d)},{f2(e)},{f2(f)})'
    # gevel onder het dak (pleister) en puntgevel
    yt, zt = ye - L * cy, ze + L * cz
    yb = 2 * yt
    o.append(poly([(W, 0, 0), (W, 0, ze), (W, yt, zt), (W, yb, ze), (W, yb, 0)], fill="#cbbfa8"))
    o.append(poly([(W, 0, 0), (W, 0, ze), (W, yt, zt), (W, yb, ze), (W, yb, 0)], fill="#000", opacity=".12"))
    o.append(G(m_front(0), R(0, 0, W, ze, "#e8dfcf") + R(0, 0, W, ze, f"url(#{k}Lf)") + R(0, 0, W, ze, f"url(#{k}Ao)")))
    for x0 in (1.0, 4.4):
        o.append(G(m_front(0), R(x0, .8, 1.5, 1.1, "#2b3136") + R(x0 + .08, .88, 1.34, .94, f"url(#{k}Gl)")))
    # dakpannen
    rows = 12; rh = L / rows
    tiles = []
    for r in range(rows):
        v = r * rh
        tiles.append(R(-.25, v, W + .5, rh, "#9b4f36" if r % 2 else "#a4553a"))
        tiles.append(R(-.25, v, W + .5, rh * .22, "#000", opacity=".22"))
        for i in range(24):
            tiles.append(R(-.25 + i * .32 + (.16 if r % 2 else 0), v, .015, rh, "#000", opacity=".2"))
    tiles.append(R(-.25, 0, W + .5, L, f"url(#{k}Lf)"))
    rnd = random.Random(9)
    moss = "".join(f'<g class="mp" style="--i:{i}">' + "".join(f'<ellipse cx="{f2(x + rnd.uniform(-.25, .25))}" cy="{f2(v + rnd.uniform(-.12, .12))}" rx="{f2(rnd.uniform(.12, .28))}" ry="{f2(rnd.uniform(.06, .12))}" fill="{rnd.choice(["#6f8f3c", "#5d7d33", "#87a24b"])}"/>' for _ in range(7)) + '</g>'
                   for i, (x, v) in enumerate([(rnd.uniform(.4, 6.6), rnd.uniform(.3, L - .3)) for _ in range(14)]))
    grime = "".join(f'<g class="band" style="--i:{i}">' + R(-.25, L - (i + 1) * L / 5, W + .5, L / 5 + .01, "#3b4030", opacity=".35") + '</g>' for i in range(5))
    o.append(G(m_roof(), "".join(tiles) + f'<g class="grime">{grime}</g><g class="moss">{moss}</g>'))
    # nok
    o.append(poly([(-.25, yt, zt), (W + .25, yt, zt), (W + .25, yt + .1, zt + .14), (-.25, yt + .1, zt + .14)], fill="#5e2c1b"))
    # goot met bladeren
    o.append(poly([(-.3, ye + .05, ze - .02), (W + .3, ye + .05, ze - .02), (W + .3, ye + .3, ze - .1), (-.3, ye + .3, ze - .1)], fill="#8f969c"))
    leaves = "".join(f'<ellipse cx="{P(x, ye + .18, ze)[0]:.1f}" cy="{P(x, ye + .18, ze)[1] - 2:.1f}" rx="6" ry="3" fill="{c}"/>' for x, c in ((.8, "#7a5a2a"), (2.1, "#8c6a2e"), (3.9, "#6d5a2a"), (5.6, "#8c6a2e")))
    o.append(f'<g class="leaves">{leaves}</g>')
    # hoogwerker
    a, b = P(W - 1.0, 1.5, 0)
    bx, by = P(W - .7, 1.0, ze + .8)
    o.append(f'<g class="lift"><rect x="{a - 30:.1f}" y="{b - 18:.1f}" width="70" height="22" rx="4" fill="#e0a44a"/><circle cx="{a - 16:.1f}" cy="{b + 6:.1f}" r="8" fill="#2b333c"/><circle cx="{a + 26:.1f}" cy="{b + 6:.1f}" r="8" fill="#2b333c"/>'
             f'<line x1="{a:.1f}" y1="{b - 18:.1f}" x2="{bx:.1f}" y2="{by + 10:.1f}" stroke="#c98a2e" stroke-width="7" stroke-linecap="round"/><rect x="{bx - 22:.1f}" y="{by - 8:.1f}" width="44" height="22" rx="3" fill="#e0a44a"/>'
             f'<circle cx="{bx:.1f}" cy="{by - 22:.1f}" r="7" fill="#f2c18d"/><path d="M{bx - 8:.1f},{by - 28:.1f} a8,7 0 0 1 16,0z" fill="#f2b632"/></g>')
    # sproeier
    a, b = P(1.0, .2, ze + 2.0)
    o.append(f'<g class="tool blaster"><g transform="translate({a:.1f},{b:.1f})"><path d="M0 0 l60 -14 l6 14 l-60 14z" fill="#cfe8f7" opacity=".6"/>'
             + "".join(f'<circle class="grain" style="--d:{i * .11:.2f}s" cx="{8 + i * 6}" cy="{(i % 3 - 1) * 4}" r="{1.4 + (i % 2)}" fill="#fff"/>' for i in range(9))
             + '<rect x="-30" y="-6" width="30" height="12" rx="4" fill="#2b333c"/></g></g>')
    # glans na behandeling
    o.append(f'<clipPath id="sdRf"><rect x="-.25" y="0" width="{f2(W + .5)}" height="{f2(L)}"/></clipPath>')
    o.append(G(m_roof(), f'<g clip-path="url(#sdRf)"><g class="sun"><rect x="-2" y="0" width="1.2" height="{f2(L)}" fill="#fff" opacity=".35" transform="skewX(-20)"/></g></g>'))
    o.append(plants())
    return wrap(k, '<g transform="translate(10,45) scale(.85)">' + "".join(o) + '</g>', "3D-scène: een dak wordt geïnspecteerd, ontmost, gereinigd en behandeld")

SCENES = {"isolatie": scene_isolatie, "karakter": scene_karakter, "kalei": scene_kalei, "coating": scene_coating, "reiniging": scene_reiniging, "dak": scene_dak}

def all_svgs():
    return {k: f() for k, f in SCENES.items()}

if __name__ == "__main__":
    import sys
    out = all_svgs()
    for k, v in out.items(): print(k, len(v) // 1024, "KB")
