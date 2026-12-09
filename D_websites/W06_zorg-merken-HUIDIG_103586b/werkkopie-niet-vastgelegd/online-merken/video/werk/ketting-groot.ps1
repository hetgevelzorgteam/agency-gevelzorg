# Eén keten: opnames, reeks 3 (16 + licht), daarna de bibliotheek (reeks 4) per blok van 10, met kopieën naar de Videos-map.
$v = Split-Path $PSScriptRoot; Set-Location $v
$node = 'C:\Users\delil\AppData\Local\node-portable\node-v26.13.1-win-x64\node.exe'
$log = Join-Path $v 'werk\log.txt'
function Opname($o) {
  $p = Start-Process -FilePath $node -ArgumentList 'vastleggen.mjs', $o -NoNewWindow -PassThru -RedirectStandardOutput "werk\vl-$o.txt" -RedirectStandardError "werk\vl-$o-fout.txt"
  if (-not $p.WaitForExit(420000)) { Stop-Process -Id $p.Id -Force }
  Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*punchsite-vastleggen*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
  "$(Get-Date -Format HH:mm:ss) opname ${o}: $((Get-Content "werk\vl-$o.txt" -ErrorAction SilentlyContinue | Select-String -NotMatch '^klaar') -join '; ')" | Add-Content $log
}
function Kopieer {
  $doel = 'C:\Users\delil\Videos\punchside beeld matrial\gemaakt door claude'
  foreach ($r in @(@('reeks3\staand', 'reeks 3 voorbeeldsites\staand 9x16'), @('reeks3\vierkant', 'reeks 3 voorbeeldsites\vierkant 1x1'), @('reeks4\staand', 'reeks 4 bibliotheek 60 dagen\staand 9x16'))) {
    if (Test-Path $r[0]) { New-Item -ItemType Directory -Force "$doel\$($r[1])" | Out-Null; Copy-Item "$($r[0])\*" "$doel\$($r[1])\" -Include *.mp4, *.srt, *.txt -Force }
  }
  & $node overzicht.mjs | Out-Null; Copy-Item OVERZICHT.md "$doel\OVERZICHT.md" -Force
}
foreach ($o in 'boek-hotel', 'boek-kapper', 'boek-nagels', 'boek-aannemer', 'gevelzorg', 'demopaginas2') { Opname $o }
$ids3 = '01', '02', '03', '04', '05', '06', '07', '08' | ForEach-Object { "s$($_)v"; "s$($_)f" }
powershell -NoProfile -ExecutionPolicy Bypass -File maak-reeks.ps1 @ids3
powershell -NoProfile -ExecutionPolicy Bypass -File maak-licht.ps1 @ids3
Kopieer
"$(Get-Date -Format HH:mm:ss) KLAAR reeks 3" | Add-Content $log
for ($b = 0; $b -lt 7; $b++) {
  $ids = (1..10 | ForEach-Object { $b * 10 + $_ } | Where-Object { $_ -le 63 } | ForEach-Object { 'b{0:D2}' -f $_ })
  if (-not $ids) { break }
  powershell -NoProfile -ExecutionPolicy Bypass -File maak-reeks.ps1 @ids
  powershell -NoProfile -ExecutionPolicy Bypass -File maak-licht.ps1 @ids
  Kopieer
  "$(Get-Date -Format HH:mm:ss) KLAAR blok $($b + 1): $($ids[0]) tot $($ids[-1])" | Add-Content $log
}
