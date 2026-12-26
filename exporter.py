# -*- coding: utf-8 -*-
"""赤ペン入りの結果を、人に渡せる形で書き出す係（デスクトップ版の「書き出し」ボタン）。

書き出す物（1回の書き出しで1つのフォルダにまとめる）
- <タスク>_赤ペン.pdf     全ページを1冊にした PDF。最後にコメントのページを付ける
- png\\NN_<名前>.png       ページごとの赤ペン入り画像
- コメント一覧.txt          判定・全体コメント・ページごとのコメントとピン
- コメント一覧.csv          同じ内容を表で（Excel で開ける UTF-8 BOM 付き）
"""
from __future__ import annotations

import base64
import csv
import io
import re
import textwrap
from datetime import datetime
from pathlib import Path

VERDICT = {"ok": "OK", "fix": "直して", "redo": "作り直し", "": "（未判定）"}
FONT_CANDIDATES = [r"C:\Windows\Fonts\YuGothM.ttc", r"C:\Windows\Fonts\meiryo.ttc", r"C:\Windows\Fonts\BIZ-UDGothicR.ttc",
                   r"C:\Windows\Fonts\msgothic.ttc"]


def safe(s: str, n: int = 60) -> str:
    s = re.sub(r'[\\/:*?"<>|\x00-\x1f]', "_", (s or "").strip()) or "review"
    return s[:n].rstrip(" .")


def color_name(c: str) -> str:
    from redpen import color_name as cn   # 色の名前は本体と同じ表を使う
    return cn(c)


def visible(x: dict, f: dict) -> bool:
    layers = {l["id"]: l for l in (f.get("layers") or [])}
    return layers.get(x.get("layer"), {"visible": True}).get("visible", True)


def comment_rows(meta: dict, ann: dict) -> list[dict]:
    """ページ（ファイル）ごとのコメント・ピン・文字を、表の行にする。"""
    rows = []
    media = [m for m in meta.get("media", []) if not m.get("removed")]
    for i, m in enumerate(media, 1):
        f = ann.get("files", {}).get(m["file"], {})
        page = m.get("caption") or m["file"]
        tm = lambda x: (f"{int(x['t'] // 60)}:{x['t'] % 60:05.2f}" if m.get("kind") == "video" and x.get("t") is not None else "")
        if (f.get("comment") or "").strip():
            rows.append({"no": i, "page": page, "kind": "ページのコメント", "pin": "", "color": "", "pos": "", "time": "", "text": f["comment"].strip()})
        for p in sorted([p for p in f.get("pins", []) if visible(p, f)], key=lambda p: p.get("n", 0)):
            rows.append({"no": i, "page": page, "kind": "ピン", "pin": p.get("n", ""), "color": color_name(p.get("color")),
                         "pos": f"左{p['x'] * 100:.0f}%・上{p['y'] * 100:.0f}%", "time": tm(p),
                         "text": (p.get("text") or "").strip() or "（位置だけの指摘）"})
        for x in [x for x in f.get("strokes", []) if x.get("type") == "text" and visible(x, f)]:
            px, py = x["pts"][0]
            rows.append({"no": i, "page": page, "kind": "画像に書いた文字", "pin": "", "color": color_name(x.get("color")),
                         "pos": f"左{px * 100:.0f}%・上{py * 100:.0f}%", "time": tm(x), "text": (x.get("text") or "").strip()})
        n_draw = sum(1 for x in f.get("strokes", []) if x.get("type") not in ("text",) and visible(x, f))
        if n_draw:
            rows.append({"no": i, "page": page, "kind": "手描き", "pin": "", "color": "", "pos": "", "time": "",
                         "text": f"{n_draw} 個（形は赤ペン入りの画像で確認）"})
    return rows


def comment_text(meta: dict, ann: dict, verdict: str, rows: list[dict]) -> str:
    L = [f"赤ペン：{meta.get('task', '')}", "=" * 30,
         f"判定：{VERDICT.get(verdict, verdict)}",
         f"書き出し：{datetime.now().strftime('%Y-%m-%d %H:%M')}"]
    if meta.get("agent"):
        L.append(f"作成者：{meta['agent']}")
    if meta.get("note"):
        L.append(f"メモ：{meta['note']}")
    L += ["", "■ 全体コメント", (ann.get("overall") or "").strip() or "（なし）", ""]
    cur = None
    for r in rows:
        if r["no"] != cur:
            cur = r["no"]
            L += ["", f"■ {r['no']}. {r['page']}"]
        head = {"ピン": f"  ({r['pin']}) ", "ページのコメント": "  ・", "画像に書いた文字": "  ・文字「", "手描き": "  ・手描き "}[r["kind"]]
        tail = "」" if r["kind"] == "画像に書いた文字" else ""
        extra = "".join(f"［{v}］" for v in (r["color"], r["pos"], r["time"]) if v)
        L.append(f"{head}{r['text']}{tail} {extra}".rstrip())
    if not rows:
        L.append("（ページごとの指摘なし）")
    L += ["", "色の目安：赤=直す／青=こうしてほしい／緑=良い・残す／黄=注意"]
    return "\n".join(L) + "\n"


def _font(size: int):
    from PIL import ImageFont
    for p in FONT_CANDIDATES:
        try:
            return ImageFont.truetype(p, size)
        except Exception:
            continue
    return ImageFont.load_default()


def text_pages(text: str, W: int = 1240, H: int = 1754) -> list:
    """コメントの文章を A4 縦（150dpi）の画像ページにする。"""
    from PIL import Image, ImageDraw
    f = _font(32)
    margin, lh = 90, 52
    cols = 33   # 全角でおよそ1行に入る字数
    lines = []
    for raw in text.splitlines():
        lines += textwrap.wrap(raw, cols, replace_whitespace=False, drop_whitespace=False) or [""]
    per = (H - margin * 2) // lh
    pages = []
    for k in range(0, max(1, len(lines)), per):
        im = Image.new("RGB", (W, H), "white")
        d = ImageDraw.Draw(im)
        for j, ln in enumerate(lines[k:k + per]):
            d.text((margin, margin + j * lh), ln, fill="#222", font=f)
        pages.append(im)
    return pages


def export(meta: dict, ann: dict, verdict: str, pages: list[dict], dest_root: Path,
           want=("pdf", "png", "txt", "csv")) -> Path:
    """pages: [{name, data(dataURL か base64)}]（表示の順）。書き出したフォルダを返す。"""
    from PIL import Image
    stamp = datetime.now().strftime("%Y%m%d_%H%M")
    task = safe(meta.get("task") or meta.get("id"))
    out = Path(dest_root) / f"{task}_赤ペン_{stamp}"
    n = 2
    while out.exists():
        out = Path(dest_root) / f"{task}_赤ペン_{stamp}_{n}"; n += 1
    out.mkdir(parents=True)
    imgs = []
    for k, p in enumerate(pages, 1):
        data = p.get("data", "")
        if "," in data:
            data = data.split(",", 1)[1]
        raw = base64.b64decode(data)
        if "png" in want:
            (out / "png").mkdir(exist_ok=True)
            stem = safe(Path(p.get("name", "page")).stem)
            fn = f"{stem}.png" if re.match(r"^\d{2}_", stem) else f"{k:02d}_{stem}.png"   # 画面側で番号が付いている
            (out / "png" / fn).write_bytes(raw)
        if "pdf" in want:
            im = Image.open(io.BytesIO(raw))
            if im.mode in ("RGBA", "LA", "P"):
                bg = Image.new("RGB", im.size, "white")
                im = im.convert("RGBA"); bg.paste(im, mask=im.split()[-1]); im = bg
            imgs.append(im.convert("RGB"))
    rows = comment_rows(meta, ann)
    text = comment_text(meta, ann, verdict, rows)
    if "txt" in want:
        (out / "コメント一覧.txt").write_text(text, encoding="utf-8-sig")
    if "csv" in want:
        with open(out / "コメント一覧.csv", "w", encoding="utf-8-sig", newline="") as fp:
            w = csv.writer(fp)
            w.writerow(["番号", "ページ", "種類", "ピン", "色", "位置", "時間", "内容"])
            w.writerow(["", "（全体）", "判定", "", "", "", "", VERDICT.get(verdict, verdict)])
            if (ann.get("overall") or "").strip():
                w.writerow(["", "（全体）", "全体コメント", "", "", "", "", ann["overall"].strip()])
            for r in rows:
                w.writerow([r["no"], r["page"], r["kind"], r["pin"], r["color"], r["pos"], r["time"], r["text"]])
    if "pdf" in want and imgs:
        imgs += text_pages(text)
        imgs[0].save(out / f"{task}_赤ペン.pdf", "PDF", save_all=True, append_images=imgs[1:], resolution=150)
    return out
