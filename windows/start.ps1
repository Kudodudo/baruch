# Startet Baruch: beim ersten Mal mit Einrichtung, danach direkt.
$ErrorActionPreference = 'Stop'
$adresse = 'http://localhost:8766/'
function Laeuft { try { $null = Invoke-WebRequest $adresse -UseBasicParsing -TimeoutSec 2; $true } catch { $false } }
function Oeffne { try { Start-Process chrome $adresse } catch { Start-Process $adresse } }
if (Laeuft) { Oeffne; exit }

$datei = Join-Path $PSScriptRoot 'werkzeug\einstellungen.json'
$gut = $false
if (Test-Path $datei) {
  $e = Get-Content $datei -Raw -Encoding UTF8 | ConvertFrom-Json
  $gut = (Test-Path $e.python) -and (Test-Path $e.whisper) -and (Test-Path $e.modell)
}
if (-not $gut) {
  & (Join-Path $PSScriptRoot 'einrichten.ps1')
  $e = Get-Content $datei -Raw -Encoding UTF8 | ConvertFrom-Json
}
$env:PYTHONUTF8 = '1'
$env:PREDIGT_WHISPER = $e.whisper
$env:PREDIGT_MODELL = $e.modell
$env:PREDIGT_THREADS = [string][Math]::Max(4, [int]((Get-CimInstance Win32_Processor | Measure-Object NumberOfCores -Sum).Sum))
$p = Start-Process $e.python 'server.py' -WorkingDirectory (Join-Path $PSScriptRoot 'app') -NoNewWindow -PassThru
for ($i = 0; $i -lt 60 -and -not (Laeuft); $i++) { Start-Sleep 1 }
Oeffne
Write-Host 'Baruch läuft. Dieses Fenster offen lassen, zum Beenden schliessen.'
$p.WaitForExit()
