# 赤ペンバック デスクトップ版を作る：exe（PyInstaller）→ インストーラー（Inno Setup）
#   powershell -ExecutionPolicy Bypass -File desktop\build.ps1
# できる物: dist\RedPenReview\RedPenReview.exe（アプリ本体のフォルダ）
#           dist\installer\Akaback_Setup_<版>.exe（配るインストーラー）
param([string]$Version = "0.2.0")
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
$Py = Join-Path $PSScriptRoot ".venv\Scripts\python.exe"
Set-Location $Root

if (-not (Test-Path $Py)) {
  Write-Host "ビルド用の環境を作る（desktop\.venv）"
  python -m venv (Join-Path $PSScriptRoot ".venv")
  & $Py -m pip install --upgrade pip
  & $Py -m pip install -r (Join-Path $PSScriptRoot "requirements.txt")
}

Write-Host "== 1/2 exe を作る（PyInstaller）"
& $Py -m PyInstaller --noconfirm --clean --distpath (Join-Path $Root "dist") --workpath (Join-Path $Root "build") (Join-Path $PSScriptRoot "RedPenReview.spec")
if ($LASTEXITCODE -ne 0) { throw "PyInstaller が失敗した" }

# 利用者向けの説明書を、版を入れてアプリのフォルダへ置く（インストーラーに入る）
$Readme = (Get-Content -Raw -Encoding UTF8 (Join-Path $PSScriptRoot "はじめにお読みください.txt")).Replace("{VERSION}", $Version)
[IO.File]::WriteAllText((Join-Path $Root "dist\RedPenReview\はじめにお読みください.txt"), $Readme, (New-Object Text.UTF8Encoding $true))

# ライセンス文もアプリのフォルダへ入れる
Copy-Item (Join-Path $Root "LICENSE") (Join-Path $Root "dist\RedPenReview\LICENSE.txt")
Copy-Item (Join-Path $Root "THIRD_PARTY_NOTICES.txt") (Join-Path $Root "dist\RedPenReview\THIRD_PARTY_NOTICES.txt")

Write-Host "== 2/2 インストーラーを作る（Inno Setup）"
$Iscc = @("$env:LOCALAPPDATA\Programs\Inno Setup 6\ISCC.exe", "${env:ProgramFiles(x86)}\Inno Setup 6\ISCC.exe", "$env:ProgramFiles\Inno Setup 6\ISCC.exe") | Where-Object { Test-Path $_ } | Select-Object -First 1
if (-not $Iscc) { throw "Inno Setup 6 が見つからない（winget install JRSoftware.InnoSetup）" }
& $Iscc "/DAppVersion=$Version" (Join-Path $PSScriptRoot "installer.iss")
if ($LASTEXITCODE -ne 0) { throw "Inno Setup が失敗した" }

$Out = Join-Path $Root "dist\installer\Akaback_Setup_$Version.exe"
Write-Host "できた: $Out  ($([math]::Round((Get-Item $Out).Length / 1MB, 1)) MB)"
