# -*- coding: utf-8 -*-
"""文書（PDF・PowerPoint・Excel・Word）を、赤ペンを入れられるページ画像（PNG）にする係。

- PDF        → pypdfium2 でページごとに PNG（既定 150dpi）
- Office 文書 → このPCの Office で PDF にしてから同上（tools/office2pdf.ps1。Office を裏で動かす）
- 元のファイルは書き換えない。Office には写しを渡す。
- 失敗は黙らせない（DocError で理由を返す。空のページは作らない）。
"""
from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

PDF_EXT = {".pdf"}
OFFICE_EXT = {".pptx", ".ppt", ".pptm", ".docx", ".doc", ".docm", ".rtf", ".xlsx", ".xls", ".xlsm", ".xlsb", ".csv"}
PSD_EXT = {".psd", ".psb"}
AI_EXT = {".ai"}
HTML_EXT = {".html", ".htm", ".mhtml", ".mht"}
DOC_EXT = PDF_EXT | OFFICE_EXT | PSD_EXT | AI_EXT | HTML_EXT
PSD_MAX_SIDE = 8000     # とても大きい PSD は、長い辺をこれ以下に縮めて開く
DPI = 150
MAX_SIDE = 4200          # 縦長の Excel などで画像が巨大にならないよう、長い辺をこれ以下に抑える
ASK_OVER = 30            # これより多いページは、どこを取り込むか聞く
OFFICE_TIMEOUT = 180     # Office が固まったときに打ち切る秒数

_HERE = Path(getattr(sys, "_MEIPASS", Path(__file__).resolve().parent))
PS_SCRIPT = _HERE / "tools" / "office2pdf.ps1"


class DocError(Exception):
    """利用者に見せてよい失敗理由。"""


class NeedRange(Exception):
    """ページが多いので、取り込む範囲を聞く必要がある。"""

    def __init__(self, total: int):
        super().__init__(f"{total} ページあります")
        self.total = total


def is_doc(name: str) -> bool:
    return Path(name).suffix.lower() in DOC_EXT


def parse_range(spec: str, total: int) -> list[int]:
    """'1-5,8,10-' → 0始まりのページ番号の並び。空なら全部。"""
    spec = (spec or "").strip().replace("，", ",").replace("、", ",").replace("～", "-").replace("〜", "-").replace("ー", "-")
    if not spec or spec in ("全部", "all"):
        return list(range(total))
    out: list[int] = []
    for part in spec.split(","):
        part = part.strip()
        if not part:
            continue
        m = re.fullmatch(r"(\d*)\s*-\s*(\d*)", part)
        if m:
            a = int(m.group(1) or 1)
            b = int(m.group(2) or total)
        elif part.isdigit():
            a = b = int(part)
        else:
            raise DocError(f"ページの指定が読めません: {part}（例: 1-10,15）")
        for p in range(max(1, a), min(total, b) + 1):
            if p - 1 not in out:
                out.append(p - 1)
    if not out:
        raise DocError(f"指定したページがありません（全 {total} ページ）")
    return out


def office_to_pdfs(src: Path, workdir: Path) -> list[tuple[str, Path]]:
    """Office 文書を PDF に。戻り値は [(見出し, PDF)]（Excel はシートごと、ほかは1つ）。"""
    copy = workdir / ("src" + src.suffix.lower())
    shutil.copy2(src, copy)
    before = _office_pids()
    try:
        r = subprocess.run(
            ["powershell", "-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass",
             "-File", str(PS_SCRIPT), "-Src", str(copy), "-OutDir", str(workdir)],
            capture_output=True, timeout=OFFICE_TIMEOUT,
            creationflags=0x08000000 if os.name == "nt" else 0)   # 黒い窓を出さない
    except subprocess.TimeoutExpired:
        _kill_new_office(before)   # 固まった Office（今回こちらが起こした物だけ）を止める
        raise DocError(f"Office での変換が {OFFICE_TIMEOUT} 秒で終わりませんでした（Office に確認の画面が出ていないか見てください）")
    out = r.stdout.decode("utf-8", "replace").strip().splitlines()
    try:
        res = json.loads(out[-1]) if out else {}
    except Exception:
        res = {}
    if not res.get("ok"):
        err = res.get("error") or r.stderr.decode("utf-8", "replace").strip()[-300:] or "理由不明"
        raise DocError(f"Office で PDF にできませんでした: {err}")
    parts = res.get("parts") or []
    if isinstance(parts, dict):
        parts = [parts]
    got = [(p.get("label") or "", Path(p["pdf"])) for p in parts if Path(p["pdf"]).exists()]
    if not got:
        raise DocError("Office で PDF にできませんでした（書き出したファイルが見つからない）")
    return got


def _office_pids() -> set[int]:
    if os.name != "nt":
        return set()
    try:
        r = subprocess.run(["tasklist", "/FO", "CSV", "/NH"], capture_output=True, timeout=15, creationflags=0x08000000)
        out = set()
        for line in r.stdout.decode("cp932", "replace").splitlines():
            cols = [c.strip('"') for c in line.split('","')]
            if len(cols) > 1 and cols[0].upper() in ("WINWORD.EXE", "POWERPNT.EXE", "EXCEL.EXE"):
                out.add(int(cols[1]))
        return out
    except Exception:
        return set()


def _kill_new_office(before: set[int]) -> None:
    for pid in _office_pids() - before:
        subprocess.run(["taskkill", "/PID", str(pid), "/F"], capture_output=True, creationflags=0x08000000)


def count_pages(pdfs: list[tuple[str, Path]]) -> int:
    import pypdfium2 as pdfium
    n = 0
    for _, p in pdfs:
        doc = pdfium.PdfDocument(str(p))
        n += len(doc)
        doc.close()
    return n


def render(pdfs: list[tuple[str, Path]], pick: list[int], src_name: str, password: str | None = None):
    """選んだページを PNG にする。戻り値は [(ファイル名, PNGの中身, 見出し, 付加情報)]。"""
    import io
    import pypdfium2 as pdfium
    stem = Path(src_name).stem
    total = count_pages(pdfs)
    want = set(pick)
    out = []
    g = 0   # 文書全体での通し番号（0始まり）
    for label, p in pdfs:
        try:
            doc = pdfium.PdfDocument(str(p), password=password)
        except pdfium.PdfiumError as e:
            raise DocError(f"PDF を開けませんでした（パスワード付き・壊れている可能性）: {e}")
        n = len(doc)
        for i in range(n):
            if g in want:
                page = doc[i]
                w, h = page.get_size()
                scale = DPI / 72
                if max(w, h) * scale > MAX_SIDE:
                    scale = MAX_SIDE / max(w, h)
                img = page.render(scale=scale).to_pil().convert("RGB")
                buf = io.BytesIO()
                img.save(buf, "PNG", optimize=False)
                tag = f"［{label}］" if label else ""
                cap = f"{src_name}{tag} {i + 1}/{n}" if label else f"{src_name} {g + 1}/{total}"
                fname = f"{stem}_p{g + 1:03d}.png"
                out.append((fname, buf.getvalue(), cap,
                            {"doc": src_name, "page": g + 1, "pages": total, **({"sheet": label} if label else {})}))
                page.close()
            g += 1
        doc.close()
    return out


def psd_to_png(name: str, data: bytes | Path):
    """Photoshop の PSD/PSB：ファイルの中の「統合した絵」（全レイヤーを重ねた見た目）を読む。"""
    import io
    from PIL import Image
    Image.MAX_IMAGE_PIXELS = None
    try:
        im = Image.open(data if isinstance(data, Path) else io.BytesIO(data))
        im.load()
    except Exception as e:
        raise DocError(f"Photoshop のファイルを開けませんでした: {e}")
    layers = len(getattr(im, "layers", []) or [])
    rgb = im.convert("RGBA")
    lo, hi = zip(*rgb.convert("RGB").getextrema())
    if layers > 1 and lo == hi:   # 一色だけ＝統合した絵が入っていない（「互換性を優先」がオフ）
        raise DocError("このPSDには、全レイヤーを重ねた絵が入っていません。Photoshop の「環境設定 → ファイル管理 → PSD および PSB ファイルの互換性を優先」を「常に」にして保存し直してください")
    if max(rgb.size) > PSD_MAX_SIDE:
        r = PSD_MAX_SIDE / max(rgb.size)
        rgb = rgb.resize((int(rgb.width * r), int(rgb.height * r)), Image.LANCZOS)
    buf = io.BytesIO()
    rgb.save(buf, "PNG")
    return [(f"{Path(name).stem}.png", buf.getvalue(), f"{Path(name).name}（統合した見た目）",
             {"doc": Path(name).name, "page": 1, "pages": 1})]


def expand_any(name: str, data: bytes | Path, pages: str = ""):
    """取り込み口から呼ぶ入口。種類ごとの係へ振り分ける。"""
    ext = Path(name).suffix.lower()
    if ext in HTML_EXT:
        import htmlconv
        try:
            return htmlconv.expand(name, data, pages)
        except htmlconv.HtmlError as e:
            raise DocError(str(e))
    if ext in PSD_EXT:
        return psd_to_png(name, data)
    return expand(name, data, pages)


def expand(name: str, data: bytes | Path, pages: str = ""):
    """文書をページ画像の並びにする。ページが多く範囲の指定が無いときは NeedRange。"""
    ext = Path(name).suffix.lower()
    with tempfile.TemporaryDirectory(prefix="redpen_doc_", ignore_cleanup_errors=True) as td:
        work = Path(td)
        src = work / ("in" + ext)
        if isinstance(data, Path):
            shutil.copy2(data, src)
        else:
            src.write_bytes(data)
        if ext in PDF_EXT:
            pdfs = [("", src)]
        elif ext in AI_EXT:
            # Illustrator：「PDF 互換ファイルを作成」で保存されていれば、中は PDF（アートボードごとに1ページ）
            if not src.read_bytes()[:1024].lstrip().startswith(b"%PDF"):
                raise DocError("この Illustrator ファイルは PDF 互換で保存されていないので開けません。Illustrator の保存のときに「PDF 互換ファイルを作成」をオンにして保存し直してください")
            pdfs = [("", src)]
        elif ext in OFFICE_EXT:
            if os.name != "nt":
                raise DocError("Office 文書の変換は Windows だけで使えます")
            pdfs = office_to_pdfs(src, work)
        else:
            raise DocError(f"この種類は読み込めません: {ext}")
        try:
            total = count_pages(pdfs)
        except Exception as e:
            raise DocError(f"PDF を開けませんでした（パスワード付き・壊れている可能性）: {e}")
        if total == 0:
            raise DocError("ページがありません")
        if total > ASK_OVER and not pages:
            raise NeedRange(total)
        return render(pdfs, parse_range(pages, total), Path(name).name)
