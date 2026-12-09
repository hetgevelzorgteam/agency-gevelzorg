# Controleert of online betalen voor PunchSite klaarstaat. Leest alleen; wijzigt en toont geen sleutels.
# Gebruik: powershell -ExecutionPolicy Bypass -File scripts\controle-betalen.ps1

$ErrorActionPreference = 'Continue'
$node = 'C:\Users\delil\AppData\Local\OpenAI\Codex\runtimes\cua_node\6ef99b3d04073aa7\bin\node.exe'
if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction Stop).Source }
$vc = 'C:\Users\delil\.tools\vercel-cli\node_modules\vercel\dist\vc.js'
$script:open = @()
function Toon($goed, $wat, $doen) {
  if ($goed) { Write-Host "[klaar] $wat" -ForegroundColor Green }
  else { Write-Host "[open]  $wat. Doen: $doen" -ForegroundColor Yellow; $script:open += $doen }
}
function Haal($url) { try { (Invoke-WebRequest -UseBasicParsing $url -TimeoutSec 25).Content } catch { '' } }
function Namen($project) {
  if ($project) { $env:VERCEL_ORG_ID = 'team_KJHytPEgEolx3hE8ejqJUxqB'; $env:VERCEL_PROJECT_ID = $project }
  $uit = & $node $vc env ls production --scope het-gevelzorg-team 2>&1 | Out-String
  Remove-Item Env:VERCEL_ORG_ID, Env:VERCEL_PROJECT_ID -ErrorAction SilentlyContinue
  $uit
}

Write-Host 'Website'
$voorwaarden = Haal 'https://punchsite.be/voorwaarden'
Toon ($voorwaarden -match 'Levering' -and $voorwaarden -match 'terugbetalen') 'Voorwaarden met levering en terugbetaling' 'de nieuwe versie publiceren (vraag Claude)'
Toon ((Haal 'https://punchsite.be/privacy') -match 'Mollie') 'Privacyverklaring noemt Mollie' 'vraag Claude'

Write-Host 'Instellingen op Vercel'
Push-Location (Join-Path $PSScriptRoot '..\dist\punchsite')
$site = Namen ''
Pop-Location
Toon ($site -match 'SMTP_PASSWORD') 'Mailwachtwoord bij de website' 'scripts\zet-mailwachtwoord.ps1 uitvoeren'
Toon ($site -match 'MOLLIE_API_KEY') 'Mollie-sleutel bij de website' 'Mollie-account maken en scripts\zet-mollie-sleutel.ps1 uitvoeren'
$agency = Namen 'prj_6oCN0mGeK3t9YxqXBPzoIA8AFMcT'
Toon ($agency -match 'MOLLIE_API_KEY') 'Mollie-sleutel bij de agency (voor de facturen)' 'scripts\zet-mollie-sleutel.ps1 uitvoeren'

Write-Host 'Werking'
$api = Haal 'https://punchsite.be/api/bestel'
Toon ($api -match '"mail":true') 'Bestellingen komen per mail binnen' 'na het mailwachtwoord opnieuw publiceren'
Toon ($api -match '"actief":true') 'Online betalen staat aan' 'na de Mollie-sleutel opnieuw publiceren'
if ($api -match '"test":true') { Write-Host 'Let op: er staat nu een TESTsleutel. Klanten kunnen niet echt betalen.' -ForegroundColor Yellow }

Write-Host ''
if ($script:open.Count) { Write-Host "Nog $($script:open.Count) punten open." } else { Write-Host 'Alles staat klaar voor online betalen.' }
