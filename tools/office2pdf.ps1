# Office の文書（PowerPoint・Excel・Word）を PDF にする。docconv.py から呼ぶ。
#   powershell -NoProfile -ExecutionPolicy Bypass -File office2pdf.ps1 -Src <写しのファイル> -OutDir <出力フォルダ>
# 結果は標準出力に JSON 1行: {"ok":true,"parts":[{"label":"シート名など","pdf":"…"}]} / {"ok":false,"error":"…"}
# - 元のファイルは書き換えない（呼ぶ側が写しを渡す。こちらも読み取り専用で開き、保存しない）
# - 利用者が使っている PowerPoint / Word を閉じないよう、最初から開いていた文書がある時は Quit しない
# - Excel はシートごとに「横1ページに収める」で書き出し、シート名を label にする
param([Parameter(Mandatory)][string]$Src, [Parameter(Mandatory)][string]$OutDir)
$ErrorActionPreference = "Stop"
[Console]::OutputEncoding = [Text.Encoding]::UTF8

function Out-Json($o) { [Console]::Out.WriteLine(($o | ConvertTo-Json -Compress -Depth 4)) }
function Release($o) { if ($o) { try { [void][Runtime.InteropServices.Marshal]::ReleaseComObject($o) } catch {} } }

$ext = [IO.Path]::GetExtension($Src).ToLower()
$stem = [IO.Path]::GetFileNameWithoutExtension($Src)
$parts = @()
$app = $null; $doc = $null; $quit = $true
try {
  switch -regex ($ext) {
    '^\.pptx?$|^\.pptm$' {
      $app = New-Object -ComObject PowerPoint.Application
      $quit = ($app.Presentations.Count -eq 0)
      # Open(FileName, ReadOnly, Untitled, WithWindow)
      $doc = $app.Presentations.Open($Src, -1, 0, 0)
      $pdf = Join-Path $OutDir "$stem.pdf"
      $doc.SaveAs([string]$pdf, 32)   # ppSaveAsPDF
      $parts += @{ label = ""; pdf = $pdf }
      $doc.Close()
    }
    '^\.docx?$|^\.docm$|^\.rtf$' {
      $app = New-Object -ComObject Word.Application
      $quit = ($app.Documents.Count -eq 0)
      $app.DisplayAlerts = 0
      # Open(FileName, ConfirmConversions, ReadOnly, AddToRecentFiles)
      # ※ 省略引数に [Type]::Missing を並べると Word が固まる（2026-12-10 実測）。4つまでで止める
      $doc = $app.Documents.Open($Src, $false, $true, $false)
      $pdf = Join-Path $OutDir "$stem.pdf"
      $doc.ExportAsFixedFormat([string]$pdf, 17)   # wdExportFormatPDF。※ [string] を付けないと Word が固まる（Join-Path の戻りは包まれた文字列。2026-12-10 実測）
      $parts += @{ label = ""; pdf = $pdf }
      $doc.Close(0)
    }
    '^\.xlsx?$|^\.xlsm$|^\.xlsb$|^\.csv$' {
      $app = New-Object -ComObject Excel.Application
      $quit = ($app.Workbooks.Count -eq 0)
      $app.Visible = $false; $app.DisplayAlerts = $false; $app.ScreenUpdating = $false
      # Open(FileName, UpdateLinks, ReadOnly)
      $doc = $app.Workbooks.Open($Src, 0, $true)
      $i = 0
      foreach ($ws in $doc.Worksheets) {
        $i++
        if ($ws.Visible -ne -1) { continue }   # 隠しシートは飛ばす
        if ($app.WorksheetFunction.CountA($ws.UsedRange) -eq 0) { continue }   # からのシートは飛ばす
        try {
          $ws.PageSetup.Zoom = $false
          $ws.PageSetup.FitToPagesWide = 1
          $ws.PageSetup.FitToPagesTall = $false
        } catch {}   # 印刷設定を触れないシート（グラフ等）はそのまま
        $pdf = Join-Path $OutDir ("{0}_{1:D2}.pdf" -f $stem, $i)
        try {
          $ws.ExportAsFixedFormat(0, [string]$pdf)   # xlTypePDF
          $parts += @{ label = [string]$ws.Name; pdf = $pdf }
        } catch {}
      }
      $doc.Close($false)
      if (-not $parts.Count) { throw "書き出せるシートがありませんでした（全部が空か、隠しシートです）" }
    }
    default { throw "Office で開けない種類です: $ext" }
  }
  Out-Json @{ ok = $true; parts = $parts }
} catch {
  Out-Json @{ ok = $false; error = $_.Exception.Message }
} finally {
  Release $doc
  if ($app -and $quit) { try { $app.Quit() } catch {} }
  Release $app
  [GC]::Collect()   # WaitForPendingFinalizers は Word で固まるので呼ばない（2026-12-10 実測）
}
