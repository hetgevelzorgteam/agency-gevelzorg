# Maakt video's één voor één, elk in een eigen proces (weinig geheugen: een crash stopt de rest niet). Logboek: werk\log.txt
# Gebruik: powershell -ExecutionPolicy Bypass -File maak-reeks.ps1 fb03 fb04 ...
param([Parameter(ValueFromRemainingArguments)][string[]]$Ids)
$node = 'C:\Users\delil\AppData\Local\node-portable\node-v26.13.1-win-x64\node.exe'
Set-Location $PSScriptRoot
$log = Join-Path $PSScriptRoot 'werk\log.txt'
foreach ($id in $Ids) {
  for ($poging = 1; $poging -le 2; $poging++) {
    "$(Get-Date -Format HH:mm:ss) start $id (poging $poging, $([math]::Round((Get-CimInstance Win32_OperatingSystem).FreePhysicalMemory/1024)) MB vrij)" | Add-Content $log
    $uit = & $node maak-video.mjs $id 2>&1 | Out-String
    $uit.Trim() | Add-Content $log
    if ($LASTEXITCODE -eq 0 -and $uit -match "${id}: .* goed") { break }
    Start-Sleep 5
  }
}
& $node overzicht.mjs | Add-Content $log
"$(Get-Date -Format HH:mm:ss) reeks klaar" | Add-Content $log
