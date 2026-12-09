# Maakt een lichte versie (<id>-licht.mp4, lagere bitrate, eigen .srt/.txt) van elke opgegeven video die groter is dan 9 MB.
# Het origineel (mp4, srt, txt, controle, tijdlijn) blijft ongewijzigd. Gebruik: powershell -File maak-licht.ps1 s01f s02f ...
param([Parameter(ValueFromRemainingArguments)][string[]]$Ids)
$node = 'C:\Users\delil\AppData\Local\node-portable\node-v26.13.1-win-x64\node.exe'
Set-Location $PSScriptRoot
$log = Join-Path $PSScriptRoot 'werk\log.txt'
foreach ($id in $Ids) {
  $mp4 = Get-ChildItem -Recurse -Filter "$id.mp4" -Path facebook, instagram, tiktok, reeks2, reeks3, reeks4 -ErrorAction SilentlyContinue | Select-Object -First 1
  if (-not $mp4 -or $mp4.Length -le 9MB) { continue }
  $map = $mp4.DirectoryName; $bewaar = Join-Path $PSScriptRoot "werk\orig\$id"; New-Item -ItemType Directory -Force $bewaar | Out-Null
  foreach ($e in 'mp4', 'srt', 'txt') { Copy-Item "$map\$id.$e" "$bewaar\$id.$e" -Force }
  foreach ($e in 'controle', 'tijdlijn') { Copy-Item "werk\$id\$e.json" "$bewaar\$e.json" -Force }
  $env:BITRATE = '3600000'
  $uit = & $node maak-video.mjs $id 2>&1 | Out-String
  Remove-Item Env:BITRATE
  ($uit.Trim() -split "`n" | Select-String "^$id`: ") | ForEach-Object { "licht $($_.Line)" | Add-Content $log }
  Move-Item -Force "$map\$id.mp4" "$map\$id-licht.mp4"; Move-Item -Force "$map\$id.srt" "$map\$id-licht.srt"; Copy-Item "$map\$id.txt" "$map\$id-licht.txt" -Force
  foreach ($e in 'mp4', 'srt', 'txt') { Copy-Item "$bewaar\$id.$e" "$map\$id.$e" -Force }
  foreach ($e in 'controle', 'tijdlijn') { Copy-Item "$bewaar\$e.json" "werk\$id\$e.json" -Force }
  "{0}-licht: {1:N1} MB" -f $id, ((Get-Item "$map\$id-licht.mp4").Length / 1MB) | Add-Content $log
}
