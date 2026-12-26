"""動画のフレームレートを、MP4／MOV の箱（moov の中の mdhd と stts）から読む。

ffmpeg が無い会社のPCでも動くように、Python の標準機能だけで読む。
読めない形式（WebM・断片化MP4など）は None を返し、画面側が再生中の実測か 30 で代用する。
"""
from __future__ import annotations

import struct
from pathlib import Path

CONTAINERS = {b"moov", b"trak", b"mdia", b"minf", b"stbl"}


def _boxes(buf: bytes, start: int = 0, end: int | None = None):
    end = len(buf) if end is None else end
    i = start
    while i + 8 <= end:
        size, typ = struct.unpack(">I4s", buf[i:i + 8])
        hdr = 8
        if size == 1:
            if i + 16 > end:
                return
            size = struct.unpack(">Q", buf[i + 8:i + 16])[0]
            hdr = 16
        elif size == 0:
            size = end - i
        if size < hdr or i + size > end:
            return
        yield typ, i + hdr, i + size
        i += size


def _read_moov(path: Path) -> bytes | None:
    with open(path, "rb") as f:
        f.seek(0, 2)
        total = f.tell()
        pos = 0
        while pos + 8 <= total:
            f.seek(pos)
            h = f.read(16)
            size, typ = struct.unpack(">I4s", h[:8])
            hdr = 8
            if size == 1:
                size = struct.unpack(">Q", h[8:16])[0]
                hdr = 16
            elif size == 0:
                size = total - pos
            if size < hdr:
                return None
            if typ == b"moov":
                if size > 64 * 1024 * 1024:
                    return None
                f.seek(pos)
                return f.read(size)
            pos += size
    return None


def fps(path: str | Path) -> float | None:
    try:
        moov = _read_moov(Path(path))
        if not moov:
            return None
        for typ, a, b in _boxes(moov):
            if typ != b"moov":
                continue
            for t2, ta, tb in _boxes(moov, a, b):
                if t2 != b"trak":
                    continue
                r = _track_fps(moov, ta, tb)
                if r:
                    return r
    except Exception:
        return None
    return None


def _track_fps(buf: bytes, a: int, b: int) -> float | None:
    info = {}

    def walk(s, e):
        for typ, x, y in _boxes(buf, s, e):
            if typ in CONTAINERS:
                walk(x, y)
            elif typ == b"hdlr":
                info["hdlr"] = buf[x + 8:x + 12]
            elif typ == b"mdhd":
                v = buf[x]
                info["ts"] = struct.unpack(">I", buf[x + 20:x + 24] if v == 1 else buf[x + 12:x + 16])[0]
            elif typ == b"stts":
                n = struct.unpack(">I", buf[x + 4:x + 8])[0]
                info["stts"] = [struct.unpack(">II", buf[x + 8 + k * 8:x + 16 + k * 8]) for k in range(min(n, 100000))]

    walk(a, b)
    if info.get("hdlr") != b"vide" or not info.get("ts") or not info.get("stts"):
        return None
    count, delta = max(info["stts"], key=lambda e: e[0])   # いちばん多いコマ間隔
    if not delta:
        return None
    return round(info["ts"] / delta, 3)


if __name__ == "__main__":
    import sys
    for p in sys.argv[1:]:
        print(p, fps(p))
