# Maakt de ingesproken stem van de PunchSite-film met uw eigen OpenAI-sleutel (kost naar schatting enkele eurocenten).
# De sleutel wordt verborgen gevraagd, alleen in het geheugen gebruikt en nergens bewaard of getoond.
# Gebruik: powershell -ExecutionPolicy Bypass -File online-merken\maak-stem.ps1

$ErrorActionPreference = 'Stop'
$node = 'C:\Users\delil\AppData\Local\OpenAI\Codex\runtimes\cua_node\6ef99b3d04073aa7\bin\node.exe'
if (-not (Test-Path $node)) { $node = (Get-Command node -ErrorAction Stop).Source }

$secure = Read-Host 'Plak uw OpenAI-sleutel (wordt niet getoond)' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:OPENAI_API_KEY = ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)).Trim()
  & $node (Join-Path $PSScriptRoot 'maak-stem.mjs')
  if ($LASTEXITCODE -ne 0) { throw 'De stem is niet gemaakt.' }
  Write-Host 'Stem klaar. Laat Claude weten: "stem gemaakt".'
} finally {
  Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}
