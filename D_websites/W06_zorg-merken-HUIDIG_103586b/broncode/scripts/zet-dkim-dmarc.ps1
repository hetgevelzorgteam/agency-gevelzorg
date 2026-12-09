# Zet DKIM (handtekening van Google) en DMARC (alleen waarnemen) op de 6 .be-merkdomeinen in Vercel DNS.
# Zonder DKIM komt merkmail via Gmail makkelijk in de spam: de technische afzender is dan info@gevelzorg.be,
# en de SPF van gevelzorg.be (JouwWeb) laat Google niet toe. DKIM per merkdomein lost dat op.
# irondeal.eu staat bij OVH; daarvoor dezelfde twee TXT-records met de hand in de OVH-zone.
#
# Per domein: maak in Google Admin de DKIM-sleutel (admin.google.com, Apps, Google Workspace, Gmail,
# E-mail verifiëren, domein kiezen, "Nieuw record genereren", 2048, voorvoegsel google), kopieer de
# TXT-waarde (begint met v=DKIM1) en plak ze hier. Na het script in Google Admin "Verificatie starten".
# Gebruik: powershell -ExecutionPolicy Bypass -File scripts\zet-dkim-dmarc.ps1

$ErrorActionPreference = 'Stop'
# Node zoeken: de Codex-runtime wisselt van map bij een update, dus meerdere plaatsen proberen.
$kandidaten = @(
  (Join-Path $env:USERPROFILE '.tools\node\node.exe'),
  (Get-ChildItem "$env:LOCALAPPDATA\node-portable\*\node.exe" -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -ExpandProperty FullName),
  (Get-ChildItem 'C:\Program Files\WindowsApps\OpenAI.CodexPrimaryRuntime*\dependencies\node\bin\node.exe' -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName),
  (Get-ChildItem "$env:LOCALAPPDATA\OpenAI\Codex\runtimes\*\bin\node.exe" -ErrorAction SilentlyContinue | Select-Object -ExpandProperty FullName),
  (Get-Command node -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
) | Where-Object { $_ -and (Test-Path $_) }
$node = $kandidaten | Select-Object -First 1
if (-not $node) { throw 'Node.js niet gevonden op deze pc. Laat Claude dit weten; er is niets gewijzigd.' }
$vc = 'C:\Users\delil\.tools\vercel-cli\node_modules\vercel\dist\vc.js'
$scope = 'het-gevelzorg-team'
$domeinen = 'keukensvoordeel.be','badkamervoordeel.be','ramen-en-deurenvoordeel.be','binnendeurenvoordeel.be','steigerdirect.be','punchsite.be'
$dmarc = 'v=DMARC1; p=none'

# De CLI als apart proces, zodat stderr van de CLI het script niet stopt in Windows PowerShell 5.1.
function Invoke-Vc([string[]]$Arguments) {
  $info = New-Object System.Diagnostics.ProcessStartInfo
  $info.FileName = $node
  $info.Arguments = (@($vc) + $Arguments | ForEach-Object { '"' + $_ + '"' }) -join ' '
  $info.UseShellExecute = $false; $info.CreateNoWindow = $true
  $info.RedirectStandardOutput = $true; $info.RedirectStandardError = $true
  $p = [System.Diagnostics.Process]::Start($info)
  $fouten = $p.StandardError.ReadToEndAsync(); $uit = $p.StandardOutput.ReadToEnd(); $p.WaitForExit()
  return @{ Code = $p.ExitCode; Tekst = $uit + $fouten.Result }
}

$verslag = @()
foreach ($d in $domeinen) {
  $bestaand = (Invoke-Vc @('dns', 'ls', $d, '--scope', $scope)).Tekst
  $dkim = (Read-Host "DKIM-waarde voor $d (begint met v=DKIM1; Enter = overslaan)").Trim() -replace '"', '' -replace '\s+', ' '
  if ($dkim) {
    if ($dkim -notmatch '^v=DKIM1;.*p=[A-Za-z0-9+/=]{100,}') { $verslag += "$d DKIM: waarde klopt niet, overgeslagen" }
    elseif ($bestaand -match 'google\._domainkey') { $verslag += "$d DKIM: stond er al, niet gewijzigd" }
    else {
      $r = Invoke-Vc @('dns', 'add', $d, 'google._domainkey', 'TXT', $dkim, '--scope', $scope)
      $verslag += "$d DKIM: " + $(if ($r.Code -eq 0) { 'gezet' } else { 'MISLUKT' })
    }
  } else { $verslag += "$d DKIM: overgeslagen" }
  if ($bestaand -match '_dmarc') { $verslag += "$d DMARC: stond er al, niet gewijzigd" }
  else {
    $r = Invoke-Vc @('dns', 'add', $d, '_dmarc', 'TXT', $dmarc, '--scope', $scope)
    $verslag += "$d DMARC: " + $(if ($r.Code -eq 0) { 'gezet' } else { 'MISLUKT' })
  }
}
$verslag | ForEach-Object { Write-Host $_ }
Write-Host 'Klik nu in Google Admin per domein op "Verificatie starten". Laat Claude weten: "dkim gezet".'
