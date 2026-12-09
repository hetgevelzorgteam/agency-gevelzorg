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
  @{ n='bouw-1'; eyebrow='Voor aannemers en vakmensen'; groot='Uw werk in beeld.'; px=120; sub="Foto's van uw realisaties,`nper dienst geordend.`nVanaf €175 excl. btw."; link='punchsite.be/websites/bouw' },
  @{ n='bouw-2'; eyebrow='Voor aannemers en vakmensen'; groot='Op de werf? Uw site werkt op gsm.'; px=110; sub="Een klant ziet meteen hoe hij u bereikt.`nVaste prijs vooraf."; link='punchsite.be/websites/bouw' },
  @{ n='horeca-1'; eyebrow='Voor restaurants en cafés'; groot='Kaart en openingsuren op één plek.'; px=104; sub="Gasten vinden het meteen.`nVanaf €175 excl. btw."; link='punchsite.be/websites/horeca' },
  @{ n='horeca-2'; eyebrow='Voor restaurants en cafés'; groot='Uw sfeer in beeld.'; px=120; sub="Met uw eigen foto's`nvan zaak en gerechten.`nVaste prijs vooraf."; link='punchsite.be/websites/horeca' },
  @{ n='kappers-1'; eyebrow='Voor kappers en schoonheid'; groot='Uw salon online, in uw eigen stijl.'; px=104; sub="Uw kleuren en uw foto's.`nVanaf €175 excl. btw."; link='punchsite.be/websites/kappers' },
  @{ n='kappers-2'; eyebrow='Voor kappers en schoonheid'; groot='Behandelingen en prijzen op een rij.'; px=104; sub="Klanten vinden alles in één oogopslag.`nWerkt op elke gsm."; link='punchsite.be/websites/kappers' },
  @{ n='correcties'; eyebrow='Zo werkt het'; groot='Twee correctierondes inbegrepen.'; px=110; sub="U bekijkt de testversie`nop gsm en computer.`nOnline pas na uw akkoord."; link='punchsite.be/bestellen' },
  @{ n='van-u'; eyebrow='Goed om te weten'; groot="Uw domeinnaam en inhoud`nblijven van u."; px=100; sub="Ook als u later iets anders wilt.`nVanaf €175 excl. btw."; link='punchsite.be/bestellen' },
  @{ n='nieuwjaar-1'; eyebrow='Plannen voor 2027'; groot='Start het nieuwe jaar met een nieuwe website.'; px=100; sub="Vaste prijs vooraf.`nVanaf €175 excl. btw."; link='punchsite.be/bestellen' },
  @{ n='nieuwjaar-2'; eyebrow='Nieuw jaar, nieuwe website'; groot='Kies uw pakket. Wij bouwen.'; px=118; lijst=@('Basic  €175','Professional  €219','Ultra  €299'); sub='Alle prijzen excl. btw.'; link='punchsite.be/bestellen' },
  @{ n='nieuwjaar-3'; eyebrow='2027'; groot='Eerste plan van het jaar: uw website.'; px=104; sub="U beschrijft uw zaak, wij bouwen.`nTwee correctierondes inbegrepen."; link='punchsite.be/bestellen' }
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
  [void](Tekst $g $p.link 46 $wit $x 1220 $br)
  $pad = Join-Path $Uit ("sector-{0}.png" -f $p.n)
  $bmp.Save($pad, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  "{0}  y_einde={1}" -f $pad, [int]$y
}
