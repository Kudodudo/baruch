# Lädt einmalig alles, was Baruch braucht: Python, zwei Python-Pakete, Spracherkennung und Sprachmodell.
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$w = Join-Path $PSScriptRoot 'werkzeug'
New-Item -ItemType Directory -Force $w | Out-Null

function FindePython {
  foreach ($k in @('py', 'python', "$env:LOCALAPPDATA\Programs\Python\Python312\python.exe")) {
    try {
      $pfad = & $k -c "import sys; assert sys.version_info >= (3, 9); print(sys.executable)" 2>$null
      if ($LASTEXITCODE -eq 0 -and $pfad) { return $pfad }
    } catch {}
  }
}
function Lade($url, $ziel, $sha) {
  if ((Test-Path $ziel) -and (Get-FileHash $ziel -Algorithm SHA256).Hash -eq $sha) { return }
  Write-Host "Lade $(Split-Path $ziel -Leaf) ..."
  curl.exe -L --fail --retry 3 --progress-bar -o $ziel $url
  if ($LASTEXITCODE -ne 0) { throw "Download fehlgeschlagen: $url" }
  if ((Get-FileHash $ziel -Algorithm SHA256).Hash -ne $sha) { throw "Datei beschädigt, bitte noch einmal starten: $ziel" }
}

$python = FindePython
if (-not $python) {
  Write-Host 'Installiere Python ...'
  winget install -e --id Python.Python.3.12 --scope user --silent --accept-package-agreements --accept-source-agreements
  $python = FindePython
  if (-not $python) { throw 'Python wurde nicht gefunden. Bitte Python von python.org installieren und neu starten.' }
}
& $python -m pip install --user --quiet --disable-pip-version-check pypdfium2 pillow
if ($LASTEXITCODE -ne 0) { throw 'Die Python-Pakete liessen sich nicht installieren.' }
if (-not (Test-Path "$env:WINDIR\System32\vcruntime140.dll")) {
  winget install -e --id Microsoft.VCRedist.2015+.x64 --accept-package-agreements --accept-source-agreements
}

# Mit NVIDIA-Grafikkarte das grosse, genaue Modell, sonst das kleine, damit es schnell genug bleibt
$nvidia = [bool](Get-CimInstance Win32_VideoController | Where-Object { $_.Name -match 'NVIDIA' })
$basis = 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907'
$hf = 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main'
if ($nvidia) {
  $zip = 'whisper-bin-win-cuda-12.4.0-x64.zip'; $zipSha = '34f872ce724ca1ff0a4afca481853e5ee74250f8cb22153e499f953562846039'
  $modell = 'ggml-large-v3-turbo.bin'; $modellSha = '1fc70f774d38eb169993ac391eea357ef47c88757ef72ee5943879b7e8e2bc69'
} else {
  $zip = 'whisper-bin-x64.zip'; $zipSha = 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b'
  $modell = 'ggml-small.bin'; $modellSha = '1be3a9b2063867b937e64e2ec7483364a79917e157fa98c5d94b5c1fffea987b'
}
Lade "$basis/$zip" "$w\$zip" $zipSha
Lade "$hf/$modell" "$w\$modell" $modellSha
Expand-Archive "$w\$zip" "$w\whisper" -Force
$server = Get-ChildItem "$w\whisper" -Recurse -Filter 'whisper-server.exe' | Select-Object -First 1
if (-not $server) { throw "whisper-server.exe fehlt im Paket $zip." }

# Verknüpfung auf den Schreibtisch
$s = (New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path ([Environment]::GetFolderPath('Desktop')) 'Baruch.lnk'))
$s.TargetPath = Join-Path $PSScriptRoot 'Baruch starten.bat'
$s.WorkingDirectory = $PSScriptRoot
$s.IconLocation = Join-Path $PSScriptRoot 'baruch.ico'
$s.Save()

@{ python = $python; whisper = $server.FullName; modell = "$w\$modell" } | ConvertTo-Json | Set-Content "$w\einstellungen.json" -Encoding UTF8
Write-Host 'Einrichtung fertig.'
