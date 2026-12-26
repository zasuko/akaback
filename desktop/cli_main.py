# -*- coding: utf-8 -*-
"""redpen-cli.exe：AI エージェントがデスクトップ版を呼び出すための入口（黒い画面のコマンド）。

設定はデスクトップ版と同じ %APPDATA%\\RedPenReview\\config.json を使う。アプリが動いていなければ起動する。
"""
from __future__ import annotations

import ctypes
import os
import subprocess
import sys
import time
from pathlib import Path

DATA_DIR = Path(os.environ.get("APPDATA") or Path.home()) / "RedPenReview"
DATA_DIR.mkdir(parents=True, exist_ok=True)
os.environ.setdefault("REDPEN_CONFIG", str(DATA_DIR / "config.json"))
FROZEN = getattr(sys, "frozen", False)
HERE = Path(sys.executable if FROZEN else __file__).resolve().parent
if not FROZEN:
    sys.path.insert(0, str(HERE.parent))
import redpen  # noqa: E402


def start_app() -> None:
    if redpen.server_alive():
        return
    cmd = [str(HERE / "RedPenReview.exe")] if FROZEN else [sys.executable, str(HERE / "app_main.py")]
    # AI の作業が終わってもアプリは残るように、切り離して起動する
    subprocess.Popen(cmd, cwd=str(HERE), stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL,
                     creationflags=0x00000008 | 0x00000200, close_fds=True)
    for _ in range(150):
        time.sleep(0.2)
        if redpen.server_alive():   # 番号（ポート）は起動時に決まり、設定へ書かれる
            return
    raise SystemExit(f"{redpen.APP_NAME}が起動しませんでした。記録: {DATA_DIR / 'app.log'}")


def show(rid: str = "", mode=None) -> None:
    redpen.api("/api/focus", "POST", {"id": rid, "front": True})


def main() -> int:
    if sys.stdout is not None and sys.stdout.isatty():
        ctypes.windll.kernel32.SetConsoleOutputCP(65001)
    if len(sys.argv) > 1 and sys.argv[1] in ("serve", "stop", "config"):
        print("このコマンドはデスクトップ版では使いません。設定はアプリの「⚙ 設定」で変えられます。")
        return 2
    redpen.ensure_server = start_app
    redpen.open_ui = show
    return redpen.main() or 0


if __name__ == "__main__":
    sys.exit(main())
