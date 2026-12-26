# -*- mode: python ; coding: utf-8 -*-
# 赤ペンバック デスクトップ版を exe にまとめる設定（PyInstaller）。build.ps1 から使う。
# onedir 形式（フォルダに展開）: 1ファイル形式より起動が速く、ウイルス対策ソフトに誤検知されにくい。
from pathlib import Path

ROOT = Path(SPECPATH).parent

a = Analysis(
    [str(ROOT / "desktop" / "app_main.py")],
    pathex=[str(ROOT)],
    datas=[(str(ROOT / "web"), "web"), (str(ROOT / "redpen.ico"), "."), (str(ROOT / "tools" / "office2pdf.ps1"), "tools")],
    hiddenimports=["redpen", "docconv", "exporter", "htmlconv", "inbox", "videoinfo", "aiconnect", "PIL.PsdImagePlugin", "pypdfium2", "PIL.Image"],
    excludes=["tkinter", "unittest", "pydoc", "test"],
)
# AI エージェントが呼ぶコマンド（黒い画面の版）。部品はアプリ本体と共用する
c = Analysis([str(ROOT / "desktop" / "cli_main.py")], pathex=[str(ROOT)],
             hiddenimports=["redpen", "docconv", "htmlconv", "videoinfo", "aiconnect", "PIL.PsdImagePlugin", "pypdfium2", "PIL.Image"],
             excludes=["tkinter", "unittest", "pydoc", "test", "webview"])
cli = EXE(PYZ(c.pure), c.scripts, [], exclude_binaries=True, name="redpen-cli", console=True,
          icon=str(ROOT / "redpen.ico"), version=str(ROOT / "desktop" / "version_info.txt"))
pyz = PYZ(a.pure)
exe = EXE(
    pyz, a.scripts, [],
    exclude_binaries=True,
    name="RedPenReview",
    console=False,
    icon=str(ROOT / "redpen.ico"),
    version=str(ROOT / "desktop" / "version_info.txt"),
)
coll = COLLECT(exe, cli, a.binaries, a.datas, c.binaries, c.datas, name="RedPenReview")
