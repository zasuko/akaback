# -*- coding: utf-8 -*-
"""赤ペンバック（デスクトップアプリ）の起動口。

- 小さなサーバー（redpen.py）を同じプロセスの中で動かし、pywebview（WebView2）の窓で画面を出す。
- 待ち受けは自分のPCの中（127.0.0.1）だけ。外へは通信しない。
- 設定は %APPDATA%\\RedPenReview\\config.json、保存先の既定は「ドキュメント\\赤ペンバック」。
- 2回目に起動したときは、新しく開かずに、開いている窓を前に出して終わる。

開発中の確認:  desktop\\.venv\\Scripts\\python.exe desktop\\app_main.py
"""
from __future__ import annotations

import ctypes
import json
import os
import sys
import threading
from pathlib import Path

APP_NAME = "赤ペンバック"
DATA_DIR = Path(os.environ.get("APPDATA") or Path.home()) / "RedPenReview"
DATA_DIR.mkdir(parents=True, exist_ok=True)
CONFIG = Path(os.environ.get("REDPEN_CONFIG") or (DATA_DIR / "config.json"))
RUNNING = DATA_DIR / "running.json"
os.environ["REDPEN_CONFIG"] = str(CONFIG)   # redpen.py を読み込む前に決める

if not getattr(sys, "frozen", False):   # 開発中は1つ上のフォルダの redpen.py を使う
    sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
import redpen  # noqa: E402

FIRST_PORT = 8781   # AI連携版（8765）と重ならない番号から探す


def log(msg: str) -> None:
    try:
        with open(DATA_DIR / "app.log", "a", encoding="utf-8") as f:
            f.write(f"{redpen.now_iso()} {msg}\n")
    except Exception:
        pass


def documents_dir() -> Path:
    """「ドキュメント」の本当の場所（OneDrive に移されていてもそこを返す）。"""
    buf = ctypes.create_unicode_buffer(260)
    if ctypes.windll.shell32.SHGetFolderPathW(None, 5, None, 0, buf) == 0 and buf.value:
        return Path(buf.value)
    return Path.home() / "Documents"


def ensure_config() -> None:
    cfg = {}
    if CONFIG.exists():
        try:
            cfg = json.loads(CONFIG.read_text(encoding="utf-8"))
        except Exception:
            cfg = {}
    changed = False
    for k, v in {"archive_root": str(documents_dir() / APP_NAME), "port": FIRST_PORT,
                 "open_mode": "none", "edition": "company", "cutout_python": ""}.items():
        if k not in cfg:
            cfg[k] = v
            changed = True
    if cfg.get("edition") != "company" or cfg.get("cutout_python"):
        cfg["edition"] = "company"   # デスクトップ版は AI の切り抜きを積まない
        cfg["cutout_python"] = ""
        changed = True
    if changed:
        CONFIG.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")


# ---------------------------------------------------------------- 1つだけ起動する
def single_instance() -> bool:
    """ほかに起動していなければ True。起動していればその窓を前に出して False。"""
    k32 = ctypes.windll.kernel32
    k32.CreateMutexW(None, False, "Local\\RedPenReview.Company")
    if k32.GetLastError() != 183:   # ERROR_ALREADY_EXISTS
        return True
    try:
        pid = json.loads(RUNNING.read_text(encoding="utf-8"))["pid"]
        bring_to_front(pid)
    except Exception as e:
        log(f"2回目の起動。前の窓を前に出せなかった: {e}")
    return False


def bring_to_front(pid: int) -> None:
    from ctypes import wintypes
    u32 = ctypes.windll.user32
    hits = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def cb(hwnd, _):
        p = wintypes.DWORD()
        u32.GetWindowThreadProcessId(hwnd, ctypes.byref(p))
        if p.value == pid and u32.GetWindowTextLengthW(hwnd) and (u32.IsWindowVisible(hwnd) or u32.IsIconic(hwnd)):
            hits.append(hwnd)
        return True
    u32.EnumWindows(cb, 0)
    for h in hits:
        if u32.IsIconic(h):
            u32.ShowWindow(h, 9)
        if not u32.SetForegroundWindow(h):   # Windows に止められたら、タスクバーの点滅で知らせる
            u32.FlashWindow(h, True)
        return


# ---------------------------------------------------------------- サーバー
def start_server():
    """空いているポートでサーバーを立てる。使えたポートを設定へ書き戻す。"""
    cfg = redpen.load_config()
    first = int(cfg.get("port") or FIRST_PORT)
    last_err = None
    for port in [first] + [p for p in range(FIRST_PORT, FIRST_PORT + 20) if p != first]:
        try:
            httpd = redpen.ThreadingHTTPServer(("127.0.0.1", port), redpen.Handler)
        except OSError as e:
            last_err = e
            continue
        if port != first:
            cfg["port"] = port
            redpen.save_config({k: v for k, v in cfg.items() if k != "config_path"})
        threading.Thread(target=httpd.serve_forever, daemon=True).start()
        import inbox
        inbox.start()   # 見張るフォルダ（設定が空なら何もしない）
        return httpd, port
    raise RuntimeError(f"使えるポートが見つからない: {last_err}")


def fatal(msg: str) -> None:
    log("起動失敗: " + msg)
    ctypes.windll.user32.MessageBoxW(None, msg + f"\n\n記録: {DATA_DIR / 'app.log'}", APP_NAME, 0x10)
    sys.exit(1)


def main() -> None:
    try:   # 高DPI画面で文字がぼやけないように
        ctypes.windll.shcore.SetProcessDpiAwareness(2)
    except Exception:
        pass
    if not single_instance():
        return
    try:
        ensure_config()
        httpd, port = start_server()
    except Exception as e:
        fatal(f"{APP_NAME}を起動できませんでした。\n{type(e).__name__}: {e}")
        return
    RUNNING.write_text(json.dumps({"pid": os.getpid(), "port": port}), encoding="utf-8")
    log(f"起動 port={port} 保存先={redpen.archive_root()}")

    import webview
    icon = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent.parent)) / "redpen.ico"
    win = webview.create_window(APP_NAME, f"http://127.0.0.1:{port}/", width=1500, height=950,
                          min_size=(900, 600), text_select=True, background_color="#FFFFFF",
                          minimized=os.environ.get("REDPEN_START_MINIMIZED") == "1")   # 試験で窓を前に出さないため

    def pick_folder(start: str = ""):
        """書き出し先を選ぶ Windows の画面。やめたら None。"""
        r = win.create_file_dialog(webview.FileDialog.FOLDER, directory=start if start and Path(start).is_dir() else str(documents_dir()))
        return (r[0] if isinstance(r, (list, tuple)) else r) if r else None
    redpen.PICK_FOLDER = pick_folder
    redpen.FRONT = lambda: threading.Thread(target=bring_to_front, args=(os.getpid(),), daemon=True).start()   # AI から依頼が来たとき

    try:
        webview.start(gui="edgechromium", private_mode=False, storage_path=str(DATA_DIR / "webview"),
                      icon=str(icon) if icon.exists() else None)
    except Exception as e:
        fatal("画面（WebView2）を開けませんでした。Microsoft Edge WebView2 ランタイムが必要です。\n"
              f"{type(e).__name__}: {e}")
    finally:
        httpd.shutdown()
        try:
            RUNNING.unlink()
        except Exception:
            pass
        log("終了")


if __name__ == "__main__":
    main()
