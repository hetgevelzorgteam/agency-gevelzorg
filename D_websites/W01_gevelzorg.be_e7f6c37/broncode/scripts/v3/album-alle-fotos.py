# Alle bruikbare particuliere albumfoto's, met wazige nummerplaten/huisnummers/bordjes.
from PIL import Image, ImageOps, ImageFilter
import glob, os, json
D = "/mnt/user-data/uploads/fotos gevelzorg pro/_album/webp/"
OUT = "/home/user/gevelzorg/public/img/"
SKIP = {"005", "183", "181", "073", "009", "090", "254", "269"}
BLUR = {"124": [(.875, .57, .945, .615)], "004": [(0, .45, .52, .62)], "080": [(.58, .64, .73, .76), (.8, .74, .93, .83)], "113": [(.74, .52, .87, .67)],
        "144": [(0, .48, .16, .62)], "145": [(0, .48, .16, .62)], "214": [(.68, .6, .86, .7), (.03, .6, .22, .77)],
        "215": [(.64, .72, .82, .88)], "019": [(0, .58, .17, .72), (.76, .58, 1, .74)], "126": [(.04, .54, .52, .7)],
        "127": [(.18, .58, .56, .74)], "112": [(.74, .28, .86, .42), (.63, .45, .73, .57)]}
meta = {}
for f in sorted(glob.glob(D + "*.jpg")):
    grp, n = os.path.basename(f)[:-4].split("__")
    if n in SKIP: continue
    im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
    W, H = im.size
    for x0, y0, x1, y1 in BLUR.get(n, []):
        box = (int(x0 * W), int(y0 * H), int(x1 * W), int(y1 * H))
        im.paste(im.crop(box).resize((8, 8)).resize((box[2] - box[0], box[3] - box[1])).filter(ImageFilter.GaussianBlur(6)), box)
    for w in (640, 1200):
        c = im if im.width <= w else im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
        c.save(OUT + f"album-p{n}-{w}.webp", quality=72, method=6)
    ImageOps.fit(im, (480, 320), Image.LANCZOS, centering=(.5, .45)).save(OUT + f"mq-album-p{n}.webp", quality=68, method=6)
    s = im if im.width <= 1200 else im.resize((1200, round(im.height * 1200 / im.width)))
    meta[n] = {"grp": grp, "w": s.width, "h": s.height}
json.dump(meta, open("/home/user/v3/album.json", "w"), indent=0)
print(len(meta))
