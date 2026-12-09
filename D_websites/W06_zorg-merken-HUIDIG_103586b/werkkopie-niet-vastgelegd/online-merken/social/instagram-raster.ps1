param([string]$Uit)
Add-Type -AssemblyName System.Drawing
$W = 1080; $H = 1350
$donker = [System.Drawing.ColorTranslator]::FromHtml('#12102b')
$roze   = [System.Drawing.ColorTranslator]::FromHtml('#ff4f6d')
$paars  = [System.Drawing.ColorTranslator]::FromHtml('#6a5cff')
$wit    = [System.Drawing.Color]::White
$grijs  = [System.Drawing.Color]::FromArgb(205, 200, 230)
$fam = 'Bahnschrift'

function Gloed($g, $cx, $cy, $r, $kleur, $alfa) {
  $pad = New-Object System.Drawing.Drawing2D.GraphicsPath
  $pad.AddEllipse($cx - $r, $cy - $r, 2 * $r, 2 * $r)
  $b = New-Object System.Drawing.Drawing2D.PathGradientBrush($pad)
  $b.CenterColor = [System.Drawing.Color]::FromArgb($alfa, $kleur)
  $b.SurroundColors = @([System.Drawing.Color]::FromArgb(0, $kleur))
  $g.FillPath($b, $pad); $b.Dispose(); $pad.Dispose()
}
function Lettertype($px, $stijl = 'Bold', $naam = $fam) {
  New-Object System.Drawing.Font($naam, [single]$px, [System.Drawing.FontStyle]::$stijl, [System.Drawing.GraphicsUnit]::Pixel)
}
function Tekst($g, $t, $px, $kleur, $x, $y, $breedte, $stijl = 'Bold') {
  $t = $t.Replace('excl. btw', "excl.$([char]0xA0)btw")
  $f = Lettertype $px $stijl
  $b = New-Object System.Drawing.SolidBrush($kleur)
  $sf = [System.Drawing.StringFormat]::GenericTypographic
  $rect = New-Object System.Drawing.RectangleF([single]$x, [single]$y, [single]$breedte, [single]1000)
  $g.DrawString($t, $f, $b, $rect, $sf)
  $h = $g.MeasureString($t, $f, [int]$breedte, $sf).Height * 1.08
  $f.Dispose(); $b.Dispose(); return $y + $h
}

# Elke post: eyebrow, groot (kop of prijs), regels (lijst met roze blokje), sub
$posts = @(
  @{ n=1; eyebrow='Voor zelfstandigen en kmo''s'; groot='Websites en teksten die raak zijn.'; px=118; sub="Vaste prijs vooraf.`nVanaf €175 excl. btw." },
  @{ n=2; eyebrow='Basic'; prijs='€175'; px=230; onder='excl. btw  ·  4 pagina''s'; lijst=@('4 pagina''s met teksten','Contactformulier','Werkt op gsm','Twee correctierondes') },
  @{ n=3; eyebrow='Professional'; prijs='€219'; px=230; onder='excl. btw  ·  7 tot 12 pagina''s'; lijst=@('7 tot 12 pagina''s met teksten','Contactformulier','Werkt op gsm','Basis voor vindbaarheid','3D animatie: €50 extra') },
  @{ n=4; eyebrow='Ultra'; prijs='€299'; px=230; onder='excl. btw  ·  tot 35 pagina''s'; lijst=@('Tot 35 pagina''s met teksten','3D animatie gratis','Contactformulier','Werkt op gsm','Basis voor vindbaarheid') },
  @{ n=5; eyebrow='Zo werkt het'; stap='1'; groot='Kies uw pakket, bestel en betaal online.'; px=100; sub='U beschrijft kort uw zaak. Daarna gaan wij aan de slag.' },
  @{ n=6; eyebrow='Zo werkt het'; stap='2'; groot='Wij bouwen, u krijgt een voorbeeld.'; px=104; sub='U bekijkt alles op gsm en computer. Twee correctierondes zijn inbegrepen.' },
  @{ n=7; eyebrow='Zo werkt het'; stap='3'; groot='Na uw akkoord gaat uw site online.'; px=104; sub="Uw domeinnaam en uw inhoud`nblijven van u." },
  @{ n=8; eyebrow='Voor elke zaak'; groot='Kapper, bakker, aannemer, boekhouder:'; groot2='uw zaak verdient een site.'; px=90; sub="Met uw naam, kleuren en foto's.`nVanaf €175 excl. btw." },
  @{ n=9; eyebrow='Klaar om online te gaan?'; groot='Kies uw pakket. Bestel vandaag.'; px=120; lijst=@('Basic  €175','Professional  €219','Ultra  €299'); sub='Alle prijzen excl. btw.' }
)

foreach ($p in $posts) {
  $bmp = New-Object System.Drawing.Bitmap($W, $H)
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.SmoothingMode = 'AntiAlias'; $g.TextRenderingHint = 'AntiAliasGridFit'
  $g.Clear($donker)
  Gloed $g 940 140 620 $roze 140
  Gloed $g 60 1420 720 $paars 150

  $x = 96; $br = $W - 2 * $x
  # logo
  $fl = Lettertype 52
  $sfl = [System.Drawing.StringFormat]::GenericTypographic
  $g.DrawString('Punch', $fl, (New-Object System.Drawing.SolidBrush($wit)), [single]$x, [single]84, $sfl)
  $wp = $g.MeasureString('Punch', $fl, 2000, $sfl).Width
  $g.DrawString('Site', $fl, (New-Object System.Drawing.SolidBrush($roze)), [single]($x + $wp), [single]84, $sfl)
  $fl.Dispose()

  $y = 300
  if ($p.stap) {
    $y = Tekst $g $p.stap 260 $roze $x 190 $br
    $y = $y - 10
  }
  $y = Tekst $g $p.eyebrow.ToUpper() 40 $roze $x $y $br 'Bold'
  $y += 18
  if ($p.prijs) {
    $y = Tekst $g $p.prijs $p.px $wit $x $y $br
    $y = Tekst $g $p.onder 44 $grijs $x ($y + 10) $br 'Regular'
    $y += 40
  }
  if ($p.groot) { $y = Tekst $g $p.groot $p.px $wit $x $y $br }
  if ($p.groot2) { $y = Tekst $g $p.groot2 $p.px $roze $x $y $br }
  if ($p.lijst) {
    $y += 30
    foreach ($r in $p.lijst) {
      $g.FillRectangle((New-Object System.Drawing.SolidBrush($roze)), [single]$x, [single]($y + 16), 22, 22)
      $y = Tekst $g $r 50 $wit ($x + 50) $y ($br - 50) 'Regular'
      $y += 14
    }
  }
  if ($p.sub) { $y += 30; $y = Tekst $g $p.sub 50 $grijs $x $y $br 'Regular' }

  # onderbalk
  $g.FillRectangle((New-Object System.Drawing.SolidBrush($roze)), [single]$x, [single]1196, 88, 8)
  [void](Tekst $g 'punchsite.be/bestellen' 46 $wit $x 1220 $br)

  $pad = Join-Path $Uit ("instagram-post-{0}.png" -f $p.n)
  $bmp.Save($pad, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  "{0}  y_einde={1}" -f $pad, [int]$y
}
