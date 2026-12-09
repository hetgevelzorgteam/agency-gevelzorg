# Overstap naar online (docs/HOSTING-PLAN.md §9). Voer één stap tegelijk uit in een eigen PowerShell-venster:
#   powershell -ExecutionPolicy Bypass -File scripts\hosting\overstap.ps1 -Stap telling
# Stappen: telling | schema | controle | repetitie | samenvoegen | natelling
# De verbindingsreeks van de online database wordt bij elke stap verborgen gevraagd, alleen aan dit ene
# proces doorgegeven en daarna gewist. Ze wordt nooit getoond, gelogd of opgeslagen.
param([Parameter(Mandatory = $true)][ValidateSet('telling', 'schema', 'controle', 'repetitie', 'samenvoegen', 'natelling')][string]$Stap,
  # Optioneel: instellingen die u na de telling bij naam goedkeurt, gescheiden door komma's (bv. ventures_autonomy,manager_autonomy).
  [ValidatePattern('^[a-z0-9_,:-]*$')][string]$Instellingen = '')
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent (Split-Path -Parent $PSScriptRoot)
Set-Location $root

$node = $null
$tools = Join-Path $root 'migration\LOKALE_HULPMIDDELEN.json'
if (Test-Path $tools) { $node = (Get-Content $tools -Raw | ConvertFrom-Json) | Where-Object { $_.Name -eq 'node.exe' } | ForEach-Object { $_.Source } | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $node) { $cmd = Get-Command node -ErrorAction SilentlyContinue; if ($cmd) { $node = $cmd.Source } }
# Fallbacks (29 Nov 2026: the Codex runtime path in LOKALE_HULPMIDDELEN.json changed with an update).
if (-not $node) { $node = @((Join-Path $env:LOCALAPPDATA 'node-portable\node-v26.13.1-win-x64\node.exe')) + @(Get-ChildItem (Join-Path $env:LOCALAPPDATA 'OpenAI\Codex\runtimes\cua_node\*\bin\node.exe') -ErrorAction SilentlyContinue | ForEach-Object FullName) | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $node) { throw 'Geen Node gevonden.' }
$tsx = Join-Path $root 'node_modules\tsx\dist\cli.mjs'
$local = '.agency-data\claude-lokaal\postgres'
$out = '.agency-data\reconcile'

$extra = @(); if ($Instellingen) { $extra = @("--neem-instellingen=$Instellingen") }
function Invoke-Tsx([string[]]$arguments) { & $node $tsx @arguments; if ($LASTEXITCODE -ne 0) { throw "Stap '$Stap' gestopt (code $LASTEXITCODE). Er is niets half geschreven." } }
function Read-Connection {
  $secure = Read-Host 'Plak de verbindingsreeks van de online database (wordt niet getoond)' -AsSecureString
  $plain = [Runtime.InteropServices.Marshal]::PtrToStringBSTR([Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure))
  if (-not $plain.StartsWith('postgres')) { throw 'Dit lijkt geen PostgreSQL-verbindingsreeks.' }
  $env:PROD_DATABASE_URL = $plain
  return ([Uri]($plain -replace '^postgres(ql)?://', 'https://')).Host
}
function Confirm-Host([string]$dbHost, [string]$what) {
  Write-Host "Doeldatabase: $dbHost"
  if ((Read-Host "Typ JA om $what op deze database uit te voeren") -ne 'JA') { throw 'Afgebroken door de eigenaar. Er is niets gewijzigd.' }
}
function Get-LatestReport { $file = Get-ChildItem $out -Filter 'vergelijking-*.json' | Sort-Object LastWriteTime -Descending | Select-Object -First 1; if (-not $file) { throw 'Nog geen telling; voer eerst -Stap telling uit.' }; return $file.FullName }

try {
  $dbHost = Read-Connection
  switch ($Stap) {
    'telling' {
      Invoke-Tsx @('scripts/hosting/reconcile.ts', 'inventory', '--source=productie', '--from-db=PROD_DATABASE_URL')
      Invoke-Tsx @('scripts/hosting/reconcile.ts', 'inventory', '--source=lokaal', "--from-pglite=$local")
      Invoke-Tsx @('scripts/hosting/reconcile.ts', 'inventory', '--source=basis', '--from-file=.agency-data/migration/operationele-historie.json')
      Invoke-Tsx @('scripts/hosting/reconcile.ts', 'diff')
    }
    'schema' { Confirm-Host $dbHost 'de schema-update'; Invoke-Tsx @('scripts/hosting/migrate-online.ts', '--from-env=PROD_DATABASE_URL', "--confirm-host=$dbHost") }
    'controle' { Invoke-Tsx (@('scripts/hosting/merge.ts', "--report=$(Get-LatestReport)", "--from-pglite=$local", '--to-db=PROD_DATABASE_URL') + $extra) }
    'repetitie' { Confirm-Host $dbHost 'de generale repetitie (wordt teruggedraaid)'; Invoke-Tsx (@('scripts/hosting/merge.ts', "--report=$(Get-LatestReport)", "--from-pglite=$local", '--to-db=PROD_DATABASE_URL', '--rehearse', "--confirm-host=$dbHost") + $extra) }
    'samenvoegen' { Confirm-Host $dbHost 'het echte samenvoegen'; Invoke-Tsx (@('scripts/hosting/merge.ts', "--report=$(Get-LatestReport)", "--from-pglite=$local", '--to-db=PROD_DATABASE_URL', '--apply', '--zonder-beoordeelde', "--confirm-host=$dbHost") + $extra) }
    'natelling' {
      Invoke-Tsx @('scripts/hosting/reconcile.ts', 'inventory', '--source=productie', '--from-db=PROD_DATABASE_URL')
      Invoke-Tsx @('scripts/hosting/reconcile.ts', 'diff')
      Write-Host 'Controle: "alleen lokaal nieuw" en "lokaal gewijzigd" moeten nu 0 zijn.'
    }
  }
} finally {
  Remove-Item Env:PROD_DATABASE_URL -ErrorAction SilentlyContinue
}
