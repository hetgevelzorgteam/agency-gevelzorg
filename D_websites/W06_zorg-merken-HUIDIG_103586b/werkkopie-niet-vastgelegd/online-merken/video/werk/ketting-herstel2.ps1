# Herstel na de telefoonnummercontrole: wachten op de nieuwe opnames, dan alles opnieuw wat merkpagina's of een fout label gebruikt,
# daarna de rest van de bibliotheek, lichte versies en kopieën. Voortgang in werk\herstel2-voortgang.txt (eigen bestand, niet gedeeld).
$v = Split-Path $PSScriptRoot; Set-Location $v
$node = 'C:\Users\delil\AppData\Local\node-portable\node-v26.13.1-win-x64\node.exe'
$voortgang = Join-Path $v 'werk\herstel2-voortgang.txt'
function Meld($t) { "$(Get-Date -Format HH:mm:ss) $t" | Out-File -Append -Encoding utf8 $voortgang }
while (Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*vastleggen.mjs*' }) { Start-Sleep 15 }
Meld 'opnames klaar'
$lijnen = Get-Content 'werk\herdoen.txt'
$herdoen = $lijnen[0] -split ' ' | Where-Object { $_ }
$nog = $lijnen[1] -split ' ' | Where-Object { $_ }
function Doe($ids, $naam) {
  for ($i = 0; $i -lt $ids.Count; $i += 10) {
    $blok = $ids[$i..([math]::Min($i + 9, $ids.Count - 1))]
    powershell -NoProfile -ExecutionPolicy Bypass -File maak-reeks.ps1 @blok
    powershell -NoProfile -ExecutionPolicy Bypass -File maak-licht.ps1 @blok
    $doel = 'C:\Users\delil\Videos\punchside beeld matrial\gemaakt door claude'
    foreach ($r in @(@('reeks2\tiktok', 'reeks 2 voorbeeld en werkwijze\tiktok'), @('reeks2\facebook', 'reeks 2 voorbeeld en werkwijze\facebook'), @('reeks3\staand', 'reeks 3 voorbeeldsites\staand 9x16'), @('reeks3\vierkant', 'reeks 3 voorbeeldsites\vierkant 1x1'), @('reeks4\staand', 'reeks 4 bibliotheek 60 dagen\staand 9x16'))) {
      if (Test-Path $r[0]) { New-Item -ItemType Directory -Force "$doel\$($r[1])" | Out-Null; Copy-Item "$($r[0])\*" "$doel\$($r[1])\" -Include *.mp4, *.srt, *.txt -Force }
    }
    & $node overzicht.mjs | Out-Null; Copy-Item OVERZICHT.md "$doel\OVERZICHT.md" -Force
    Meld "KLAAR $naam $($blok -join ' ')"
  }
}
Doe $herdoen 'herstel'
Doe $nog 'bibliotheek'
Meld 'ALLES KLAAR'
