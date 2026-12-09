# Spreekt een tekst in met een stem die in Windows zelf zit (lokaal, gratis, geen account). Standaard: Bart (nl-BE).
# Gebruik: powershell -File stem-windows.ps1 -Uit stemproef\proef-bart.wav -Tekst "..." [-Stem Bart] [-Tempo 0.92] [-Toon -2]
param([Parameter(Mandatory)][string]$Uit, [Parameter(Mandatory)][string]$Tekst, [string]$Stem = "Bart", [double]$Tempo = 0.92, [int]$Toon = -2)
$ErrorActionPreference = "Stop"
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Media.SpeechSynthesis.SpeechSynthesizer, Windows.Media.SpeechSynthesis, ContentType = WindowsRuntime]
$null = [Windows.Storage.Streams.DataReader, Windows.Storage.Streams, ContentType = WindowsRuntime]
$wacht = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq "AsTask" -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Wacht($op, [type]$t) { $taak = $wacht.MakeGenericMethod($t).Invoke($null, @($op)); $taak.Wait(); $taak.Result }

$s = New-Object Windows.Media.SpeechSynthesis.SpeechSynthesizer
$s.Voice = [Windows.Media.SpeechSynthesis.SpeechSynthesizer]::AllVoices | Where-Object { $_.DisplayName -like "*$Stem*" } | Select-Object -First 1
if (-not $s.Voice) { throw "Stem $Stem staat niet op deze pc." }
$taal = $s.Voice.Language
$veilig = [System.Security.SecurityElement]::Escape($Tekst)
$ssml = "<speak version='1.0' xmlns='http://www.w3.org/2001/10/synthesis' xml:lang='$taal'><prosody rate='$Tempo' pitch='${Toon}st'>$veilig</prosody></speak>"
$stroom = Wacht ($s.SynthesizeSsmlToStreamAsync($ssml)) ([Windows.Media.SpeechSynthesis.SpeechSynthesisStream])
$lezer = New-Object Windows.Storage.Streams.DataReader($stroom.GetInputStreamAt(0))
$null = Wacht ($lezer.LoadAsync([uint32]$stroom.Size)) ([uint32])
$bytes = New-Object byte[] $stroom.Size
$lezer.ReadBytes($bytes)
[IO.File]::WriteAllBytes((Join-Path (Get-Location) $Uit), $bytes)
"klaar $Uit ($($s.Voice.DisplayName), $([math]::Round($bytes.Length / 1024)) kB)"
