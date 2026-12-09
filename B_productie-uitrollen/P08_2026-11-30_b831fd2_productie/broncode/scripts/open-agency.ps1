# Opens the newest working Agency De Lille (owner 29 Nov 2026: "one icon that always shows the right, most recent agency").
# 1. Online first: the new version answers /api/status with 200 (the old online version has no such route and gives 404).
# 2. Otherwise the agency on this PC (127.0.0.1:3100), started with the existing start script when it is not running.
#    After the switchover to online, step 1 always wins, so the local copy is never used by mistake.
# 3. Nothing reachable: open the online address anyway, so the owner sees what is wrong.
$ErrorActionPreference = 'SilentlyContinue'
$online = 'https://agency.gevelzorg-b2b.com/'
$local = 'http://127.0.0.1:3100/'
function Test-Status([string]$url) {
  try { (Invoke-WebRequest ($url + 'api/status') -UseBasicParsing -TimeoutSec 8).StatusCode -eq 200 } catch { $false }
}
if (Test-Status $online) { Start-Process $online; exit }
# After the switchover never fall back to the old local database: open online, even if it is briefly unreachable.
if (Test-Path (Join-Path (Split-Path -Parent $PSScriptRoot) '.agency-data\claude-lokaal\OVERGESTAPT-NAAR-ONLINE.txt')) { Start-Process $online; exit }
if (-not (Test-Status $local)) {
  $start = Join-Path $PSScriptRoot 'start-agency-lokaal.ps1'
  if (Test-Path $start) {
    Start-Process powershell -ArgumentList '-ExecutionPolicy', 'Bypass', '-File', $start -WindowStyle Hidden
    for ($i = 0; $i -lt 30 -and -not (Test-Status $local); $i++) { Start-Sleep -Seconds 2 }
  }
}
if (Test-Status $local) { Start-Process $local } else { Start-Process $online }
