# Na ketting-herstel2: voor-en-na-video's opnieuw (korte oude site vult nu het venster), kopie en overzicht.
$v = Split-Path $PSScriptRoot; Set-Location $v
$node = 'C:\Users\delil\AppData\Local\node-portable\node-v26.13.1-win-x64\node.exe'
while (Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*ketting-herstel2*' }) { Start-Sleep 20 }
$ids = 'b14', 'b15', 'b16', 'b17', 'b18', 'b19'
powershell -NoProfile -ExecutionPolicy Bypass -File maak-reeks.ps1 @ids
$doel = 'C:\Users\delil\Videos\punchside beeld matrial\gemaakt door claude\reeks 4 bibliotheek 60 dagen\staand 9x16'
Copy-Item 'reeks4\staand\*' "$doel\" -Include *.mp4, *.srt, *.txt -Force
& $node overzicht.mjs | Out-Null; Copy-Item OVERZICHT.md 'C:\Users\delil\Videos\punchside beeld matrial\gemaakt door claude\OVERZICHT.md' -Force
"$(Get-Date -Format HH:mm:ss) KLAAR na b14 tot b19" | Out-File -Append -Encoding utf8 'werk\herstel2-voortgang.txt'
