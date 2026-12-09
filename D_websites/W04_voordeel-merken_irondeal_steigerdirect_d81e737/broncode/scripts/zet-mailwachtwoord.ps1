# Zet het Google-app-wachtwoord van info@gevelzorg.be als SMTP_PASSWORD bij de 7 merksites op Vercel
# en bouwt de huidige live versie van elke site opnieuw op, zodat de contactformulieren echt mailen.
# Het wachtwoord wordt verborgen gevraagd, alleen in het geheugen gebruikt en nergens bewaard of getoond.
# Gebruik: rechtsklik > "Uitvoeren met PowerShell", of in een terminal: powershell -ExecutionPolicy Bypass -File scripts\zet-mailwachtwoord.ps1
#
# Bewust "redeploy" van wat nu live staat (opgezocht via het domein) en geen upload uit dist:
# zo overschrijft dit script nooit een nieuwere versie die een andere sessie online zette.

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
$root = Join-Path $PSScriptRoot '..\dist'
$scope = 'het-gevelzorg-team'
$sites = [ordered]@{
  'keukensvoordeel' = 'keukensvoordeel.be'; 'steigerdirect' = 'steigerdirect.be'; 'ramen-en-deurenvoordeel' = 'ramen-en-deurenvoordeel.be'
  'badkamervoordeel' = 'badkamervoordeel.be'; 'binnendeurenvoordeel' = 'binnendeurenvoordeel.be'; 'irondeal' = 'irondeal.eu'; 'punchsite' = 'punchsite.be'
}

# De CLI draait als apart proces: Windows PowerShell 5.1 maakt anders van elke stderr-regel een fout (en de
# Vercel-CLI schrijft altijd naar stderr), en zet bij doorsturen een regeleinde achter de invoer, wat het
# opgeslagen wachtwoord onbruikbaar zou maken. Hier gaat de invoer er exact in, zonder regeleinde.
function Invoke-Vc([string[]]$Arguments, [string]$Invoer = $null) {
  $info = New-Object System.Diagnostics.ProcessStartInfo
  $info.FileName = $node
  $info.Arguments = (@($vc) + $Arguments | ForEach-Object { '"' + $_ + '"' }) -join ' '
  $info.WorkingDirectory = (Get-Location).Path
  $info.UseShellExecute = $false; $info.CreateNoWindow = $true
  $info.RedirectStandardInput = $true; $info.RedirectStandardOutput = $true; $info.RedirectStandardError = $true
  # .NET Framework schrijft bij het starten al een BOM (ef bb bf) op de invoer als de console-invoercodering er een heeft.
  $oudeCodering = [Console]::InputEncoding
  [Console]::InputEncoding = New-Object System.Text.UTF8Encoding $false
  try { $p = [System.Diagnostics.Process]::Start($info) } finally { [Console]::InputEncoding = $oudeCodering }
  $fouten = $p.StandardError.ReadToEndAsync()
  # Ruwe bytes op de onderliggende stroom: de StreamWriter zou anders een onzichtbaar BOM-teken vooraan zetten.
  $stroom = $p.StandardInput.BaseStream
  if ($Invoer) { $bytes = [Text.Encoding]::ASCII.GetBytes($Invoer); $stroom.Write($bytes, 0, $bytes.Length); $stroom.Flush() }
  $stroom.Close()
  $uit = $p.StandardOutput.ReadToEnd(); $p.WaitForExit()
  return @{ Code = $p.ExitCode; Tekst = $uit + $fouten.Result }
}

Write-Host 'Maak eerst een app-wachtwoord voor info@gevelzorg.be op https://myaccount.google.com/apppasswords'
$secure = Read-Host 'Plak het app-wachtwoord (16 letters, wordt niet getoond)' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
$mislukt = @()
try {
  $plain = ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)) -replace '\s', ''
  if ($plain.Length -ne 16) { throw 'Dat lijkt geen app-wachtwoord van 16 letters. Er is niets gewijzigd.' }
  foreach ($s in $sites.Keys) {
    $domein = $sites[$s]
    Push-Location (Join-Path $root $s)
    try {
      $toegevoegd = Invoke-Vc @('env', 'add', 'SMTP_PASSWORD', '--environment', 'production', '--sensitive', '--force', '--yes', '--scope', $scope) $plain
      if ($toegevoegd.Code -ne 0) { $mislukt += "$s (wachtwoord niet opgeslagen)"; continue }
      $opnieuw = Invoke-Vc @('redeploy', $domein, '--scope', $scope)
      if ($opnieuw.Code -ne 0) { $mislukt += "$s (opnieuw online zetten mislukt)"; continue }
      Write-Host "$s : klaar"
    } finally { Pop-Location }
  }
} finally {
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  Remove-Variable plain -ErrorAction SilentlyContinue
}
if ($mislukt.Count) { Write-Host ('Niet gelukt: ' + ($mislukt -join ', ') + '. Laat Claude dit weten.') -ForegroundColor Yellow }
else { Write-Host 'Alle formulieren staan aan. Laat Claude weten: "wachtwoord gezet".' }
