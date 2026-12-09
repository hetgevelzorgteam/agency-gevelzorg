# Maakt een kleinere preview (artifact-limiet van 512 bestanden): alle pagina's behalve dienst x gemeente, daarvan alleen 3 steden.
import os, re, shutil, glob
S = "/home/user/site3"; P = "/home/user/site3p"
KEEP_CITIES = {"gent", "antwerpen", "brugge"}
COMBOS = ['gevelrenovatie', 'isolerende-gevelrenovatie', 'karaktervolle-gevelrenovatie', 'kalei', 'gevelcoating', 'steenstrips', 'gevel-schilderen', 'gevelreiniging', 'dakreiniging']
TYPES = {'rijwoning', 'herenhuis', 'halfopen-woning', 'vrijstaande-woning', 'hoeve', 'jaren-30-woning', 'jaren-70-woning'}
if os.path.exists(P): shutil.rmtree(P)
pages = []
for f in glob.glob(S + "/**/index.html", recursive=True):
    rel = os.path.relpath(f, S); parts = rel.split("/")
    if len(parts) == 3 and parts[0] in COMBOS and parts[1] not in KEEP_CITIES and parts[1] not in TYPES: continue
    pages.append(rel)
keep = set(pages)
NOTE = ('<!doctype html><html lang="nl-BE"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Niet in het voorbeeld</title>'
        '<link rel="stylesheet" href="style.css"></head><body><main id="main"><section><div class="wrap narrow"><h1>Deze pagina zit niet in het voorbeeld</h1>'
        '<p class="lead">Op de echte site bestaat deze pagina wel. In dit voorbeeld tonen we van de pagina\'s per dienst en gemeente alleen Gent, Antwerpen en Brugge, omdat het voorbeeld maximaal 512 bestanden mag bevatten.</p>'
        '<p><a class="btn btn-primary" href="index.html">Terug naar de home</a> <a class="btn btn-ghost" href="kalei/gent/index.html">Voorbeeld: kalei in Gent</a></p></div></section></main></body></html>')
for rel in pages:
    src = open(os.path.join(S, rel)).read()
    d = os.path.dirname(rel); depth = 0 if d == "" else d.count("/") + 1
    pre = "../" * depth
    def fix(m):
        attr, url = m.group(1), m.group(2)
        if url.startswith(("http", "#", "mailto", "tel", "//", "data:")) or not url.endswith("index.html"): return m.group(0)
        target = os.path.normpath(os.path.join(d, url.split("#")[0]))
        return m.group(0) if target in keep else f'{attr}="{pre}niet-in-voorbeeld.html"'
    src = re.sub(r'(href)="([^"]+)"', fix, src)
    src = re.sub(r'\s(srcset|sizes)="[^"]*"', '', src)
    out = os.path.join(P, rel); os.makedirs(os.path.dirname(out), exist_ok=True); open(out, "w").write(src)
open(P + "/niet-in-voorbeeld.html", "w").write(NOTE)
for f in ["style.css", "site.js"]: shutil.copy(os.path.join(S, f), P)
shutil.copytree(S + "/fonts", P + "/fonts")
imgs = set()
for rel in pages:
    imgs |= set(re.findall(r'img/([a-z0-9-]+\.webp)', open(os.path.join(P, rel)).read()))
imgs |= set(re.findall(r'img/([a-z0-9-]+\.webp)', open(P + "/style.css").read()))
os.makedirs(P + "/img")
for i in imgs:
    if os.path.exists(S + "/img/" + i): shutil.copy(S + "/img/" + i, P + "/img/" + i)
    else: shutil.copy("/home/user/gevelzorg/public/img/" + i, P + "/img/" + i)
n = sum(len(fs) for _, _, fs in os.walk(P))
print("pagina's", len(pages), "beelden", len(imgs), "bestanden", n)
