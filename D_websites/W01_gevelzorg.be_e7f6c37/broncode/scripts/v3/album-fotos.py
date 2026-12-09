from PIL import Image, ImageOps
import glob,sys
D="/mnt/user-data/uploads/fotos gevelzorg pro/_album/webp/"
OUT="/home/user/gevelzorg/public/img/"
SEL={
# pairs
"schilderen-voor":"119","schilderen-na":"121","schilderen-tijdens":"120",
"bungalow-voor":"239","bungalow-na":"141","bungalow-na2":"142",
"witte-woning-voor":"071","witte-woning-na":"072",
"villa-voor":"129","villa-na":"085","villa-na2":"086",
"puntgevel-voor":"083","puntgevel-na":"084",
"reinigen-tijdens":"075","reinigen-na":"076","reinigen-machine":"074",
"zijgevel-afgeplakt":"092","zijgevel-na":"093",
# gallery
"hoeve-tuinzijde":"201","herenhuis-boogramen":"175","herenhuis-boogramen2":"179","moderne-villa-licht":"154","moderne-villa-licht2":"266",
"wit-kader":"036","wit-kader2":"037","witte-villa":"171","veranda-woning":"077","zonnepanelen-woning":"002",
"dubbele-garage":"017","landelijke-woning":"033","pastorij-stijl":"025","puntgevel-landelijk":"032","glaspartij":"182",
"hoeve-landelijk":"187","bungalow-grijs":"030","achtergevel-rijwoning":"012","sierbanden-detail":"173","voegwerk-detail":"018",
"witte-achtergevel":"192",
# action
"ploeg-hoogwerker":"124","werf-doek":"125","steiger-puntgevel":"122","steiger-nieuwbouw":"104","reinigen-ladder":"191","steiger-bungalow":"240",
}
done=[]
for k,n in SEL.items():
    f=glob.glob(D+"*__%s.jpg"%n)[0]
    im=ImageOps.exif_transpose(Image.open(f)).convert("RGB")
    for w in (640,1200):
        c=im.copy(); 
        if c.width>w: c=c.resize((w,round(c.height*w/c.width)),Image.LANCZOS)
        c.save(OUT+"album-%s-%d.webp"%(k,w),quality=74,method=6)
    # marquee crop 480x320
    t=ImageOps.fit(im,(480,320),Image.LANCZOS,centering=(.5,.45))
    t.save(OUT+"mq-album-%s.webp"%k,quality=70,method=6)
    done.append((k,im.width,im.height))
for d in done: print(*d)
