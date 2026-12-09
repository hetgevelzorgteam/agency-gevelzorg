# Na de grote keten: video's opnieuw met het juiste label (verzonnen zaak / verouderde site) en de ontbrekende s04f.
$v = Split-Path $PSScriptRoot; Set-Location $v
$node = 'C:\Users\delil\AppData\Local\node-portable\node-v26.13.1-win-x64\node.exe'
while (Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*ketting-groot*' }) { Start-Sleep 20 }
$ids = 's04f', 'b02', 'b05', 'b06', 'b07', 'b14', 'b15', 'b16', 'b17', 'b18', 'b19', 'b21', 'b26', 'b27', 'b28', 'b29', 'b30', 'b32', 'b34', 'b35', 'b36'
powershell -NoProfile -ExecutionPolicy Bypass -File maak-reeks.ps1 @ids
powershell -NoProfile -ExecutionPolicy Bypass -File maak-licht.ps1 @ids
$doel = 'C:\Users\delil\Videos\punchside beeld matrial\gemaakt door claude'
foreach ($r in @(@('reeks3\staand', 'reeks 3 voorbeeldsites\staand 9x16'), @('reeks3\vierkant', 'reeks 3 voorbeeldsites\vierkant 1x1'), @('reeks4\staand', 'reeks 4 bibliotheek 60 dagen\staand 9x16'))) {
  New-Item -ItemType Directory -Force "$doel\$($r[1])" | Out-Null; Copy-Item "$($r[0])\*" "$doel\$($r[1])\" -Include *.mp4, *.srt, *.txt -Force
}
& $node overzicht.mjs | Out-Null; Copy-Item OVERZICHT.md "$doel\OVERZICHT.md" -Force
Set-Content -Path 'werk\herstel-klaar.txt' -Value "klaar $(Get-Date -Format HH:mm:ss)"
