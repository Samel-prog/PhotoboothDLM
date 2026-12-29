# Imprime une photo sur une page, bord a bord, sans fenetre. Fichier en ASCII volontairement.
param(
  [Parameter(Mandatory=$true)][string]$File,
  [Parameter(Mandatory=$true)][string]$Printer,
  [string]$JobName = 'photobooth',
  [int]$PaperW = 400,
  [int]$PaperH = 600
)
$ErrorActionPreference = 'Stop'
try {
  Add-Type -AssemblyName System.Drawing
  $img = [System.Drawing.Image]::FromFile($File)
  $doc = New-Object System.Drawing.Printing.PrintDocument
  $doc.PrinterSettings.PrinterName = $Printer
  if (-not $doc.PrinterSettings.IsValid) { throw "Imprimante introuvable : $Printer" }
  $doc.DocumentName = $JobName
  # Choisit le papier demande si le pilote n'est pas deja regle dessus (centiemes de pouce).
  $fits = { param($p) ([Math]::Abs([Math]::Min($p.Width, $p.Height) - $PaperW) -le 30) -and ([Math]::Abs([Math]::Max($p.Width, $p.Height) - $PaperH) -le 30) }
  if (-not (& $fits $doc.DefaultPageSettings.PaperSize)) {
    $paper = $doc.PrinterSettings.PaperSizes | Where-Object { (& $fits $_) -and ($_.PaperName -notmatch 'split|cut|2up|x\s*2$|/\s*2') } | Select-Object -First 1
    if ($paper) { $doc.DefaultPageSettings.PaperSize = $paper }
  }
  $doc.PrintController = New-Object System.Drawing.Printing.StandardPrintController
  $doc.add_PrintPage({
    param($s, $e)
    $w = $e.PageBounds.Width; $h = $e.PageBounds.Height
    if (($w -gt $h) -ne ($img.Width -gt $img.Height)) {
      $img.RotateFlip([System.Drawing.RotateFlipType]::Rotate90FlipNone)
    }
    # Remplit la page ; le leger debord est rogne plutot que de laisser un filet blanc.
    $k = [Math]::Max($w / $img.Width, $h / $img.Height)
    $dw = $img.Width * $k; $dh = $img.Height * $k
    $x = ($w - $dw) / 2 - $e.PageSettings.HardMarginX
    $y = ($h - $dh) / 2 - $e.PageSettings.HardMarginY
    $e.Graphics.InterpolationMode = [System.Drawing.Drawing2D.InterpolationMode]::HighQualityBicubic
    $e.Graphics.DrawImage($img, [single]$x, [single]$y, [single]$dw, [single]$dh)
    $e.HasMorePages = $false
  })
  $doc.Print()
  $img.Dispose()

  # Attend que Windows ait fini d'envoyer le tirage. Un blocage de plus de 60 s est une erreur.
  $deadline = (Get-Date).AddSeconds(180); $badSince = $null
  while ($true) {
    Start-Sleep -Milliseconds 1000
    $job = Get-PrintJob -PrinterName $Printer -ErrorAction SilentlyContinue | Where-Object { $_.DocumentName -eq $JobName } | Select-Object -First 1
    if (-not $job) { break }
    $status = [string]$job.JobStatus
    if ($status -match 'Printed|Complete') { break }
    if ($status -match 'Error|PaperOut|Offline|Blocked|UserIntervention') {
      if (-not $badSince) { $badSince = Get-Date }
    } else { $badSince = $null }
    if (((Get-Date) -gt $deadline) -or ($badSince -and ((Get-Date) - $badSince).TotalSeconds -gt 60)) {
      Remove-PrintJob -InputObject $job -ErrorAction SilentlyContinue
      throw "L'imprimante ne repond pas (etat : $status). Verifie papier, ruban et cable."
    }
  }
  exit 0
} catch {
  [Console]::Error.WriteLine($_.Exception.Message)
  exit 1
}
