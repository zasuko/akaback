# -*- coding: utf-8 -*-
"""HTML を赤ペン用の画像にする係。Windows に最初から入っている Edge を、窓を出さずに裏で動かす。

- 縦長1枚：画面どおりの見た目を、上から下まで1枚の PNG に（幅 1280px）
- ページ区切り：Edge の印刷（PDF）と同じ区切りで A4 縦のページに → docconv と同じ方法で PNG に

Edge との会話は DevTools Protocol（ブラウザを外から操作する仕組み）。追加の部品は要らない
（WebSocket のやり取りは、このファイルの中で最小限だけ書いている）。
"""
from __future__ import annotations

import base64
import json
import os
import shutil
import socket
import struct
import subprocess
import tempfile
import time
import urllib.request
from pathlib import Path

HTML_EXT = {".html", ".htm", ".mhtml", ".mht"}
WIDTH = 1280
SLICE = 15000          # 縦長の画像1枚の高さの上限（Edge の画像の上限 16384 より少し小さく）
MAX_HEIGHT = 60000     # これより長いページは、ここで切る（縦長4枚ぶん）
TIMEOUT = 60

EDGE_CANDIDATES = [
    r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
    r"C:\Program Files\Microsoft\Edge\Application\msedge.exe",
    os.path.expandvars(r"%LOCALAPPDATA%\Microsoft\Edge\Application\msedge.exe"),
]


class HtmlError(Exception):
    pass


def find_edge() -> str:
    for p in EDGE_CANDIDATES:
        if Path(p).exists():
            return p
    raise HtmlError("Microsoft Edge が見つからないので、HTML を開けません")


# ---------------------------------------------------------------- 最小の WebSocket（DevTools 用）
class _WS:
    def __init__(self, url: str):
        assert url.startswith("ws://")
        hostport, path = url[5:].split("/", 1)
        host, port = hostport.split(":")
        self.s = socket.create_connection((host, int(port)), timeout=TIMEOUT)
        key = base64.b64encode(os.urandom(16)).decode()
        self.s.sendall((f"GET /{path} HTTP/1.1\r\nHost: {hostport}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                        f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        head = b""
        while b"\r\n\r\n" not in head:
            chunk = self.s.recv(4096)
            if not chunk:
                raise HtmlError("Edge との接続が切れました")
            head += chunk
        if b" 101 " not in head.split(b"\r\n", 1)[0]:
            raise HtmlError("Edge に接続できませんでした")
        self.buf = head.split(b"\r\n\r\n", 1)[1]
        self.n = 0

    def _recv(self, n: int) -> bytes:
        while len(self.buf) < n:
            chunk = self.s.recv(1 << 20)
            if not chunk:
                raise HtmlError("Edge との接続が切れました")
            self.buf += chunk
        out, self.buf = self.buf[:n], self.buf[n:]
        return out

    def send(self, obj: dict) -> None:
        data = json.dumps(obj).encode()
        hdr = bytearray([0x81])
        n = len(data)
        if n < 126:
            hdr.append(0x80 | n)
        elif n < 65536:
            hdr += bytes([0x80 | 126]) + struct.pack(">H", n)
        else:
            hdr += bytes([0x80 | 127]) + struct.pack(">Q", n)
        mask = os.urandom(4)
        self.s.sendall(bytes(hdr) + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(data)))

    def recv(self) -> dict:
        msg = b""
        while True:
            b1, b2 = self._recv(2)
            n = b2 & 0x7F
            if n == 126:
                n = struct.unpack(">H", self._recv(2))[0]
            elif n == 127:
                n = struct.unpack(">Q", self._recv(8))[0]
            payload = self._recv(n)
            op = b1 & 0x0F
            if op == 8:
                raise HtmlError("Edge との接続が切れました")
            if op in (1, 0):
                msg += payload
                if b1 & 0x80:
                    return json.loads(msg)

    def call(self, method: str, **params) -> dict:
        self.n += 1
        my = self.n
        self.send({"id": my, "method": method, "params": params})
        end = time.time() + TIMEOUT
        while time.time() < end:
            m = self.recv()
            if m.get("id") == my:
                if "error" in m:
                    raise HtmlError(f"Edge の操作に失敗しました（{method}）: {m['error'].get('message')}")
                return m.get("result", {})
        raise HtmlError(f"Edge が時間内に答えませんでした（{method}）")

    def wait_event(self, name: str, seconds: float) -> bool:
        end = time.time() + seconds
        self.s.settimeout(1)
        try:
            while time.time() < end:
                try:
                    m = self.recv()
                except socket.timeout:
                    continue
                if m.get("method") == name:
                    return True
            return False
        finally:
            self.s.settimeout(TIMEOUT)

    def close(self):
        try:
            self.s.close()
        except Exception:
            pass


def render_html(src: Path, workdir: Path) -> tuple[list[bytes], Path, bool]:
    """HTML を開いて (縦長の PNG〔長いページは数枚に分ける〕, ページ区切りの PDF, 長すぎて切ったか) を返す。"""
    edge = find_edge()
    prof = workdir / "edge_profile"
    prof.mkdir()
    proc = subprocess.Popen(
        [edge, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--no-first-run", "--no-default-browser-check",
         "--disable-extensions", "--mute-audio", f"--user-data-dir={prof}", "--remote-debugging-port=0",
         f"--window-size={WIDTH},900", "about:blank"],
        stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=0x08000000 if os.name == "nt" else 0)
    ws = None
    try:
        port_file = prof / "DevToolsActivePort"
        end = time.time() + 30
        while time.time() < end and not port_file.exists():
            time.sleep(0.2)
        if not port_file.exists():
            raise HtmlError("Edge を裏で起動できませんでした")
        time.sleep(0.3)
        port = int(port_file.read_text().split()[0])
        pages = json.load(urllib.request.urlopen(f"http://127.0.0.1:{port}/json/list", timeout=10))
        page = next(p for p in pages if p.get("type") == "page")
        ws = _WS(page["webSocketDebuggerUrl"])
        ws.call("Page.enable")
        ws.call("Emulation.setDeviceMetricsOverride", width=WIDTH, height=900, deviceScaleFactor=1, mobile=False)
        ws.call("Page.navigate", url=src.resolve().as_uri())
        if not ws.wait_event("Page.loadEventFired", 40):
            raise HtmlError("ページの読み込みが 40 秒で終わりませんでした")
        # 遅れて出る画像・アニメのために少し待ち、遅延読み込みの画像を起こすため一度下まで流す
        ws.call("Runtime.evaluate", expression="""(async()=>{const h=document.documentElement.scrollHeight;
            for(let y=0;y<h;y+=800){window.scrollTo(0,y);await new Promise(r=>setTimeout(r,60));}
            window.scrollTo(0,0);await new Promise(r=>setTimeout(r,600));
            if(document.fonts&&document.fonts.ready)await document.fonts.ready;})()""", awaitPromise=True)
        m = ws.call("Page.getLayoutMetrics")
        size = m.get("cssContentSize") or m.get("contentSize")
        h = int(min(max(size["height"], 1), MAX_HEIGHT))
        cut = size["height"] > MAX_HEIGHT
        ws.call("Emulation.setDeviceMetricsOverride", width=WIDTH, height=min(h, SLICE), deviceScaleFactor=1, mobile=False)
        time.sleep(0.5)
        shots = []
        for y in range(0, h, SLICE):
            r = ws.call("Page.captureScreenshot", format="png", captureBeyondViewport=True,
                        clip={"x": 0, "y": y, "width": WIDTH, "height": min(SLICE, h - y), "scale": 1})
            shots.append(base64.b64decode(r["data"]))
        ws.call("Emulation.clearDeviceMetricsOverride")
        pdf = ws.call("Page.printToPDF", printBackground=True, preferCSSPageSize=True,
                      paperWidth=8.27, paperHeight=11.69, marginTop=0.4, marginBottom=0.4, marginLeft=0.4, marginRight=0.4)
        pdf_path = workdir / "page.pdf"
        pdf_path.write_bytes(base64.b64decode(pdf["data"]))
        return shots, pdf_path, cut
    finally:
        if ws:
            try:
                ws.call("Browser.close")
            except Exception:
                pass
            ws.close()
        try:
            proc.wait(timeout=10)
        except Exception:
            proc.kill()


def is_html(name: str) -> bool:
    return Path(name).suffix.lower() in HTML_EXT


def expand(name: str, data: bytes | Path, pages: str = ""):
    """HTML → [縦長1枚] ＋ [ページ区切り 1/n …]。戻り値は docconv.render と同じ形。"""
    import docconv
    stem = Path(name).stem
    with tempfile.TemporaryDirectory(prefix="redpen_html_", ignore_cleanup_errors=True) as td:
        work = Path(td)
        if isinstance(data, Path):
            src = data   # パスで開いたときは元の場所で開く（同じフォルダの画像・CSS を読めるように）
        else:
            src = work / ("in" + Path(name).suffix.lower())
            src.write_bytes(data)
        talls, pdf, cut = render_html(src, work)
        total = docconv.count_pages([("", pdf)])
        if total > docconv.ASK_OVER and not pages:
            raise docconv.NeedRange(total)   # 範囲を聞く（縦長の画像はいつも全部入れる）
        out = []
        for k, tall in enumerate(talls, 1):
            part = f" {k}/{len(talls)}" if len(talls) > 1 else ""
            cap = f"{name}（画面どおり・縦長{part}{'・長いので途中まで' if cut and k == len(talls) else ''}）"
            out.append((f"{stem}_full{k if len(talls) > 1 else ''}.png", tall, cap, {"doc": name, "view": "full"}))
        pick = docconv.parse_range(pages, total)
        for fname, png, c, extra in docconv.render([("", pdf)], pick, name):
            out.append((fname, png, c.replace(f"{name} ", f"{name}（ページ）"), {**extra, "view": "page"}))
        return out
