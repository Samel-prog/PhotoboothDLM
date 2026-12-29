# Diagnostic d'impression. Ne contient ni le code hote ni les photos. Fichier en ASCII volontairement.
$dir = $PSScriptRoot
$log = Join-Path $dir 'diagnostic.txt'
Set-Content -Path $log -Value "Diagnostic Photobooth $(Get-Date -Format 'yyyy-MM-dd HH:mm')" -Encoding UTF8
function Say($t) { Write-Host $t; Add-Content -Path $log -Value ([string]$t) -Encoding UTF8 }
function Try-Say($label, $block) { try { & $block } catch { Say "$label : ERREUR $($_.Exception.Message)" } }

Say "PowerShell $($PSVersionTable.PSVersion) / mode $($ExecutionContext.SessionState.LanguageMode)"
$state = $null
Try-Say 'Reglages' {
  $script:state = Get-Content (Join-Path $dir 'data/etat.json') -Raw -Encoding UTF8 | ConvertFrom-Json
  $s = $state.settings
  Say ''; Say '--- Reglages de l appli'
  Say "Mode essai : $($s.simulation)"
  Say "Imprimante choisie : [$($s.printer)]"
  Say "Papier : $($s.format) / feuilles restantes : $($s.paper)"
  Say "File en pause : $($state.paused)"
  Say "Derniere erreur : $($state.lastError)"
  Say ''; Say '--- 5 dernieres photos'
  $state.photos | Select-Object -Last 5 | ForEach-Object { Say "$($_.at) $($_.status) essai=$($_.simulated) $($_.error)" }
}
Say ''; Say '--- Imprimantes Windows'
Try-Say 'Liste' { Get-Printer -ErrorAction Stop | ForEach-Object { Say "[$($_.Name)] pilote=$($_.DriverName) port=$($_.PortName) etat=$($_.PrinterStatus)" } }

$printer = if ($state) { $state.settings.printer } else { '' }
if ($printer) {
  Say ''; Say '--- Papiers du pilote (centiemes de pouce)'
  Try-Say 'Papiers' {
    Add-Type -AssemblyName System.Drawing -ErrorAction Stop
    $ps = New-Object System.Drawing.Printing.PrinterSettings
    $ps.PrinterName = $printer
    Say "Imprimante reconnue : $($ps.IsValid)"
    $d = $ps.DefaultPageSettings
    Say "Par defaut : $($d.PaperSize.PaperName) $($d.PaperSize.Width)x$($d.PaperSize.Height) couche=$($d.Landscape)"
    foreach ($p in $ps.PaperSizes) { Say "  $($p.PaperName) $($p.Width)x$($p.Height)" }
  }
  Say ''; Say '--- Travaux en attente'
  Try-Say 'File' { Get-PrintJob -PrinterName $printer -ErrorAction Stop | ForEach-Object { Say "$($_.DocumentName) $($_.JobStatus)" } }
}

$photo = Get-ChildItem (Join-Path $dir 'data/photos') -Filter *.jpg -ErrorAction SilentlyContinue | Sort-Object LastWriteTime | Select-Object -Last 1
if ($printer -and $photo) {
  Write-Host ''
  $answer = Read-Host 'Imprimer la derniere photo pour tester ? Cela utilise 1 feuille (O/N)'
  if ($answer -match '^[oOyY]') {
    $size = @{ '10x15' = @(400, 600); '13x18' = @(500, 700); '15x20' = @(600, 800) }[[string]$state.settings.format]
    if (-not $size) { $size = @(400, 600) }
    Say ''; Say '--- Essai d impression'
    $out = & powershell.exe -NoProfile -ExecutionPolicy Bypass -File (Join-Path $dir 'print.ps1') -File $photo.FullName -Printer $printer -JobName 'photobooth-diagnostic' -PaperW $size[0] -PaperH $size[1] 2>&1
    $code = $LASTEXITCODE
    foreach ($l in $out) { Say $l }
    Say "Code de fin : $code (0 = envoye a l imprimante)"
  }
} elseif (-not $printer) { Say ''; Say 'Aucune imprimante choisie dans les reglages de l appli.' }
Write-Host ''
Write-Host 'Termine. Envoie le fichier diagnostic.txt.'
