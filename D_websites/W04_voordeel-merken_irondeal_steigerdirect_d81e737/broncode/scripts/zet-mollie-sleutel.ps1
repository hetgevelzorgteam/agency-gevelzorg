# Zet uw Mollie-sleutel als MOLLIE_API_KEY bij de PunchSite-website en bij de agency op Vercel. Publiceert niets.
# De website heeft de sleutel nodig om te laten betalen, de agency om de betaling te controleren voor de factuur.
# De sleutel wordt verborgen gevraagd, alleen in het geheugen gebruikt en nergens bewaard of getoond.
# Gebruik: powershell -ExecutionPolicy Bypass -File scripts\zet-mollie-sleutel.ps1

$ErrorActionPreference = 'Stop'
$node = 'C:\Users\delil\AppData\Local\OpenAI\Codex\runtimes\cua_node\6ef99b3d04073aa7\bin\node.exe'
if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction Stop).Source }
$vc = 'C:\Users\delil\.tools\vercel-cli\node_modules\vercel\dist\vc.js'

Write-Host 'U vindt de sleutel in uw Mollie-dashboard bij Developers. Begin met de testsleutel (test_...).'
$secure = Read-Host 'Plak de Mollie-sleutel (wordt niet getoond)' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
Push-Location (Join-Path $PSScriptRoot '..\dist\punchsite')
try {
  $plain = ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)).Trim()
  if ($plain -notmatch '^(test|live)_[A-Za-z0-9]{20,}$') { throw 'Dat lijkt geen Mollie-sleutel (test_... of live_...).' }
  $soort = $plain.Substring(0, 4)
  $ErrorActionPreference = 'Continue'
  # Eerst de website (de gekoppelde map), dan het agency-project via zijn vaste Vercel-nummers.
  foreach ($doel in @(@{ naam = 'website PunchSite'; project = '' }, @{ naam = 'agency'; project = 'prj_6oCN0mGeK3t9YxqXBPzoIA8AFMcT' })) {
    if ($doel.project) { $env:VERCEL_ORG_ID = 'team_KJHytPEgEolx3hE8ejqJUxqB'; $env:VERCEL_PROJECT_ID = $doel.project }
    & $node $vc env rm MOLLIE_API_KEY production --yes --scope het-gevelzorg-team *> $null
    $out = $plain | & $node $vc env add MOLLIE_API_KEY production --scope het-gevelzorg-team 2>&1 | Out-String
    if ($out -notmatch 'Added|Success') { throw "$($doel.naam): de sleutel is niet opgeslagen bij Vercel." }
    Write-Host "$($doel.naam): sleutel ($soort) opgeslagen."
  }
  Write-Host 'Klaar. De sleutel werkt na een nieuwe publicatie. Laat Claude weten: "mollie gezet".'
} finally {
  Remove-Item Env:VERCEL_ORG_ID, Env:VERCEL_PROJECT_ID -ErrorAction SilentlyContinue
  Pop-Location
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
  Remove-Variable plain -ErrorAction SilentlyContinue
}
