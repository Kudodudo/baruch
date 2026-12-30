# Liest den Text auf Folienbildern mit der Texterkennung von Windows (bleibt auf dem PC).
# Ausgabe: JSON-Liste mit einem Text je Bild.
param([Parameter(ValueFromRemainingArguments = $true)][string[]]$bilder)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$null = [Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
$null = [Windows.Media.Ocr.OcrEngine, Windows.Foundation, ContentType = WindowsRuntime]
$null = [Windows.Graphics.Imaging.BitmapDecoder, Windows.Graphics, ContentType = WindowsRuntime]
$null = [Windows.Globalization.Language, Windows.Globalization, ContentType = WindowsRuntime]
$alsTask = ([System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 -and $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation`1' })[0]
function Warte($vorgang, $typ) { $t = $alsTask.MakeGenericMethod($typ).Invoke($null, @($vorgang)); $t.Wait() | Out-Null; $t.Result }
$leser = [Windows.Media.Ocr.OcrEngine]::TryCreateFromLanguage([Windows.Globalization.Language]::new('de-DE'))
if (-not $leser) { $leser = [Windows.Media.Ocr.OcrEngine]::TryCreateFromUserProfileLanguages() }
$texte = foreach ($pfad in $bilder) {
  $datei = Warte ([Windows.Storage.StorageFile]::GetFileFromPathAsync((Resolve-Path $pfad).Path)) ([Windows.Storage.StorageFile])
  $strom = Warte ($datei.OpenAsync([Windows.Storage.FileAccessMode]::Read)) ([Windows.Storage.Streams.IRandomAccessStream])
  $dekoder = Warte ([Windows.Graphics.Imaging.BitmapDecoder]::CreateAsync($strom)) ([Windows.Graphics.Imaging.BitmapDecoder])
  $bild = Warte ($dekoder.GetSoftwareBitmapAsync()) ([Windows.Graphics.Imaging.SoftwareBitmap])
  $ergebnis = Warte ($leser.RecognizeAsync($bild)) ([Windows.Media.Ocr.OcrResult])
  ConvertTo-Json ([string]$ergebnis.Text)
  $strom.Dispose()
}
Write-Output ('[' + (@($texte) -join ',') + ']')
