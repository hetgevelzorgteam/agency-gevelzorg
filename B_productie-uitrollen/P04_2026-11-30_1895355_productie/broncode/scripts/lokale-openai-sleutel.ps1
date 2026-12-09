# Zet de OpenAI API-sleutel in het lokale bestand .env.local, zonder hem te tonen.
# Gebruik: open PowerShell in deze werkmap en voer uit:  .\scripts\lokale-openai-sleutel.ps1
# De sleutel komt NIET in chat, broncode, Git, exports of schermafbeeldingen. .env.local staat in .gitignore.
# Gebruik een sleutel uit het OpenAI-project met het gecontroleerde tegoed; er is geen betaalde fallback.
$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$envFile = Join-Path $root '.env.local'
if (-not (Test-Path $envFile)) { throw "Geen .env.local gevonden in $root. Deze werkmap is niet de lokale agency." }

$secure = Read-Host -AsSecureString 'Plak de OpenAI API-sleutel (onzichtbaar) en druk op Enter'
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try { $key = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim() } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr) }
if ($key -notmatch '^sk-[A-Za-z0-9_\-]{20,}$') { throw 'Dit lijkt geen OpenAI API-sleutel (verwacht: begint met sk-). Er is niets gewijzigd.' }

# Vervang alleen de regel OPENAI_API_KEY; alle andere lokale instellingen blijven ongewijzigd.
$lines = [IO.File]::ReadAllLines($envFile) | Where-Object { $_ -notmatch '^\s*OPENAI_API_KEY\s*=' }
$lines += "OPENAI_API_KEY=$key"
[IO.File]::WriteAllLines($envFile, [string[]]$lines, (New-Object System.Text.UTF8Encoding($false)))
$key = $null
Write-Host 'De sleutel is lokaal opgeslagen in .env.local (niet getoond).'
Write-Host 'Herstart nu de lokale app (of vraag Claude dat te doen) en klik op de startpagina op "Start de werkdag".'
