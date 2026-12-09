# Reeks 3 in één keten: wachten op lopende opnames, gevelzorg.be opnieuw (opgeruimd), 16 video's, lichte versies.
$v = Split-Path $PSScriptRoot; Set-Location $v
$node = 'C:\Users\delil\AppData\Local\node-portable\node-v26.13.1-win-x64\node.exe'
while (Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*vastleggen.mjs*' }) { Start-Sleep 10 }
$p = Start-Process -FilePath $node -ArgumentList 'vastleggen.mjs', 'gevelzorg' -NoNewWindow -PassThru -RedirectStandardOutput 'werk\vl-gevelzorg.txt' -RedirectStandardError 'werk\vl-gevelzorg-fout.txt'
if (-not $p.WaitForExit(420000)) { Stop-Process -Id $p.Id -Force }
Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*punchsite-vastleggen*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force -ErrorAction SilentlyContinue }
$ids = '01', '02', '03', '04', '05', '06', '07', '08' | ForEach-Object { "s$($_)v"; "s$($_)f" }
powershell -NoProfile -ExecutionPolicy Bypass -File maak-reeks.ps1 @ids
powershell -NoProfile -ExecutionPolicy Bypass -File maak-licht.ps1 @ids
"$(Get-Date -Format HH:mm:ss) keten reeks 3 klaar" | Add-Content werk\log.txt
