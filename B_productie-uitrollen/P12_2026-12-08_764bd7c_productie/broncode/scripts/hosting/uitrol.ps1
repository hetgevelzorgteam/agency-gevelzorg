# Vaste uitrolwerkwijze naar de ene link van de agency (migration/VASTE_LINK.md).
#   Proef (mag altijd):     powershell -ExecutionPolicy Bypass -File scripts\hosting\uitrol.ps1 -Commit <commit>
#   Productie (na akkoord): powershell -ExecutionPolicy Bypass -File scripts\hosting\uitrol.ps1 -Commit <commit> -Doel productie -Akkoord "eindcontrole akkoord"
# Regels:
# - Altijd uit een schone `git archive` van precies één vastgelegde commit, nooit uit de gedeelde werkmap.
#   Niet-vastgelegd werk van parallelle sessies kan dus nooit mee online gaan.
# - Productie gaat altijd eerst door een staging-build van dezelfde export in dezelfde run. Faalt die, dan stopt alles.
# - Productie alleen met het letterlijke "eindcontrole akkoord" van de eigenaar.
# - Geen geheimen: de export bevat geen .env-bestanden; variabelen staan alleen in Vercel en worden niet gelezen.
# - Geen downloads: gebruikt de bestaande Node en de al aanwezige Vercel-CLI.
param(
  [string]$Commit = 'HEAD',
  [ValidateSet('staging', 'productie')][string]$Doel = 'staging',
  [string]$Akkoord = ''
)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $root
$team = 'het-gevelzorg-team'
$stagingProject = 'agency-de-lille-staging'
$productionProject = 'agency-de-lille'
$productionUrl = 'https://agency-de-lille.vercel.app'
$vasteLink = 'https://agency.gevelzorg-b2b.com'

if ($Doel -eq 'productie' -and $Akkoord -cne 'eindcontrole akkoord') {
  throw 'Productie vraagt het letterlijke akkoord van de eigenaar: -Akkoord "eindcontrole akkoord". Er is niets uitgerold.'
}

# Node: eerst het geregistreerde pad, dan PATH, dan de draagbare Node van deze pc.
$node = $null
$tools = Join-Path $root 'migration\LOKALE_HULPMIDDELEN.json'
if (Test-Path $tools) { $node = (Get-Content $tools -Raw | ConvertFrom-Json) | Where-Object { $_.Name -eq 'node.exe' } | ForEach-Object { $_.Source } | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $node) { $cmd = Get-Command node -ErrorAction SilentlyContinue; if ($cmd) { $node = $cmd.Source } }
if (-not $node) { $node = Get-ChildItem "$env:LOCALAPPDATA\node-portable" -Filter node.exe -Recurse -Depth 2 -ErrorAction SilentlyContinue | Sort-Object FullName -Descending | Select-Object -First 1 -ExpandProperty FullName }
if (-not $node) { throw 'Geen Node gevonden.' }

# Vercel-CLI: de al aanwezige kopie in de npx-cache (hoogste versie). Er wordt niets gedownload.
$vc = Get-ChildItem "$env:LOCALAPPDATA\npm-cache\_npx" -Directory -ErrorAction SilentlyContinue | ForEach-Object {
  $pkg = Join-Path $_.FullName 'node_modules\vercel\package.json'
  if (Test-Path $pkg) { [pscustomobject]@{ Version = [version]((Get-Content $pkg -Raw | ConvertFrom-Json).version); Js = Join-Path $_.FullName 'node_modules\vercel\dist\vc.js' } }
} | Sort-Object Version -Descending | Select-Object -First 1
if (-not $vc) { throw 'Geen Vercel-CLI gevonden in de npx-cache.' }

function Invoke-Vercel([string[]]$arguments) {
  $ErrorActionPreference = 'Continue'
  $lines = & $node $vc.Js @arguments --scope $team 2>&1 | ForEach-Object { "$_" } | Where-Object { $_ -notmatch 'claude-code-hint' }
  $code = $LASTEXITCODE
  $lines | ForEach-Object { Write-Host $_ }
  if ($code -ne 0) { throw "Vercel stopte met code $code." }
  return $lines
}
function Get-DeployUrl($lines) {
  $url = $lines | Select-String -Pattern 'https://[a-z0-9-]+\.vercel\.app' -AllMatches | ForEach-Object { $_.Matches.Value } | Select-Object -Last 1
  if (-not $url) { throw 'Geen uitrol-adres ontvangen van Vercel.' }
  return $url
}
function Test-Ready([string]$url) {
  $info = Invoke-Vercel @('inspect', $url, '--wait', '--timeout', '10m')
  if (-not ($info -match 'Ready')) { throw "Uitrol $url is niet READY." }
}

# 1. Schone export van één commit.
$sha = (git rev-parse --verify "$Commit^{commit}").Trim()
if ($LASTEXITCODE -ne 0 -or -not $sha) { throw "Commit '$Commit' bestaat niet." }
$short = $sha.Substring(0, 7)
$subject = (git log -1 --format=%s $sha)
Write-Host "Commit $short : $subject"
$work = Join-Path $env:TEMP "agency-uitrol\$short"
if (Test-Path $work) { Remove-Item $work -Recurse -Force }
New-Item -ItemType Directory -Force $work | Out-Null
$tar = "$work.tar"
git archive --format=tar -o $tar $sha
if ($LASTEXITCODE -ne 0) { throw 'git archive mislukte.' }
& "$env:SystemRoot\System32\tar.exe" -xf $tar -C $work
if ($LASTEXITCODE -ne 0) { throw 'Uitpakken van de export mislukte.' }
Remove-Item $tar -Force
if (Get-ChildItem $work -Filter '.env*' -Force | Where-Object { $_.Name -ne '.env.example' }) { throw 'De export bevat een .env-bestand; gestopt.' }

$log = Join-Path $root '.agency-data\uitrol'
New-Item -ItemType Directory -Force $log | Out-Null
$logFile = Join-Path $log 'uitrol-log.txt'
function Write-Log([string]$line) { Add-Content $logFile ("{0:yyyy-MM-dd HH:mm} {1}" -f (Get-Date), $line) -Encoding utf8; Write-Host $line }

try {
  # 2. Staging: remote build en typecheck van precies deze export (preview, zonder productiegegevens).
  $meta = @('--meta', "commit=$sha", '--meta', 'bron=git-archive')
  $stagingUrl = Get-DeployUrl (Invoke-Vercel (@('deploy', $work, '--yes', '--archive=tgz', '--project', $stagingProject) + $meta))
  Test-Ready $stagingUrl
  Write-Log "staging READY $short $stagingUrl"
  if ($Doel -eq 'staging') { Write-Host "Klaar: $short bouwt op staging. Productie is niet aangeraakt."; return }

  # 3. Productie: dezelfde export, pas na de geslaagde staging-build hierboven.
  $prodUrl = Get-DeployUrl (Invoke-Vercel (@('deploy', $work, '--prod', '--yes', '--archive=tgz', '--project', $productionProject) + $meta))
  Test-Ready $prodUrl
  Write-Log "productie READY $short $prodUrl"

  # 4. Controle op de vaste link.
  $status = try { (Invoke-WebRequest "$productionUrl/api/status" -UseBasicParsing -TimeoutSec 30).StatusCode } catch { $_.Exception.Response.StatusCode.value__ }
  $login = try { (Invoke-WebRequest "$vasteLink/login" -UseBasicParsing -TimeoutSec 30).StatusCode } catch { $_.Exception.Response.StatusCode.value__ }
  Write-Log "controle /api/status=$status, $vasteLink/login=$login"
  if ($status -ne 200 -or $login -ne 200) { Write-Host "LET OP: controle niet groen. Terugdraaien: vercel rollback (vorige productie-uitrol) of HOSTING-PLAN §6." -ForegroundColor Yellow }
  else { Write-Host "Klaar: $vasteLink toont nu commit $short. Meld u aan met uw pincode." -ForegroundColor Green }
} finally {
  if (Test-Path $work) { Remove-Item $work -Recurse -Force -ErrorAction SilentlyContinue }
}
