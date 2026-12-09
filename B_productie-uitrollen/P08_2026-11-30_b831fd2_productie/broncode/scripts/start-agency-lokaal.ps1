# Starts the local Agency De Lille app in the background, independent of the Claude app.
# Used by the shortcut in the Windows Startup folder (runs when the owner signs in).
# - Does nothing if something already listens on port 3100.
# - Uses the existing Node runtime (no installs). Logs go to .agency-data/claude-lokaal/logs.
# - Secrets stay in .env.local, which Next.js reads itself; this script never prints them.
# Remove autostart: delete "Agency De Lille (lokaal).lnk" from the Startup folder (Win+R, shell:startup).
# After the online switchover (HOSTING-PLAN §9) the marker file below exists: this script then refuses to start,
# so nobody keeps working on the old local database by mistake. Fallback (§6) only on purpose: -Terugval.
param([switch]$Terugval)
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
Set-Location $root
$port = 3100
$logDir = Join-Path $root '.agency-data\claude-lokaal\logs'
New-Item -ItemType Directory -Force $logDir | Out-Null
$stamp = Get-Date -Format 'yyyy-MM-dd_HHmmss'
$runLog = Join-Path $logDir 'autostart.log'
function Write-RunLog([string]$text) { Add-Content -Path $runLog -Value ("{0} {1}" -f (Get-Date -Format s), $text) -Encoding utf8 }

$switched = Join-Path $root '.agency-data\claude-lokaal\OVERGESTAPT-NAAR-ONLINE.txt'
if ((Test-Path $switched) -and -not $Terugval) {
  Write-RunLog 'Overgestapt naar online; lokale agency niet gestart (terugval alleen met -Terugval).'
  exit 0
}
if ($Terugval) { Write-RunLog 'TERUGVAL: lokale agency bewust gestart ondanks de overstap.' }

$busy = $null
try { $busy = Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction Stop } catch {}
if ($busy) { Write-RunLog "Poort $port is al in gebruik; niets gestart."; exit 0 }

# Node: the exact existing path from migration/LOKALE_HULPMIDDELEN.json (WindowsApps cannot be listed,
# but a known path inside it can be executed), else node on PATH.
$node = $null
$tools = Join-Path $root 'migration\LOKALE_HULPMIDDELEN.json'
if (Test-Path $tools) {
  $node = (Get-Content $tools -Raw | ConvertFrom-Json) | Where-Object { $_.Name -eq 'node.exe' } |
    ForEach-Object { $_.Source } | Where-Object { Test-Path $_ } | Select-Object -First 1
}
if (-not $node) { $cmd = Get-Command node -ErrorAction SilentlyContinue; if ($cmd) { $node = $cmd.Source } }
# Fallbacks (29 Nov 2026: the Codex runtime path in LOKALE_HULPMIDDELEN.json changed with an update).
if (-not $node) { $node = @((Join-Path $env:LOCALAPPDATA 'node-portable\node-v26.13.1-win-x64\node.exe')) + @(Get-ChildItem (Join-Path $env:LOCALAPPDATA 'OpenAI\Codex\runtimes\cua_node\*\bin\node.exe') -ErrorAction SilentlyContinue | ForEach-Object FullName) | Where-Object { Test-Path $_ } | Select-Object -First 1 }
if (-not $node) { Write-RunLog 'Geen Node gevonden; app niet gestart.'; exit 1 }

if (-not (Test-Path (Join-Path $root '.next\BUILD_ID'))) {
  Write-RunLog 'Geen productiebuild gevonden; eerst bouwen.'
  & $node 'node_modules/next/dist/bin/next' build *> (Join-Path $logDir "build-$stamp.log")
  if ($LASTEXITCODE -ne 0) { Write-RunLog 'Build mislukt; zie build-log.'; exit 1 }
}

$out = Join-Path $logDir "server-$stamp.out.log"
$err = Join-Path $logDir "server-$stamp.err.log"
$proc = Start-Process -FilePath $node -ArgumentList @('node_modules/next/dist/bin/next','start','--hostname','127.0.0.1','--port',"$port") `
  -WorkingDirectory $root -WindowStyle Hidden -RedirectStandardOutput $out -RedirectStandardError $err -PassThru
Write-RunLog "App gestart (proces $($proc.Id)) op http://localhost:$port"

# Remove server logs older than 14 days.
Get-ChildItem $logDir -Filter 'server-*.log' | Where-Object { $_.LastWriteTime -lt (Get-Date).AddDays(-14) } | Remove-Item -Force -ErrorAction SilentlyContinue
