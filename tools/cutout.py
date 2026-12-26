"""背景の切り抜き（赤ペンバックのサーバーから呼ばれる）

標準入力で画像のバイト列を受け取り、背景を透明にしたPNGを標準出力へ返す。
rembg と BiRefNet を使う。動かす Python は config.json の cutout_python で指定する。
使い方: python cutout.py [モデル名]   例: birefnet-general-lite
"""
import sys

from rembg import new_session, remove


def main() -> None:
    model = sys.argv[1] if len(sys.argv) > 1 else "birefnet-general-lite"
    data = sys.stdin.buffer.read()
    out = remove(data, session=new_session(model))
    sys.stdout.buffer.write(out)
    sys.stdout.flush()


if __name__ == "__main__":
    main()
