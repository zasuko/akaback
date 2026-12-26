# -*- coding: utf-8 -*-
"""見張るフォルダ（受け取り箱）と返信フォルダ（出す箱）。

赤ペンは外へ通信しない。Teams などとのやり取りは、Power Automate などの外の仕組みが
この2つのフォルダを通して行う。取り決めの詳しい説明は docs/design/inbox-reply-folders.md。

見張るフォルダ（設定 watch_dir）
  <見張るフォルダ>\\<好きな名前>\\       … 1つのフォルダ＝1件の確認依頼。中のファイルを全部取り込む
                    request.json       … 任意。{"task","from","note","link","pages","reply"} など
  <見張るフォルダ>\\<ファイル>            … ファイル1つだけ置いても1件になる
  取り込んだ物は _取り込み済み\\ へ、失敗した物は _失敗\\（理由は エラー.txt）へ移す。消さない。

返信フォルダ（設定 reply_dir）
  見張るフォルダから来たレビューを「完了にする」と、<返信フォルダ>\\<レビューID>\\ に
  赤ペン入り画像・PDF・コメント一覧.txt を置き、最後に reply.json を置く（reply.json がそろった合図）。
"""
from __future__ import annotations

import json
import os
import shutil
import threading
import time
import traceback
from datetime import datetime
from pathlib import Path

POLL = 3                 # 何秒ごとに見るか
DONE_DIR = "_取り込み済み"
FAIL_DIR = "_失敗"
SKIP_NAMES = {"desktop.ini", "thumbs.db", ".ds_store"}
_started = False
_seen: dict[str, tuple] = {}   # 置かれた物の (大きさ, 更新時刻)。2回続けて同じなら「置き終わった」とみなす


def _is_temp(p: Path) -> bool:
    n = p.name.lower()
    return n.startswith("~$") or n.startswith(".") or n.endswith((".tmp", ".partial", ".crdownload", ".part")) or n in SKIP_NAMES


def _signature(p: Path) -> tuple | None:
    """置き終わっているかの判定に使う印。書きかけの印があれば None。"""
    files = [p] if p.is_file() else [x for x in p.rglob("*") if x.is_file()]
    if any(_is_temp(x) for x in files):
        return None
    try:
        return tuple(sorted((x.name, x.stat().st_size, int(x.stat().st_mtime)) for x in files))
    except OSError:
        return None


def _move(p: Path, to_dir: Path) -> Path:
    to_dir.mkdir(exist_ok=True)
    dest = to_dir / f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{p.name}"
    n = 2
    while dest.exists():
        dest = to_dir / f"{datetime.now().strftime('%Y%m%d_%H%M%S')}_{n}_{p.name}"; n += 1
    shutil.move(str(p), str(dest))
    return dest


def _take(item: Path) -> str:
    """1件を取り込んで、レビューIDを返す。"""
    import redpen
    req = {}
    if item.is_dir():
        rj = item / "request.json"
        if rj.exists():
            try:
                req = json.loads(rj.read_text(encoding="utf-8-sig"))
            except Exception as e:
                raise ValueError(f"request.json が読めません: {e}")
        files = sorted([f for f in item.rglob("*") if f.is_file() and f.name != "request.json"
                        and not _is_temp(f) and redpen.importable(f)], key=lambda f: str(f).lower())
        want = req.get("files")
        if want:   # request.json で順番・対象を決めているとき
            files = [item / w for w in want]
            missing = [str(f.name) for f in files if not f.exists()]
            if missing:
                raise ValueError("request.json にあるファイルが見つかりません: " + ", ".join(missing))
    else:
        if not redpen.importable(item):
            raise ValueError(f"この種類は読み込めません: {item.suffix}")
        files = [item]
    if not files:
        raise ValueError("取り込める画像・動画・文書がありません")
    task = str(req.get("task") or (item.name if item.is_dir() else item.stem))
    agent = str(req.get("from") or "受け取りフォルダ")
    rid = ""
    for f in files:
        meta = redpen.import_one(f, f.name, rid, task, agent, str(req.get("note") or ""),
                                 pages=str(req.get("pages") or ""), in_folder=len(files) > 1)
        rid = meta["id"]
    d = redpen.review_dir(rid)
    meta = redpen.read_meta(d)
    meta["source"] = {"type": "inbox", "name": item.name, "received_at": redpen.now_iso(), "request": req}
    link = str(req.get("link") or "")
    if link.lower().startswith(("http://", "https://")):
        meta["link"] = link
    redpen.write_json(d / "meta.json", meta)
    return rid


def scan_once() -> list[str]:
    """見張るフォルダを1回見て、置き終わった物を取り込む。取り込んだレビューIDを返す。"""
    import redpen
    root = str(redpen.load_config().get("watch_dir") or "").strip()
    if not root:
        return []
    w = Path(root)
    if not w.is_dir():
        return []
    got = []
    for item in sorted(w.iterdir(), key=lambda p: p.name):
        if item.name in (DONE_DIR, FAIL_DIR) or _is_temp(item):
            continue
        sig = _signature(item)
        key = str(item)
        if sig is None or _seen.get(key) != sig:
            _seen[key] = sig
            continue
        _seen.pop(key, None)
        try:
            rid = _take(item)
            _move(item, w / DONE_DIR)
            redpen.UI_STATE["focus"].append(rid)   # 画面へ「新しい依頼」として知らせる（書き込み中なら待たせる）
            got.append(rid)
        except Exception as e:
            try:
                dest = _move(item, w / FAIL_DIR)
                (dest.parent / f"{dest.name}_エラー.txt").write_text(f"{type(e).__name__}: {e}\n", encoding="utf-8-sig")
            except Exception:
                traceback.print_exc()
    return got


def start() -> None:
    """見張りを裏で始める（何度呼んでも1つだけ）。設定は毎回読み直すので、変えるとすぐ効く。"""
    global _started
    if _started:
        return
    _started = True

    def loop():
        while True:
            try:
                scan_once()
            except Exception:
                traceback.print_exc()
            time.sleep(POLL)
    threading.Thread(target=loop, daemon=True, name="redpen-inbox").start()


def write_reply(d: Path, meta: dict, ann: dict, snapshots: list[dict]) -> Path | None:
    """見張るフォルダから来たレビューの結果を、返信フォルダへ置く。来ていない・設定が無ければ何もしない。"""
    import redpen
    import exporter
    src = meta.get("source") or {}
    root = str(redpen.load_config().get("reply_dir") or "").strip()
    if src.get("type") != "inbox" or not root:
        return None
    base = Path(root)
    base.mkdir(parents=True, exist_ok=True)
    out = base / meta["id"]
    n = 2
    while out.exists():   # 完了し直したときは別のフォルダ（前の返信は残す）
        out = base / f"{meta['id']}_{n}"; n += 1
    tmp = base / f".{out.name}.writing"
    if tmp.exists():
        shutil.rmtree(tmp)
    built = exporter.export(meta, ann, meta.get("verdict", ""), snapshots, tmp, ("pdf", "png", "txt"))
    files = sorted(x.relative_to(built).as_posix() for x in built.rglob("*") if x.is_file())
    reply = {
        "version": 1,
        "review_id": meta["id"],
        "task": meta.get("task", ""),
        "verdict": meta.get("verdict", ""),
        "verdict_label": exporter.VERDICT.get(meta.get("verdict", ""), ""),
        "overall": (ann.get("overall") or "").strip(),
        "comment_text": (built / "コメント一覧.txt").read_text(encoding="utf-8-sig"),
        "images": [f for f in files if f.startswith("png/")],
        "pdf": next((f for f in files if f.endswith(".pdf")), ""),
        "completed_at": meta.get("returned_at"),
        "request": src.get("request", {}),
    }
    # 中身を先にそろえてから、フォルダの名前を付け替え、最後に reply.json（＝そろった合図）を置く
    os.replace(built, out)
    try:
        tmp.rmdir()
    except OSError:
        pass
    (out / "reply.json.tmp").write_text(json.dumps(reply, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(out / "reply.json.tmp", out / "reply.json")
    return out
