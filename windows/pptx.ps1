# PowerPoint-Folien als Bilder ablegen (ausgeblendete Folien bleiben weg).
param([string]$quelle, [string]$ziel)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
try { $app = New-Object -ComObject PowerPoint.Application }
catch { [Console]::Error.WriteLine('PowerPoint ist nicht installiert. Bitte die Präsentation als PDF speichern und das PDF laden.'); exit 1 }
$vorher = $app.Presentations.Count
$p = $app.Presentations.Open($quelle, -1, 0, 0)
New-Item -ItemType Directory -Force $ziel | Out-Null
$hoch = [int](1920 * $p.PageSetup.SlideHeight / $p.PageSetup.SlideWidth)
$n = 0
foreach ($s in $p.Slides) {
  if ($s.SlideShowTransition.Hidden -ne -1) {
    $n++
    $s.Export((Join-Path $ziel ('folie{0:d4}.jpg' -f $n)), 'JPG', 1920, $hoch)
  }
}
$p.Close()
if ($vorher -eq 0) { $app.Quit() }
