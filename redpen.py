# -*- coding: utf-8 -*-
"""赤ペンバック（Akaback）

AI（Claude Code / Codex）が「こんな感じ？」と画像・動画を見せ、
利用者が色ペン・番号ピン・コメント（音声入力可）で添削して AI へ返すための道具。

標準ライブラリだけで動く。使い方は README.md を参照。

  python redpen.py serve                         # 画面だけ起動
  python redpen.py request a.png b.mp4 --task "サムネ案" --agent "Claude Code" --note "こんな感じ？"
  python redpen.py wait <id> --timeout 540       # 添削が返るまで待つ
  python redpen.py result <id>                   # 添削結果を表示
  python redpen.py list                          # 履歴
  python redpen.py config --root D:\\RedPen     # 保存先を変える
  python redpen.py stop                          # サーバーを止める
"""
from __future__ import annotations

import argparse
import base64
import datetime as dt
import io
import json
import mimetypes
import os
import re
import secrets
import shutil
import subprocess
import sys
import threading
import time
import urllib.parse
import urllib.request
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

APP_DIR = Path(__file__).resolve().parent
# 画面のファイルの置き場。exe（PyInstaller）にまとめたときは展開先（_internal）を見る
RES_DIR = Path(getattr(sys, "_MEIPASS", APP_DIR))
WEB_DIR = RES_DIR / "web"
APP_NAME = "赤ペンバック"
FRONT = None   # デスクトップ版の窓を前に出す係（desktop/app_main.py が入れる）
# AI から呼ぶコマンドの場所。exe のときは同じフォルダの redpen-cli.exe、ソースのときは redpen.cmd
CLI_PATH = str(Path(sys.executable).resolve().parent / "redpen-cli.exe") if getattr(sys, "frozen", False) else str(APP_DIR / "redpen.cmd")
CONFIG_PATH = Path(os.environ.get("REDPEN_CONFIG") or (APP_DIR / "config.json"))  # 試験は別の設定ファイル（別ポート・別保存先）で。本番の config.json を書き換えない
DEFAULT_CONFIG = {
    "archive_root": str(APP_DIR / "archive"),
    "port": 8765,
    "open_mode": "app",  # app = Chrome のアプリ窓 / browser = 既定ブラウザ / none
    # 背景の切り抜き（rembg＋BiRefNet）を動かす Python の場所。空なら、画面の側で四隅の色を目印に抜く
    "cutout_python": "",
    "cutout_model": "birefnet-general-lite",
    "edition": "home",
    "copilot_url": "https://m365.cloud.microsoft/chat",
    "author": "",
    "ai_enabled": True,   # AI からの確認依頼を受けるか
    "ai_front": True,     # 依頼が来たら窓を前に出すか（デスクトップ版）
    "ai_wait": 540,       # AI が返事を待つ秒数（1回ぶん）
    "ai_extra": "",       # AI へのお願い（guide コマンドで AI に伝わる）
    "ai_seen": False,     # はじめての案内を見せたか
    "mic": "",         # 音声入力に使うマイク（名前の一部。例 USB Microphone）。空なら Windows の既定のマイク      # 作成者の名前（設定で固定）。新しいレビューの作成者に自動で入る
    "watch_dir": "",   # 見張るフォルダ（受け取り箱）。ここへ置いた物を自動で取り込む。空なら使わない
    "reply_dir": "",   # 返信フォルダ（出す箱）。見張るフォルダから来た物の結果を置く。空なら使わない  # 「Copilot へ渡す」で戻り先が空のとき開く所  # home = AI連携版（AIと連携） / company = デスクトップ版（人が自分で使う。desktop/ のアプリが使う）
}
COLOR_NAME = {"#e5484d": "赤", "#2f6fe4": "青", "#22a05b": "緑", "#f5b700": "黄", "#ffffff": "白", "#111111": "黒"}


def color_name(c: str) -> str:
    """決まった6色は名前、スポイト・色えらびの色は「指定色(#rrggbb)」"""
    return COLOR_NAME.get(c or "", f"指定色({c})" if c else "")
STATUS_LABEL = {"pending": "添削待ち", "done": "返却済み"}
VERDICT_LABEL = {"ok": "OK（このまま進めてよい）", "fix": "直して（指摘箇所を修正）", "redo": "作り直し（方針から見直し）", "": "未選択"}

if hasattr(sys.stdout, "reconfigure"):
    try:
        sys.stdout.reconfigure(encoding="utf-8")
        sys.stderr.reconfigure(encoding="utf-8")
    except Exception:
        pass


# ---------------------------------------------------------------- 設定
def load_config() -> dict:
    cfg = dict(DEFAULT_CONFIG)
    if CONFIG_PATH.exists():
        try:
            cfg.update(json.loads(CONFIG_PATH.read_text(encoding="utf-8")))
        except Exception:
            pass
    return cfg


def save_config(cfg: dict) -> None:
    CONFIG_PATH.write_text(json.dumps(cfg, ensure_ascii=False, indent=2), encoding="utf-8")


def archive_root() -> Path:
    root = Path(load_config()["archive_root"])
    root.mkdir(parents=True, exist_ok=True)
    return root


def base_url() -> str:
    return f"http://127.0.0.1:{load_config()['port']}"


# ---------------------------------------------------------------- 保管庫
SAFE_ID = re.compile(r"^[0-9]{8}-[0-9]{6}_[A-Za-z0-9_\-]+$")


def slugify(text: str) -> str:
    s = re.sub(r"[^A-Za-z0-9]+", "-", text).strip("-").lower()
    return (s[:24] or "review")


def now_iso() -> str:
    return dt.datetime.now().astimezone().isoformat(timespec="seconds")


def review_dir(rid: str) -> Path | None:
    if not SAFE_ID.match(rid or ""):
        return None
    root = archive_root()
    d = root / rid[0:4] / rid[4:6] / rid
    return d if (d / "meta.json").exists() else None


def read_meta(d: Path) -> dict:
    return json.loads((d / "meta.json").read_text(encoding="utf-8"))


def write_json(path: Path, data) -> None:
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
    os.replace(tmp, path)


def media_kind(name: str) -> str:
    ext = Path(name).suffix.lower()
    if ext in {".mp4", ".webm", ".mov", ".m4v", ".mkv", ".ogv"}:
        return "video"
    if ext in {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".avif", ".svg"}:
        return "image"
    return "other"


def create_review(files: list[tuple[str, bytes | Path]], task: str, agent: str, note: str,
                  project: str = "", session: str = "", via: str = "") -> dict:
    stamp = dt.datetime.now().strftime("%Y%m%d-%H%M%S")
    rid = f"{stamp}_{slugify(task)}-{secrets.token_hex(2)}"
    d = archive_root() / rid[0:4] / rid[4:6] / rid
    (d / "source").mkdir(parents=True, exist_ok=True)
    media = []
    used = set()
    for i, item in enumerate(files, 1):
        name, data = item[0], item[1]
        caption = item[2] if len(item) > 2 else ""
        extra = item[3] if len(item) > 3 else {}
        base = Path(name).name
        safe = re.sub(r'[\\/:*?"<>|]', "_", base) or f"file{i}"
        if safe.lower() in used:
            safe = f"{i:02d}_{safe}"
        used.add(safe.lower())
        dest = d / "source" / safe
        if isinstance(data, Path):
            shutil.copy2(data, dest)
            original = str(data)
        else:
            dest.write_bytes(data)
            original = name
        media.append({"file": safe, "kind": media_kind(safe), "original_path": original, "caption": caption, **extra})
    meta = {
        "id": rid,
        "task": task or "(タスク名なし)",
        "agent": agent or load_config().get("author", "") or ("" if load_config().get("edition") == "company" else "不明"),
        "project": project,
        "session": session,
        "via": via,   # "ai" = AI からの依頼（画面の言葉を「AIへ返す」にする）
        "note": note,
        "status": "pending",
        "created_at": now_iso(),
        "returned_at": None,
        "verdict": "",
        "media": media,
        "history": [{"at": now_iso(), "event": "requested", "by": agent or "不明"}],
    }
    write_json(d / "meta.json", meta)
    return meta


MEDIA_EXT = {".png", ".jpg", ".jpeg", ".webp", ".gif", ".bmp", ".avif", ".mp4", ".webm", ".mov", ".m4v", ".mkv"}


def ingest_items(name: str, data: bytes | Path, pages: str = "", caption: str = "", in_folder: bool = False):
    """取り込む1ファイルを、レビューに入れる項目の並びにする。
    文書（PDF・Office）はページ画像に広げる。戻り値は [(名前, 中身, 見出し, 付加情報)]。
    ページが多い文書は docconv.NeedRange（フォルダの中なら先頭だけ取り込む）。"""
    import docconv
    if not docconv.is_doc(name):
        return [(name, data, caption, {})]
    try:
        return docconv.expand_any(name, data, pages)
    except docconv.NeedRange:
        if not in_folder:
            raise
        return docconv.expand_any(name, data, f"1-{docconv.ASK_OVER}")


def save_original(d: Path, name: str, data: bytes | Path) -> None:
    """ページ画像にした元の文書を source/_originals に写して残す（元のファイルは触らない）。"""
    od = d / "source" / "_originals"
    od.mkdir(parents=True, exist_ok=True)
    dest = od / re.sub(r'[\\/:*?"<>|]', "_", Path(name).name)
    if isinstance(data, Path):
        shutil.copy2(data, dest)
    else:
        dest.write_bytes(data)


def add_media(rid: str, items, by: str = "") -> dict:
    """開いているレビューへ項目を足す（同名は上書きせず番号を付ける）。"""
    d = review_dir(rid)
    if not d:
        raise FileNotFoundError(rid)
    meta = read_meta(d)
    for name, data, caption, extra in items:
        safe = re.sub(r'[\\/:*?"<>|]', "_", Path(name).name)
        if (d / "source" / safe).exists():
            stem, ext = Path(safe).stem, Path(safe).suffix
            n = 2
            while (d / "source" / f"{stem}_{n}{ext}").exists():
                n += 1
            safe = f"{stem}_{n}{ext}"
        if isinstance(data, Path):
            shutil.copy2(data, d / "source" / safe)
        else:
            (d / "source" / safe).write_bytes(data)
        item = {"file": safe, "kind": media_kind(safe), "original_path": str(data) if isinstance(data, Path) else name, **extra}
        if caption:
            item["caption"] = caption
        if by:
            item["added_by"] = by; item["added_at"] = now_iso()
            meta["added_at"] = item["added_at"]
        meta["media"].append(item)
    if by and meta.get("status") == "done":   # 返却済みに足したら、もう一度「添削待ち」へ
        meta["status"] = "pending"
        meta.setdefault("history", []).append({"at": now_iso(), "event": "reopened_by_add"})
    write_json(d / "meta.json", meta)
    return meta


def import_one(src, name: str, rid: str, task: str, agent: str, note: str = "", pages: str = "",
               by: str = "", caption: str = "", in_folder: bool = False) -> dict:
    """1つのファイル（中身かパス）を取り込む。rid があれば足し、無ければ新しいレビューを作る。"""
    items = ingest_items(name, src, pages, caption, in_folder)
    if not items:
        raise ValueError("取り込める物がありませんでした")
    if rid:
        meta = add_media(rid, items, by)
    else:
        meta = create_review(items, task, agent, note)
    import docconv
    if docconv.is_doc(name):
        save_original(review_dir(meta["id"]), name, src)
    return meta


def importable(p: Path) -> bool:
    import docconv
    return p.suffix.lower() in MEDIA_EXT or docconv.is_doc(p.name)


def collect_files(args: list[str], newer_min: float = 0, max_n: int = 40) -> list[tuple[str, Path, str]]:
    """ファイル・フォルダ・ワイルドカードをまとめて受け取る。「パス|説明」で画像ごとの説明を付けられる。
    フォルダは中の画像・動画を更新が古い順に並べる（--newer 分 で直近だけに絞れる）。"""
    import glob
    out, seen = [], set()
    cutoff = time.time() - newer_min * 60 if newer_min else 0
    for raw in args:
        path_part, _, caption = raw.partition("|")
        path_part = path_part.strip().strip('"')
        cands = []
        if any(ch in path_part for ch in "*?["):
            cands = [Path(x) for x in glob.glob(path_part)]
        else:
            pth = Path(path_part).expanduser()
            if pth.is_dir():
                cands = [x for x in pth.iterdir() if x.is_file() and x.suffix.lower() in MEDIA_EXT]
            elif pth.is_file():
                cands = [pth]
            else:
                raise SystemExit(f"ファイルが無い: {path_part}")
        many = len(cands) > 1
        if many or pth_is_dir(path_part):
            cands = [c for c in cands if c.suffix.lower() in MEDIA_EXT and c.stat().st_mtime >= cutoff]
        cands.sort(key=lambda c: c.stat().st_mtime)
        for c in cands:
            key = str(c.resolve()).lower()
            if key in seen:
                continue
            seen.add(key)
            out.append((c.name, c.resolve(), caption.strip()))
    if not out:
        raise SystemExit("送れる画像・動画が見つからない（フォルダなら --newer の分数を広げてみて）")
    if len(out) > max_n:
        print(f"注意: {len(out)} 件あったので、新しい {max_n} 件だけ送る（--max で変えられる）")
        out = out[-max_n:]
    return out


def pth_is_dir(p: str) -> bool:
    try:
        return Path(p).expanduser().is_dir()
    except OSError:
        return False


def list_reviews(q: str = "", status: str = "", trashed: bool = False) -> list[dict]:
    root = archive_root()
    items = []
    for mp in root.glob("*/*/*/meta.json"):
        try:
            m = json.loads(mp.read_text(encoding="utf-8"))
        except Exception:
            continue
        if bool(m.get("trashed")) != trashed:   # ゴミ箱の物は通常の一覧に出さない（ゴミ箱タブだけ）
            continue
        if status and m.get("status") != status:
            continue
        if q:
            blob = " ".join(str(m.get(k, "")) for k in ("task", "agent", "project", "note", "id", "summary")).lower()
            if q.lower() not in blob:
                continue
        vis = [x for x in m.get("media", []) if not x.get("removed")]
        thumb = next((x["file"] for x in vis if x["kind"] == "image"), None)
        ann = m.get("annotated", [])
        items.append({
            "id": m["id"], "task": m.get("task"), "agent": m.get("agent"), "project": m.get("project", ""),
            "status": m.get("status"), "created_at": m.get("created_at"), "returned_at": m.get("returned_at"),
            "verdict": m.get("verdict", ""), "count": len(vis),
            "inbox": (m.get("source") or {}).get("type") == "inbox", "reply_error": m.get("reply_error", ""),
            "thumb": (f"/files/{m['id']}/{ann[0]}" if ann else (f"/files/{m['id']}/source/{thumb}" if thumb else None)),
            "summary": m.get("summary", ""), "trashed_at": m.get("trashed_at", ""), "added_at": m.get("added_at", ""),
        })
    items.sort(key=lambda x: x["created_at"] or "", reverse=True)
    return items


def fmt_time(sec) -> str:
    sec = float(sec or 0)
    return f"{int(sec // 60)}:{sec % 60:05.2f}"


def xf_desc(x: dict) -> str:
    """反転・回転・切り抜きを、AIが読める言葉にする"""
    out = []
    if x.get("fx") == -1:
        out.append("左右反転")
    if x.get("fy") == -1:
        out.append("上下反転")
    r = round(float(x.get("rot") or 0) * 180 / 3.141592653589793) % 360
    if r:
        out.append(f"時計回りに{r}°回転" if r <= 180 else f"反時計回りに{360 - r}°回転")
    if x.get("cut"):
        out.append("背景を切り抜き")
    return "（" + "・".join(out) + "）" if out else ""


def build_feedback_md(d: Path, meta: dict, ann: dict) -> str:
    L = []
    co = load_config().get("edition") == "company" and meta.get("via") != "ai"   # デスクトップ版は人が読む前提の言葉にする
    who = "" if co else "利用者が"
    L.append(f"# 赤ペン添削：{meta['task']}")
    L.append("")
    L.append(f"- レビューID: `{meta['id']}`")
    if co:
        if meta.get("agent"):
            L.append(f"- 作成者: {meta['agent']}")
        L.append(f"- 作成: {meta['created_at']} ／ 完了: {meta.get('returned_at')}")
    else:
        L.append(f"- 依頼したAI: {meta['agent']}" + (f"（{meta['project']}）" if meta.get("project") else ""))
        L.append(f"- 依頼: {meta['created_at']} ／ 返却: {meta.get('returned_at')}")
    L.append(f"- 判定: **{VERDICT_LABEL.get(meta.get('verdict', ''), meta.get('verdict'))}**")
    if meta.get("note"):
        L.append(f"- {'メモ' if co else 'AIからの確認文'}: {meta['note']}")
    L.append("")
    overall = (ann.get("overall") or "").strip()
    L.append("## 全体コメント")
    L.append(overall if overall else "（なし）")
    L.append("")
    removed = [m for m in meta.get("media", []) if m.get("removed")]
    if removed:   # 利用者が✖で外したファイル＝確認不要
        L.append(f"## 外したファイル（{who}✖で外した＝確認不要）")
        L += [f"- {m.get('caption') or m['file']}" for m in removed]
        L.append("")
    for mi, m in enumerate([m for m in meta.get("media", []) if not m.get("removed")]):
        f = ann.get("files", {}).get(m["file"], {})
        layers = f.get("layers") or [{"id": 1, "name": "レイヤー1", "visible": True}]
        lay = {l["id"]: l for l in layers}
        is_vis = lambda x: lay.get(x.get("layer"), {"visible": True}).get("visible", True)
        multi = len(layers) > 1
        lname = lambda x: f"〈{lay[x['layer']]['name']}〉" if multi and x.get("layer") in lay else ""
        pins = [x for x in f.get("pins", []) if is_vis(x)]
        allstrokes = [x for x in f.get("strokes", []) if is_vis(x)]
        texts = [x for x in allstrokes if x.get("type") == "text"]
        images = [x for x in allstrokes if x.get("type") == "image"]
        strokes = [x for x in allstrokes if x.get("type") not in ("text", "image")]
        hidden = [l["name"] for l in layers if not l.get("visible", True)]
        fcomment = (f.get("comment") or "").strip()
        cap = f" — {m['caption']}" if m.get("caption") else ""
        L.append(f"## {mi + 1}. {m['file']}（{'動画' if m['kind'] == 'video' else '画像'}）{cap}")
        L.append(f"- 元ファイル: `{(d / 'source' / m['file'])}`")
        if m.get("original_path"):
            L.append(f"- 依頼時のパス: `{m['original_path']}`")
        shots = [a for a in meta.get("annotated", []) if a.startswith(f"annotated/{mi + 1:02d}_")]
        for s in shots:
            L.append(f"- 赤ペン入り画像: `{(d / s)}`")
        if fcomment:
            L.append(f"- このファイルへのコメント: {fcomment}")
        if multi:
            L.append("- レイヤー: " + "、".join(l["name"] + ("" if l.get("visible", True) else "（非表示＝この指示からは除外）") for l in layers))
        if not pins and not allstrokes and not fcomment:
            L.append("- 指摘なし")
        if strokes:
            colors = {}
            for s in strokes:
                cn = color_name(s.get("color", ""))
                colors[cn] = colors.get(cn, 0) + 1
            L.append(f"- 手描きの書き込み: {len(strokes)} 本（" + "、".join(f"{c}×{n}" for c, n in colors.items()) + "）→ 赤ペン入り画像で形を確認すること")
            filled = [s for s in strokes if s.get("fill") in ("solid", "half")]
            if filled:
                L.append(f"  - うち塗りつぶした図形: {len(filled)} 個（塗った所＝隠す・差し替える・目立たせる範囲の可能性）")
            moved = [s for s in strokes if xf_desc(s)]
            for s in moved:
                L.append(f"  - 変形した書き込み{xf_desc(s)}")
        tm = lambda x: f" ／ {fmt_time(x['t'])}" if m["kind"] == "video" and x.get("t") is not None else ""
        for p in pins:
            pos = f"左から{p['x'] * 100:.0f}%・上から{p['y'] * 100:.0f}%"
            cn = color_name(p.get("color", ""))
            L.append(f"  {p['n']}. {lname(p)}[{cn}・{pos}{tm(p)}] {(p.get('text') or '').strip() or '（文なし：位置だけの指摘）'}")
        for x in texts:
            px, py = x["pts"][0]
            cn = color_name(x.get("color", ""))
            L.append(f"- 画像に書いた文字 {lname(x)}[{cn}・左から{px * 100:.0f}%・上から{py * 100:.0f}%{tm(x)}]{xf_desc(x)}: 「{(x.get('text') or '').strip()}」")
        for x in images:
            (x0, y0), (x1, y1) = x["pts"][0], x["pts"][-1]
            to = f"左{x0 * 100:.0f}%・上{y0 * 100:.0f}%・幅{(x1 - x0) * 100:.0f}%・高さ{(y1 - y0) * 100:.0f}%"
            fr = x.get("from")
            if fr:
                src = f"左{fr['x'] * 100:.0f}%・上{fr['y'] * 100:.0f}%・幅{fr['w'] * 100:.0f}%・高さ{fr['h'] * 100:.0f}%"
                same = "この画像の" if fr.get("file") in (None, m["file"]) else f"「{fr.get('file')}」の"
                shape = "投げ縄で" if fr.get("shape") == "lasso" else ""
                L.append(f"- 切り貼り {lname(x)}: {same}範囲（{src}）を{shape}コピーして（{to}）に置いた{xf_desc(x)}{tm(x)} → 「この部分をここへ移す／こう並べる／こう向ける」という指示の可能性が高い")
            else:
                L.append(f"- 外から貼った画像 {lname(x)}: （{to}）に配置{xf_desc(x)}{tm(x)} → 参考画像・差し替え案の可能性。赤ペン入り画像で確認")
        L.append("")
    L.append("---")
    L.append("色の目安: 赤=直す／青=こうしてほしい・参考／緑=ここは良い・残す／黄=注意・確認 （" + who + "色の意味を変えている場合はコメントを優先）")
    return "\n".join(L) + "\n"


def save_submission(rid: str, body: dict, final: bool) -> dict:
    d = review_dir(rid)
    if not d:
        raise FileNotFoundError(rid)
    meta = read_meta(d)
    ann = {"overall": body.get("overall", ""), "files": body.get("files", {}), "saved_at": now_iso()}
    write_json(d / "annotations.json", ann)
    if not final:
        return meta
    out = d / "annotated"
    out.mkdir(exist_ok=True)
    for old in out.glob("*.png"):
        old.unlink()
    names = []
    for snap in body.get("snapshots", []):
        data = snap.get("data", "")
        if "," in data:
            data = data.split(",", 1)[1]
        name = re.sub(r'[\\/:*?"<>|\x00-\x1f]', "_", Path(snap.get("name", "shot.png")).name)
        (out / name).write_bytes(base64.b64decode(data))
        names.append(f"annotated/{name}")
    meta["annotated"] = names
    meta["status"] = "done"
    meta["verdict"] = body.get("verdict", "")
    meta["returned_at"] = now_iso()
    meta["summary"] = (body.get("overall") or "")[:120]
    meta.setdefault("history", []).append({"at": meta["returned_at"], "event": "returned", "verdict": meta["verdict"]})
    write_json(d / "meta.json", meta)
    (d / "feedback.md").write_text(build_feedback_md(d, meta, ann), encoding="utf-8")
    if (meta.get("source") or {}).get("type") == "inbox":   # 見張るフォルダから来た物は、返信フォルダへも置く
        try:
            import inbox
            out = inbox.write_reply(d, meta, ann, body.get("snapshots", []))
            if out:
                meta.setdefault("history", []).append({"at": now_iso(), "event": "reply", "to": str(out)})
                meta.pop("reply_error", None)
        except Exception as e:   # 返信に失敗しても完了は取り消さない。理由を残して画面に出す
            meta["reply_error"] = f"{type(e).__name__}: {e}"
        write_json(d / "meta.json", meta)
    return meta


# ---------------------------------------------------------------- HTTP サーバー
PICK_FOLDER = None  # デスクトップ版の窓が「フォルダを選ぶ画面」を差し込む（start のパス → 選んだパス or None）
UI_STATE = {"beat": 0.0, "focus": []}  # 画面の生存確認と「この依頼を開いて」の順番待ち


class Handler(BaseHTTPRequestHandler):
    server_version = "RedPen/1.0"

    def log_message(self, fmt, *args):  # 静かに
        pass

    # ---- 応答の小道具
    def send_json(self, data, code=200):
        raw = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(raw)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(raw)

    def send_file(self, path: Path):
        if not path.is_file():
            return self.send_json({"error": "not found"}, 404)
        size = path.stat().st_size
        ctype = mimetypes.guess_type(path.name)[0] or "application/octet-stream"
        rng = self.headers.get("Range")
        start, end = 0, size - 1
        code = 200
        if rng:
            m = re.match(r"bytes=(\d*)-(\d*)", rng)
            if m:
                if m.group(1):
                    start = int(m.group(1))
                    if m.group(2):
                        end = min(int(m.group(2)), size - 1)
                elif m.group(2):
                    start = max(0, size - int(m.group(2)))
                code = 206
        if start > end:
            self.send_response(416)
            self.send_header("Content-Range", f"bytes */{size}")
            self.end_headers()
            return
        self.send_response(code)
        self.send_header("Content-Type", ctype)
        self.send_header("Accept-Ranges", "bytes")
        self.send_header("Content-Length", str(end - start + 1))
        self.send_header("Cache-Control", "no-store")
        if code == 206:
            self.send_header("Content-Range", f"bytes {start}-{end}/{size}")
        self.end_headers()
        try:
            with open(path, "rb") as f:
                f.seek(start)
                left = end - start + 1
                while left > 0:
                    chunk = f.read(min(1 << 20, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            pass

    def read_body(self) -> bytes:
        n = int(self.headers.get("Content-Length") or 0)
        return self.rfile.read(n) if n else b""

    def local_only(self) -> bool:
        # ブラウザから別サイト経由で叩かれないよう、Origin があれば自分だけ許可
        origin = self.headers.get("Origin")
        if origin and not re.match(r"^http://(127\.0\.0\.1|localhost):\d+$", origin):
            self.send_json({"error": "forbidden origin"}, 403)
            return False
        return True

    # ---- GET
    def do_GET(self):
        u = urllib.parse.urlparse(self.path)
        p = urllib.parse.unquote(u.path)
        qs = urllib.parse.parse_qs(u.query)
        if p in ("/", "/index.html"):
            return self.send_file(WEB_DIR / "index.html")
        if p.startswith("/static/"):
            target = (WEB_DIR / p[len("/static/"):]).resolve()
            if WEB_DIR.resolve() not in target.parents:
                return self.send_json({"error": "bad path"}, 400)
            return self.send_file(target)
        if p == "/api/ping":
            return self.send_json({"ok": True, "app": "redpen", "pid": os.getpid(),
                                   "ui_alive": time.time() - UI_STATE["beat"] < 5})
        if p == "/api/heartbeat":
            UI_STATE["beat"] = time.time()
            focus = UI_STATE["focus"].pop(0) if UI_STATE["focus"] else None
            return self.send_json({"focus": focus})
        if p == "/api/ai":
            import aiconnect
            c = load_config()
            return self.send_json({**{k: c.get(k) for k in ("ai_enabled", "ai_front", "ai_wait", "ai_extra", "ai_seen")},
                                   "agents": aiconnect.status(), "cli": CLI_PATH, "text": aiconnect.paste_text(APP_NAME, CLI_PATH)})
        if p == "/api/config":
            return self.send_json({**load_config(), "config_path": str(CONFIG_PATH)})
        if p == "/api/reviews":
            return self.send_json(list_reviews(qs.get("q", [""])[0], qs.get("status", [""])[0],
                                               qs.get("trashed", [""])[0] == "1"))
        m = re.match(r"^/api/reviews/([^/]+)$", p)
        if m:
            d = review_dir(m.group(1))
            if not d:
                return self.send_json({"error": "not found"}, 404)
            meta = read_meta(d)
            ann = {}
            if (d / "annotations.json").exists():
                ann = json.loads((d / "annotations.json").read_text(encoding="utf-8"))
            meta["dir"] = str(d)
            return self.send_json({"meta": meta, "annotations": ann})
        m = re.match(r"^/api/fps/([^/]+)/(.+)$", p)   # 動画のフレームレート（1コマ送りの幅に使う）
        if m:
            d = review_dir(m.group(1))
            if not d:
                return self.send_json({"error": "not found"}, 404)
            target = (d / "source" / m.group(2)).resolve()
            if d.resolve() not in target.parents or not target.is_file():
                return self.send_json({"error": "bad path"}, 400)
            import videoinfo
            return self.send_json({"fps": videoinfo.fps(target)})
        m = re.match(r"^/files/([^/]+)/(.+)$", p)
        if m:
            d = review_dir(m.group(1))
            if not d:
                return self.send_json({"error": "not found"}, 404)
            target = (d / m.group(2)).resolve()
            if d.resolve() not in target.parents:
                return self.send_json({"error": "bad path"}, 400)
            return self.send_file(target)
        return self.send_json({"error": "not found"}, 404)

    # ---- POST
    def do_POST(self):
        if not self.local_only():
            return
        u = urllib.parse.urlparse(self.path)
        p = u.path
        qs = urllib.parse.parse_qs(u.query)
        try:
            if p == "/api/shutdown":
                self.send_json({"ok": True})
                threading.Thread(target=self.server.shutdown, daemon=True).start()
                return
            if p == "/api/focus":
                body = json.loads(self.read_body() or b"{}")
                if body.get("id"):
                    UI_STATE["focus"].append(body["id"])
                if body.get("front") and FRONT and load_config().get("ai_front", True):
                    FRONT()
                return self.send_json({"ok": True})
            if p == "/api/ai":
                import aiconnect
                body = json.loads(self.read_body() or b"{}")
                act, key = body.get("action"), body.get("key")
                if act in ("connect", "disconnect"):
                    if key not in aiconnect.AGENTS:
                        return self.send_json({"error": "知らない AI です"}, 400)
                    try:
                        aiconnect.connect(key, APP_NAME, CLI_PATH) if act == "connect" else aiconnect.disconnect(key)
                    except (ValueError, OSError) as e:
                        return self.send_json({"error": str(e)}, 409)
                else:
                    cfg = load_config()
                    for k in ("ai_enabled", "ai_front", "ai_seen"):
                        if k in body:
                            cfg[k] = bool(body[k])
                    if "ai_wait" in body:
                        cfg["ai_wait"] = max(30, min(3600, int(body["ai_wait"] or 540)))
                    if "ai_extra" in body:
                        cfg["ai_extra"] = str(body["ai_extra"] or "").strip()[:4000]
                    save_config(cfg)
                return self.send_json({"ok": True, "agents": aiconnect.status()})
            if p == "/api/config":
                body = json.loads(self.read_body() or b"{}")
                cfg = load_config()
                if body.get("archive_root"):
                    root = Path(body["archive_root"])
                    root.mkdir(parents=True, exist_ok=True)
                    cfg["archive_root"] = str(root)
                if body.get("open_mode") in ("app", "browser", "none"):
                    cfg["open_mode"] = body["open_mode"]
                if "mic" in body:
                    cfg["mic"] = str(body["mic"] or "").strip()[:120]
                if "author" in body:
                    cfg["author"] = str(body["author"] or "").strip()[:60]
                for k in ("watch_dir", "reply_dir"):   # 空にすると使わない
                    if k in body:
                        v = str(body[k] or "").strip().strip('"')
                        if v:
                            Path(v).mkdir(parents=True, exist_ok=True)
                        cfg[k] = v
                save_config(cfg)
                return self.send_json(cfg)
            if p == "/api/cutout":
                # 画像の背景を透明にして返す（本文＝画像のバイト列）
                cfg = load_config()
                py = Path(cfg.get("cutout_python") or "")
                if not py.is_file():
                    return self.send_json({"error": "切り抜き用のPythonが見つからない（config.json の cutout_python）"}, 501)
                flags = 0x08000000 if os.name == "nt" else 0   # 黒い窓を出さない
                try:
                    r = subprocess.run([str(py), str(APP_DIR / "tools" / "cutout.py"), cfg.get("cutout_model") or "birefnet-general-lite"],
                                       input=self.read_body(), capture_output=True, timeout=300, creationflags=flags)
                except subprocess.TimeoutExpired:
                    return self.send_json({"error": "切り抜きが5分で終わらなかった"}, 504)
                if r.returncode != 0 or not r.stdout.startswith(b"\x89PNG"):
                    err = r.stderr.decode("utf-8", "replace").strip().splitlines()[-1:] or ["不明"]
                    return self.send_json({"error": "切り抜きに失敗：" + err[0]}, 500)
                self.send_response(200)
                self.send_header("Content-Type", "image/png")
                self.send_header("Content-Length", str(len(r.stdout)))
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                self.wfile.write(r.stdout)
                return
            if p == "/api/upload":
                # 手動で画像・動画・文書を持ち込む（本文=ファイルの中身）
                import docconv
                name = qs.get("name", ["upload.png"])[0]
                try:
                    meta = import_one(self.read_body(), name, qs.get("id", [""])[0],
                                      qs.get("task", ["手動レビュー"])[0],
                                      qs.get("agent", ["" if load_config().get("edition") == "company" else "手動"])[0],
                                      qs.get("note", [""])[0], qs.get("pages", [""])[0],
                                      qs.get("by", [""])[0], qs.get("caption", [""])[0])
                except docconv.NeedRange as e:
                    return self.send_json({"need_range": e.total, "name": name}, 409)
                except docconv.DocError as e:
                    return self.send_json({"error": str(e)}, 422)
                return self.send_json(meta)
            if p == "/api/import":
                # パスで取り込む（ファイルかフォルダ）。本文 {path, id?, task?, agent?, pages?}
                import docconv
                body = json.loads(self.read_body() or b"{}")
                raw = str(body.get("path", "")).strip().strip('"').strip("'").strip()
                src = Path(os.path.expandvars(raw)) if raw else None
                if not src or not src.exists():
                    return self.send_json({"error": f"見つかりません: {raw}"}, 404)
                rid = body.get("id", "")
                task = body.get("task") or src.stem or src.name
                agent = body.get("agent", "")
                files = sorted([f for f in src.iterdir() if f.is_file() and importable(f)], key=lambda f: f.name.lower()) if src.is_dir() else [src]
                if not files:
                    return self.send_json({"error": f"取り込める画像・動画・文書がありません: {src}"}, 422)
                if src.is_file() and not importable(src):
                    return self.send_json({"error": f"この種類は読み込めません: {src.suffix}"}, 422)
                meta, skipped = None, []
                for f in files:
                    try:
                        meta = import_one(f, f.name, rid, task, agent, pages=body.get("pages", "") if src.is_file() else "",
                                          by=body.get("by", ""), in_folder=src.is_dir())
                        rid = meta["id"]
                    except docconv.NeedRange as e:
                        return self.send_json({"need_range": e.total, "name": f.name}, 409)
                    except docconv.DocError as e:
                        if not src.is_dir():
                            return self.send_json({"error": str(e)}, 422)
                        skipped.append(f"{f.name}: {e}")
                if not meta:
                    return self.send_json({"error": "取り込めませんでした: " + " / ".join(skipped)}, 422)
                return self.send_json({**meta, "skipped": skipped})
            if p == "/api/pick_folder":
                # フォルダを選ぶ画面（デスクトップ版だけ。窓の側が PICK_FOLDER を差し込む）
                if not PICK_FOLDER:
                    return self.send_json({"error": "この画面ではフォルダを選べません"}, 501)
                body = json.loads(self.read_body() or b"{}")
                start = body.get("start") or load_config().get("export_dir") or ""
                path = PICK_FOLDER(start)
                return self.send_json({"path": path or ""})
            if p == "/api/open_url":
                # 戻り先（Copilot の会話など）を既定のブラウザで開く。http(s) だけ
                body = json.loads(self.read_body() or b"{}")
                url = str(body.get("url") or load_config().get("copilot_url") or "").strip()
                if not re.match(r"^https?://", url, re.I):
                    return self.send_json({"error": "開けるのは http:// か https:// のアドレスだけです"}, 400)
                import webbrowser
                webbrowser.open(url)
                return self.send_json({"ok": True, "url": url})
            if p == "/api/clipboard_files":
                # 画像ファイルをクリップボードへ（Copilot などの入力欄に Ctrl+V で貼れる）。保存先の中のファイルだけ
                body = json.loads(self.read_body() or b"{}")
                root = archive_root().resolve()
                paths = [Path(x).resolve() for x in body.get("paths", [])]
                if not paths or any(not x.is_file() or root not in x.parents for x in paths):
                    return self.send_json({"error": "コピーできるのは保存先の中のファイルだけです"}, 400)
                lst = ",".join("'" + str(x).replace("'", "''") + "'" for x in paths)
                r = subprocess.run(["powershell", "-NoProfile", "-NonInteractive", "-Command", f"Set-Clipboard -LiteralPath {lst}"],
                                   capture_output=True, timeout=20, creationflags=0x08000000 if os.name == "nt" else 0)
                if r.returncode != 0:
                    return self.send_json({"error": "クリップボードに入れられませんでした: " + r.stderr.decode("utf-8", "replace")[-200:]}, 500)
                return self.send_json({"ok": True, "count": len(paths)})
            m = re.match(r"^/api/reviews/([^/]+)/handoff$", p)
            if m:
                # Copilot などへ渡す一式（赤ペン入り画像とコメントの文章）を、レビューの handoff\ に作る
                #   本文 {pages?:[{name,data}], verdict?}。pages が無ければ「完了にする」で保存した赤ペン画像を使う
                import exporter
                d = review_dir(m.group(1))
                if not d:
                    return self.send_json({"error": "not found"}, 404)
                body = json.loads(self.read_body() or b"{}")
                meta = read_meta(d)
                ann = json.loads((d / "annotations.json").read_text(encoding="utf-8")) if (d / "annotations.json").exists() else {}
                pages = body.get("pages")
                if pages is None:
                    pages = [{"name": Path(a).name, "data": base64.b64encode((d / a).read_bytes()).decode()}
                             for a in meta.get("annotated", []) if (d / a).exists()]
                hd = d / "handoff"
                hd.mkdir(exist_ok=True)
                out = exporter.export(meta, ann, body.get("verdict", meta.get("verdict", "")), pages, hd, ("png", "txt"))
                pngs = sorted(str(x) for x in (out / "png").glob("*.png")) if (out / "png").exists() else []
                text = (out / "コメント一覧.txt").read_text(encoding="utf-8-sig")
                return self.send_json({"folder": str(out), "images": pngs, "text": text,
                                       "url": meta.get("link") or load_config().get("copilot_url", ""), "link": meta.get("link", "")})
            if p == "/api/reveal":
                # 書き出したフォルダをエクスプローラーで開く（利用者がボタンを押したときだけ）
                body = json.loads(self.read_body() or b"{}")
                target = Path(str(body.get("path", "")))
                if not target.exists():
                    return self.send_json({"error": "見つかりません"}, 404)
                os.startfile(str(target))
                return self.send_json({"ok": True})
            m = re.match(r"^/api/reviews/([^/]+)/export$", p)
            if m:
                # 書き出し：本文 {pages:[{name,data}], verdict, dest?, formats?}
                #   dest あり → そのフォルダへ書き出し、フォルダの場所を返す
                #   dest なし → zip にして返す（ブラウザでダウンロード）
                import exporter
                d = review_dir(m.group(1))
                if not d:
                    return self.send_json({"error": "not found"}, 404)
                body = json.loads(self.read_body() or b"{}")
                meta = read_meta(d)
                ann = json.loads((d / "annotations.json").read_text(encoding="utf-8")) if (d / "annotations.json").exists() else {}
                want = tuple(body.get("formats") or ("pdf", "png", "txt", "csv"))
                verdict = body.get("verdict", meta.get("verdict", ""))
                dest = str(body.get("dest") or "").strip()
                if dest:
                    if not Path(dest).is_dir():
                        return self.send_json({"error": f"フォルダが見つかりません: {dest}"}, 400)
                    out = exporter.export(meta, ann, verdict, body.get("pages", []), Path(dest), want)
                    cfg = load_config(); cfg["export_dir"] = dest; save_config(cfg)   # 次は同じ場所から選ぶ
                    meta.setdefault("history", []).append({"at": now_iso(), "event": "export", "to": str(out)})
                    write_json(d / "meta.json", meta)
                    return self.send_json({"ok": True, "folder": str(out), "files": sorted(str(x.relative_to(out)) for x in out.rglob("*") if x.is_file())})
                import tempfile, zipfile
                with tempfile.TemporaryDirectory(prefix="redpen_exp_", ignore_cleanup_errors=True) as td:
                    out = exporter.export(meta, ann, verdict, body.get("pages", []), Path(td), want)
                    buf = io.BytesIO()
                    with zipfile.ZipFile(buf, "w", zipfile.ZIP_DEFLATED) as z:
                        for x in out.rglob("*"):
                            if x.is_file():
                                z.write(x, f"{out.name}/{x.relative_to(out).as_posix()}")
                    data = buf.getvalue()
                self.send_response(200)
                self.send_header("Content-Type", "application/zip")
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Content-Disposition", "attachment; filename*=UTF-8''" + urllib.parse.quote(out.name + ".zip"))
                self.end_headers()
                self.wfile.write(data)
                return
            m = re.match(r"^/api/reviews/([^/]+)/(draft|submit|reopen|meta|trash|restore|media)$", p)
            if m:
                rid, action = m.groups()
                body = json.loads(self.read_body() or b"{}")
                if action == "reopen":
                    d = review_dir(rid)
                    meta = read_meta(d)
                    meta["status"] = "pending"
                    meta.setdefault("history", []).append({"at": now_iso(), "event": "reopened"})
                    write_json(d / "meta.json", meta)
                    return self.send_json(meta)
                if action == "media":   # タブの✖：ファイルは消さず「外した」印だけ付ける（戻せる）
                    d = review_dir(rid)
                    meta = read_meta(d)
                    hit = [x for x in meta.get("media", []) if x["file"] == body.get("file")]
                    if not hit:
                        return self.send_json({"error": "そのファイルは無い"}, 404)
                    want = bool(body.get("removed"))
                    if want and sum(1 for x in meta["media"] if not x.get("removed")) <= 1:
                        return self.send_json({"error": "最後の1枚は外せない（依頼ごと要らないなら一覧の🗑）"}, 400)
                    if want: hit[0]["removed"] = True
                    else: hit[0].pop("removed", None)
                    meta.setdefault("history", []).append({"at": now_iso(), "event": ("remove" if want else "unremove") + ":" + hit[0]["file"]})
                    write_json(d / "meta.json", meta)
                    return self.send_json(meta)
                if action in ("trash", "restore"):   # ゴミ箱：ファイルは消さず、印を付けて一覧から外すだけ
                    d = review_dir(rid)
                    meta = read_meta(d)
                    if action == "trash":
                        meta["trashed"] = True; meta["trashed_at"] = now_iso()
                    else:
                        meta.pop("trashed", None); meta.pop("trashed_at", None)
                    meta.setdefault("history", []).append({"at": now_iso(), "event": action})
                    write_json(d / "meta.json", meta)
                    return self.send_json(meta)
                if action == "meta":
                    d = review_dir(rid)
                    meta = read_meta(d)
                    for k in ("task", "agent", "project"):
                        if k in body:
                            meta[k] = str(body[k])
                    if "link" in body:   # 戻り先（Copilot の会話などのアドレス）。http(s) だけ
                        link = str(body["link"]).strip()
                        if link and not re.match(r"^https?://", link, re.I):
                            return self.send_json({"error": "戻り先は http:// か https:// で始まるアドレスにしてください"}, 400)
                        meta["link"] = link
                    write_json(d / "meta.json", meta)
                    return self.send_json(meta)
                meta = save_submission(rid, body, final=(action == "submit"))
                return self.send_json(meta)
        except FileNotFoundError:
            return self.send_json({"error": "not found"}, 404)
        except Exception as e:  # 失敗は黙らせない
            return self.send_json({"error": f"{type(e).__name__}: {e}"}, 500)
        return self.send_json({"error": "not found"}, 404)


def serve(port: int | None = None):
    port = port or int(load_config()["port"])
    httpd = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    import inbox
    inbox.start()   # 見張るフォルダ（設定が空なら何もしない）
    print(f"赤ペンバック起動: http://127.0.0.1:{port}  保存先: {archive_root()}")
    httpd.serve_forever()


# ---------------------------------------------------------------- CLI の小道具
def api(path: str, method="GET", data=None, timeout=5):
    req = urllib.request.Request(base_url() + path, method=method,
                                 data=(json.dumps(data).encode() if data is not None else None),
                                 headers={"Content-Type": "application/json"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode("utf-8"))


def server_alive() -> bool:
    try:
        return api("/api/ping", timeout=1).get("app") == "redpen"
    except Exception:
        return False


def ensure_server() -> None:
    if server_alive():
        return
    pyw = Path(sys.executable).with_name("pythonw.exe")
    exe = str(pyw if pyw.exists() else sys.executable)
    flags = 0
    if os.name == "nt":
        flags = 0x00000008 | 0x00000200  # DETACHED_PROCESS | CREATE_NEW_PROCESS_GROUP
    log = open(APP_DIR / "server.log", "a", encoding="utf-8")
    subprocess.Popen([exe, str(APP_DIR / "redpen.py"), "serve"], cwd=str(APP_DIR),
                     stdout=log, stderr=log, stdin=subprocess.DEVNULL, creationflags=flags, close_fds=True)
    for _ in range(50):
        time.sleep(0.2)
        if server_alive():
            return
    raise SystemExit("赤ペンバックのサーバーが起動しない。server.log を確認して。")


def find_chrome() -> str | None:
    for c in [r"C:\Program Files\Google\Chrome\Application\chrome.exe",
              r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
              os.path.expandvars(r"%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe"),
              r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe"]:
        if os.path.exists(c):
            return c
    return None


def find_ui_windows() -> list:
    """Windows 上で開いている「赤ペンバック」の窓を探す（題名で判定）。
    Chrome は裏に回った窓の時計をほぼ止めるので、生存確認の信号だけでは窓の有無を見誤る。"""
    if os.name != "nt":
        return []
    import ctypes
    from ctypes import wintypes
    u32 = ctypes.windll.user32
    found = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def cb(hwnd, _):
        if u32.IsWindowVisible(hwnd) or u32.IsIconic(hwnd):
            n = u32.GetWindowTextLengthW(hwnd)
            if n:
                buf = ctypes.create_unicode_buffer(n + 1)
                u32.GetWindowTextW(hwnd, buf, n + 1)
                if buf.value.startswith((APP_NAME, "赤ペン" + "レビュー")):
                    found.append(hwnd)
        return True
    u32.EnumWindows(cb, 0)
    return found


def activate_window(hwnd) -> None:
    import ctypes
    u32 = ctypes.windll.user32
    if u32.IsIconic(hwnd):
        u32.ShowWindow(hwnd, 9)   # 最小化されていたら元に戻す
    u32.SetForegroundWindow(hwnd)


def open_ui(rid: str = "", mode: str | None = None):
    mode = mode or load_config().get("open_mode", "app")
    url = base_url() + "/" + (f"#/review/{rid}" if rid else "")
    if mode == "none":
        return
    wins = find_ui_windows()
    try:
        alive = bool(wins) or api("/api/ping", timeout=1).get("ui_alive")
    except Exception:
        alive = bool(wins)
    if alive:  # もう窓がある → 新しく開かず、その窓で開いて前に出す
        if rid:
            api("/api/focus", "POST", {"id": rid})
        if wins:
            try:
                activate_window(wins[0]); return
            except Exception:
                pass
        if os.name == "nt":
            subprocess.Popen(["powershell", "-NoProfile", "-Command",
                              "$w=New-Object -ComObject WScript.Shell; Start-Sleep -Milliseconds 1700; [void]$w.AppActivate('赤ペンバック')"],
                             creationflags=0x08000000)
        return
    chrome = find_chrome() if mode == "app" else None
    if chrome:
        subprocess.Popen([chrome, f"--app={url}", "--window-size=1500,950"])
    else:
        import webbrowser
        webbrowser.open(url)


def print_result(rid: str) -> int:
    d = review_dir(rid)
    if not d:
        print(f"レビュー {rid} が見つからない")
        return 2
    meta = read_meta(d)
    if meta.get("status") != "done":
        print(f"STATUS: pending（まだ添削が返っていない） id={rid}")
        return 3
    print("STATUS: done")
    print(f"FEEDBACK_FILE: {d / 'feedback.md'}")
    print()
    print((d / "feedback.md").read_text(encoding="utf-8"))
    return 0


def main(argv=None):
    global CONFIG_PATH
    argv = list(sys.argv[1:] if argv is None else argv)
    for i, x in enumerate(argv):   # --config=<ファイル>：試験用に別の設定（別ポート・別保存先）で動かす
        if x.startswith("--config="):
            CONFIG_PATH = Path(x.split("=", 1)[1]); argv.pop(i); break
    ap = argparse.ArgumentParser(prog="redpen", description="赤ペンバック")
    sub = ap.add_subparsers(dest="cmd")
    s = sub.add_parser("serve"); s.add_argument("--port", type=int)
    o = sub.add_parser("open"); o.add_argument("id", nargs="?", default="")
    r = sub.add_parser("request", help="AIが確認依頼を出す")
    r.add_argument("files", nargs="+")
    r.add_argument("--task", default="")
    r.add_argument("--agent", default=os.environ.get("REDPEN_AGENT", "Claude Code"))
    r.add_argument("--note", default="", help="こんな感じ？などの確認文")
    r.add_argument("--project", default="", help="プロジェクト名やフォルダ")
    r.add_argument("--session", default="", help="会話・スレッドの識別子（任意）")
    r.add_argument("--no-open", action="store_true")
    r.add_argument("--newer", type=float, default=0, help="フォルダ指定のとき、直近この分数に更新された物だけ")
    r.add_argument("--max", type=int, default=40, help="一度に送る最大件数")
    r.add_argument("--wait", action="store_true", help="返却まで待つ")
    wait_sec = float(load_config().get("ai_wait") or 540)
    r.add_argument("--timeout", type=float, default=wait_sec)
    w = sub.add_parser("wait"); w.add_argument("id"); w.add_argument("--timeout", type=float, default=wait_sec)
    nx = sub.add_parser("next", help="窓を開き、利用者が窓へ持ち込んで返した次の添削を待つ（ファイルのパスが無いとき用）")
    nx.add_argument("--since", default="", help="この時刻（ISO）以降に作られたレビューだけ。省略時は今")
    nx.add_argument("--timeout", type=float, default=wait_sec)
    nx.add_argument("--no-open", action="store_true")
    lt = sub.add_parser("latest", help="いちばん新しく返却された添削を読む（「赤ペン返したよ」と言われたとき用）")
    lt.add_argument("-n", type=int, default=1, help="新しい順に何件読むか")
    lt.add_argument("--within", type=float, default=0, help="直近この分数に返却された物だけ（0＝制限なし）")
    rs = sub.add_parser("result"); rs.add_argument("id")
    ls = sub.add_parser("list"); ls.add_argument("--q", default=""); ls.add_argument("--status", default=""); ls.add_argument("-n", type=int, default=20)
    c = sub.add_parser("config"); c.add_argument("--root"); c.add_argument("--open-mode", choices=["app", "browser", "none"]); c.add_argument("--port", type=int)
    sub.add_parser("stop")
    sub.add_parser("guide", help="AI エージェント向けの使い方を表示する（設定のお願いも入る）")
    cn = sub.add_parser("connect", help="AI のスキルとして登録する"); cn.add_argument("agent", choices=["claude", "codex", "antigravity"])
    dc = sub.add_parser("disconnect", help="登録を外す"); dc.add_argument("agent", choices=["claude", "codex", "antigravity"])
    a = ap.parse_args(argv)

    if a.cmd in ("guide", "connect", "disconnect"):
        import aiconnect
        if a.cmd == "guide":
            print(aiconnect.guide_text(APP_NAME, CLI_PATH, load_config()))
            return 0
        try:
            f = aiconnect.connect(a.agent, APP_NAME, CLI_PATH) if a.cmd == "connect" else aiconnect.disconnect(a.agent)
        except (ValueError, OSError) as e:
            print(e)
            return 1
        print(("登録しました（新しい会話から使えます）：" if a.cmd == "connect" else "外しました：") + str(f))
        return 0
    if a.cmd in ("request", "next") and not load_config().get("ai_enabled", True):
        print("STATUS: disabled（ユーザーが設定で AI からの依頼を止めている。ユーザーに伝えて、別の方法で確認する）")
        return 5

    if a.cmd == "serve":
        return serve(a.port)
    if a.cmd == "config":
        cfg = load_config()
        if a.root:
            Path(a.root).mkdir(parents=True, exist_ok=True); cfg["archive_root"] = str(Path(a.root))
        if a.open_mode:
            cfg["open_mode"] = a.open_mode
        if a.port:
            cfg["port"] = a.port
        save_config(cfg)
        print(json.dumps(cfg, ensure_ascii=False, indent=2))
        return 0
    if a.cmd == "stop":
        if server_alive():
            api("/api/shutdown", "POST", {})
            print("止めた")
        else:
            print("動いていない")
        return 0
    if a.cmd == "open":
        ensure_server(); open_ui(a.id); return 0
    if a.cmd == "list":
        for it in list_reviews(a.q, a.status)[: a.n]:
            print(f"{it['id']}  [{STATUS_LABEL.get(it['status'], it['status'])}{('/' + it['verdict']) if it['verdict'] else ''}]  {it['agent']}  {it['task']}")
        return 0
    if a.cmd == "result":
        return print_result(a.id)
    if a.cmd == "latest":
        done = [x for x in list_reviews("", "done") if x.get("returned_at")]
        if a.within:
            cutoff = time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime(time.time() - a.within * 60))
            done = [x for x in done if x["returned_at"][:19] >= cutoff]
        done.sort(key=lambda x: x["returned_at"], reverse=True)
        if not done:
            print("STATUS: none（返却された添削が見つからない）")
            return 3
        print(f"新しく返却された順に {min(a.n, len(done))} 件（全 {len(done)} 件中）")
        for x in done[: a.n]:
            print(f"- {x['returned_at'][:16]}  {x['id']}  {x['task']}  ({x['agent']})")
        print()
        for x in done[: a.n]:
            print_result(x["id"])
            print()
        return 0
    if a.cmd == "next":
        since = a.since or now_iso()
        if not a.no_open:
            ensure_server(); open_ui("")
        print(f"SINCE: {since}")
        print("利用者が窓へ画像・動画を持ち込み（ドラッグ／Ctrl+V）、書き込んで「AIへ返す」を押すのを待っている")
        t0 = time.time()
        while time.time() - t0 < a.timeout:
            done = [x for x in list_reviews("", "done")
                    if ((x["created_at"] or "") >= since or (x.get("added_at") or "") >= since)
                    and (x["returned_at"] or "") >= since]   # 持ち込み／既存タスクへのスクショ追加のどちらも拾う
            if done:
                done.sort(key=lambda x: x["returned_at"] or "")
                return print_result(done[0]["id"])
            time.sleep(1.5)
        print(f"STATUS: pending（まだ返っていない。もう一度 next --since {since} で待てる）")
        return 3
    if a.cmd in ("request", "wait"):
        if a.cmd == "request":
            paths = collect_files(a.files, a.newer, a.max)
            print(f"FILES: {len(paths)} 件")
            ensure_server()
            meta = create_review(paths, a.task, a.agent, a.note, a.project, a.session, via="ai")
            rid = meta["id"]
            print(f"REVIEW_ID: {rid}")
            print(f"URL: {base_url()}/#/review/{rid}")
            if not a.no_open:
                open_ui(rid)
            if not a.wait:
                print(f"添削の返却を待つには: \"{CLI_PATH}\" wait {rid}")
                return 0
        else:
            rid = a.id
        t0 = time.time()
        while time.time() - t0 < a.timeout:
            d = review_dir(rid)
            if d and read_meta(d).get("status") == "done":
                return print_result(rid)
            if d and read_meta(d).get("trashed"):
                print(f"STATUS: trashed（利用者がこの依頼をゴミ箱へ移した＝確認不要になった） id={rid}")
                return 4
            time.sleep(1.5)
        print(f"STATUS: pending（{int(a.timeout)}秒待ったがまだ返っていない。もう一度 wait {rid} で待てる）")
        return 3
    ap.print_help()
    return 0


if __name__ == "__main__":
    sys.exit(main() or 0)
