# Zet de Meta-sleutel (systeemgebruiker van portfolio DeliBo) voor de Facebook- en advertentie-automaat van PunchSite.
# Gebruik: open PowerShell in deze werkmap en voer uit:  .\scripts\zet-meta-sleutel.ps1
# De sleutel wordt niet getoond en komt niet in chat, broncode, Git of schermafbeeldingen.
# Hij gaat naar .env.local (lokale agency) en, als de Vercel-CLI hier aangemeld is, naar de productieomgeving.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env.local'
if (-not (Test-Path $envFile)) { throw "Geen .env.local gevonden in $root. Deze werkmap is niet de lokale agency." }

$secure = Read-Host -AsSecureString 'Plak de Meta-sleutel van de systeemgebruiker (onzichtbaar) en druk op Enter'
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
if ($key -notmatch '^EA[A-Za-z0-9]{40,}$') { throw 'Dit lijkt geen Meta-sleutel (verwacht: begint met EA). Er is niets gewijzigd.' }

$values = [ordered]@{ META_ACCESS_TOKEN = $key; META_PAGE_ID = '1560847593771207'; META_AD_ACCOUNT_ID = '1304764451207511' }
$lines = [IO.File]::ReadAllLines($envFile) | Where-Object { $_ -notmatch '^\s*(META_ACCESS_TOKEN|META_PAGE_ID|META_AD_ACCOUNT_ID)\s*=' }
foreach ($k in $values.Keys) { $lines += "$k=$($values[$k])" }
[IO.File]::WriteAllLines($envFile, [string[]]$lines, (New-Object System.Text.UTF8Encoding($false)))
Write-Host 'Lokaal opgeslagen in .env.local (niet getoond).'

if (Get-Command vercel -ErrorAction SilentlyContinue) {
  foreach ($k in $values.Keys) {
    vercel env rm $k production --yes 2>$null | Out-Null
    $values[$k] | vercel env add $k production | Out-Null
  }
  Write-Host 'Ook in Vercel (productie) gezet. Een nieuwe uitrol neemt de sleutel op.'
} else { Write-Host 'Vercel-CLI niet gevonden: zet META_ACCESS_TOKEN, META_PAGE_ID en META_AD_ACCOUNT_ID zelf in het Vercel-project (Settings, Environment Variables).' }
$key = $null; $values = $null
Write-Host 'Zet daarna de automaten aan:  npx tsx --env-file=.env.local scripts/punchsite-facebook.ts posts-aan'
