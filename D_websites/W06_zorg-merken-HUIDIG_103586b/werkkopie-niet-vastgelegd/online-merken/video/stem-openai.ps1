# Maakt stemmen met uw eigen OpenAI-sleutel. De sleutel wordt verborgen gevraagd, alleen in het geheugen gebruikt en nergens bewaard of getoond.
# Gebruik: powershell -ExecutionPolicy Bypass -File stem-openai.ps1 [-Opdrachten stemproef\proef-openai.json]
param([string]$Opdrachten = (Join-Path $PSScriptRoot 'stemproef\proef-openai.json'))
$ErrorActionPreference = 'Stop'
$node = 'C:\Users\delil\AppData\Local\node-portable\node-v26.13.1-win-x64\node.exe'
Set-Location $PSScriptRoot
$secure = Read-Host 'Plak uw OpenAI-sleutel (wordt niet getoond) en druk op Enter' -AsSecureString
$bstr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
  $env:OPENAI_API_KEY = ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($bstr)).Trim()
  & $node (Join-Path $PSScriptRoot 'stem-openai.mjs') $Opdrachten
  if ($LASTEXITCODE -ne 0) { throw 'De stem is niet gemaakt.' }
  Write-Host 'Klaar. Zeg aan Claude: "proef klaar".'
} finally {
  Remove-Item Env:OPENAI_API_KEY -ErrorAction SilentlyContinue
  [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($bstr)
}
