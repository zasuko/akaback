# AI と連携する

Claude Code・Codex・Antigravity のように、パソコンのコマンドを動かせる AI とつながります。ブラウザだけで動く AI とはつながりません。

## いちばん簡単なつなぎ方

1. アプリ右上の「⚙ 設定」→「AIとの連携」を開きます。
2. 使っている AI の「登録する」を押します。
3. その AI で**新しい会話**を始めて、「赤ペンで見せて」と言います。

## AI に文章を貼ってつなぐ

登録ボタンに無い AI や、うまくいかないときの方法です。次の文章を AI の会話に貼ってください。インストールした場所を変えていなければ、このまま使えます。変えたときは、設定の「ほかの AI とつなぐ」にある文章を使ってください。

```text
このパソコンに入っている赤ペンツール「赤ペンバック」と連携してください。
1. PowerShell で次を実行して、使い方を読んでください。
   & "$env:LOCALAPPDATA\Programs\RedPenReview\redpen-cli.exe" guide
2. これからは、作った画像・動画・資料を私に確認してほしいとき、その手順で出してください。私が「赤ペン」と言ったときも同じです。
3. 次からの会話でも使えるように、guide の代わりに connect claude ／ connect codex ／ connect antigravity のうち、あなたに合うものを1つ実行してください。どれでもなければ、あなたが毎回読む指示ファイルへ、この1と2を書き足してよいか私に聞いてください。
```

## 登録で何が起きるか

AI の「スキル」（作業の手順書）のフォルダに、小さなファイルを1つ置きます。ほかのファイルは変えません。

| AI | 置く場所 |
| --- | --- |
| Claude Code | `%USERPROFILE%\.claude\skills\redpen-desktop\SKILL.md` |
| Codex | `%USERPROFILE%\.agents\skills\redpen-desktop\SKILL.md` |
| Antigravity | `%USERPROFILE%\.gemini\config\skills\redpen-desktop\SKILL.md` |

ファイルには「まず `guide` を実行して手順を読む」とだけ書いてあります。手順と設定はアプリから渡すので、設定を変えても登録し直す必要はありません。設定の「外す」か、アプリのアンインストールで消えます。

## AI が使うコマンド

人が覚える必要はありません。自分で仕組みを作りたい人向けです。

| コマンド | 動き |
| --- | --- |
| `redpen-cli guide` | AI 向けの手順を表示する（設定のお願いも入る） |
| `redpen-cli request "画像.png" --task "名前" --note "見てほしい所"` | 窓に出す |
| `redpen-cli wait <REVIEW_ID>` | 返事を待つ |
| `redpen-cli latest` | いちばん新しい返事を読む |
| `redpen-cli next` | 人が窓へ入れた画像の返事を待つ |
| `redpen-cli list` | 履歴を見る |

ソースから動かすときは、`redpen-cli` の代わりに `redpen.cmd` を使います。Python が見つからないときは、環境変数 `REDPEN_PYTHON` に `python.exe` の場所を入れてください。

## 背景の切り抜きに AI を使う（ソースから動かす人向け・任意）

「切り抜き」は、そのままでは四隅の色を目印に背景を抜きます。[rembg](https://github.com/danielgatis/rembg) を入れた Python があるなら、`config.json` の `cutout_python` にその `python.exe` の場所を書くと、AI で抜けます。
