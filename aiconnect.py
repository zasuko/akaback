# -*- coding: utf-8 -*-
"""AI エージェント（Claude Code・Codex・Antigravity など）との連携。

- 各 AI のスキルのフォルダへ、短い案内（SKILL.md）を置く／外す。
- 案内の中身は「まず guide コマンドで最新の手順を読む」だけ。手順と設定はアプリ側にあるので、
  設定を変えても登録し直さなくてよい。
- 自分で置いた印（MARK）の無いファイルには触らない。
"""
from __future__ import annotations

import os
from pathlib import Path

SKILL_NAME = "redpen-desktop"
MARK = "<!-- redpen-desktop: このファイルはアプリが作りました。アプリの設定から外せます -->"
# 表示名, スキルの置き場（ユーザーのフォルダから）, その AI が入っているかの目印
AGENTS = {
    "claude": ("Claude Code", ".claude/skills", ".claude"),
    "codex": ("Codex", ".agents/skills", ".codex"),
    "antigravity": ("Antigravity", ".gemini/config/skills", ".gemini"),
}


def home() -> Path:
    return Path(os.environ.get("REDPEN_AGENT_HOME") or Path.home())   # 試験では別の場所を使う


def skill_file(key: str) -> Path:
    return home() / AGENTS[key][1] / SKILL_NAME / "SKILL.md"


def is_ours(f: Path) -> bool:
    try:
        return MARK in f.read_text(encoding="utf-8")
    except Exception:
        return False


def status() -> list[dict]:
    return [{"key": k, "name": n, "found": (home() / probe).is_dir(), "connected": is_ours(skill_file(k)), "path": str(skill_file(k))}
            for k, (n, _, probe) in AGENTS.items()]


def ps(cli: str) -> str:
    return f'& "{cli}"'


def skill_text(app: str, cli: str) -> str:
    return f"""---
name: {SKILL_NAME}
description: 画像・動画・資料を「{app}」で人に見せ、赤ペン（色ペン・番号ピン・コメント）で直しの指示をもらうためのスキル。ユーザーが「赤ペン」「赤ペンで見せて」「あかばっく」「赤入れしたい」「赤ペン返したよ」と言ったとき、または作った画像・動画の見た目を確認してほしいときに使う。
---
{MARK}

# {app} で確認してもらう

最初に次のコマンドを実行し、表示された手順に従う。手順にはユーザーの設定とお願いも入っている。

PowerShell:

```powershell
{ps(cli)} guide
```

bash（Git Bash など）:

```bash
"{cli.replace(chr(92), '/')}" guide
```

コマンドが見つからないときは、{app} が外されているか、場所が変わっている。ユーザーに「{app} の設定から、AIとの連携をもう一度登録して」と伝える。
"""


def paste_text(app: str, cli: str) -> str:
    """AI の会話へ貼る文章。これだけで連携が始まる"""
    return f"""このパソコンに入っている赤ペンツール「{app}」と連携してください。
1. 次のコマンドを実行して、使い方を読んでください。
   PowerShell の場合: {ps(cli)} guide
   bash の場合: "{cli.replace(chr(92), '/')}" guide
2. これからは、作った画像・動画・資料を私に確認してほしいとき、その手順で {app} に出してください。私が「赤ペン」と言ったときも同じです。
3. 次からの会話でも使えるように、あなたに合うものを1つ実行してください。どれでもなければ、あなたが毎回読む指示ファイルへ、この1と2を書き足してよいか私に聞いてください。
   Claude Code: {ps(cli)} connect claude
   Codex: {ps(cli)} connect codex
   Antigravity: {ps(cli)} connect antigravity
"""


def guide_text(app: str, cli: str, cfg: dict) -> str:
    wait = int(cfg.get("ai_wait") or 540)
    extra = (cfg.get("ai_extra") or "").strip()
    return f"""# {app} の使い方（AI エージェント向け）

あなたが作った画像・動画・資料を人に見せ、赤ペンの書き込みで返事をもらう道具です。
下の CLI は {cli} のことです。PowerShell では {ps(cli)} 、bash では "{cli.replace(chr(92), '/')}" と書きます。
PowerShell 5 で日本語が文字化けするときは、先に [Console]::OutputEncoding = [Text.Encoding]::UTF8 を実行します。

## 1. 見せる
CLI request "<ファイル>" "<2つ目|短い説明>" --task "<何の確認か>" --agent "<あなたの名前>" --note "<どこを見てほしいか>"

- 窓が自動で開きます。出力の REVIEW_ID を控えます。
- 見せる前に、自分でファイルを開いて中身を確かめます。
- 画像・動画・PDF・Office・HTML・PSD・AI が使えます。フォルダも渡せます（--newer 30 で直近30分の物だけ）。

## 2. 返事を待つ
CLI wait <REVIEW_ID> --timeout {wait}

- 裏で実行できるなら、裏で待ちます。
- STATUS: pending なら、同じコマンドで待ち直します。人を急かしません。
- STATUS: trashed なら、確認が要らなくなったという意味です。待つのをやめます。

## 3. 読んで直す
- STATUS: done と一緒に、判定（OK／直して／作り直し）・全体コメント・ピンのコメントが出ます。
- 「赤ペン入り画像」のファイルを必ず開いて、目で見ます。手描きの線や矢印は文章に出ません。
- 色の目安：赤=直す／青=こうしてほしい／緑=良い・残す／黄=注意。
- 直したら、もう一度 request で見せます。判定が OK になるまで続けます。

## 人の言葉と、やること
- 「赤ペンしたい」「赤ペンで見せて」「あかばっくで見せて」：直前に作ったファイルを request で出す。
- 「赤ペン返したよ」：CLI latest で、いちばん新しい返事を読む。
- ファイルが分からない：CLI next を実行し、窓へ画像を入れてもらう。

## この人からのお願い（アプリの設定に書かれたもの）
{extra or "（なし）"}
"""


def connect(key: str, app: str, cli: str) -> Path:
    f = skill_file(key)
    if f.exists() and not is_ours(f):
        raise ValueError(f"同じ名前の別のファイルがあるので、書きませんでした：{f}")
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(skill_text(app, cli), encoding="utf-8")
    return f


def disconnect(key: str) -> Path:
    f = skill_file(key)
    if f.exists():
        if not is_ours(f):
            raise ValueError(f"このアプリが作ったファイルではないので、消しませんでした：{f}")
        f.unlink()
        if not any(f.parent.iterdir()):
            f.parent.rmdir()
    return f
