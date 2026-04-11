# Google Calendar Daily Report

Googleカレンダーから当日のイベント情報を取得し、Obsidianの業務日報ノートを自動生成するObsidianプラグインです。

<img width="800" alt="Flowchart Whiteboard in Bright Green Lime Green Pink Corporate Neon Style" src="https://github.com/user-attachments/assets/33ff5939-bd51-4de1-961e-ed6869585f72" />


## 内容物

| ファイル/ディレクトリ | 説明 |
|---|---|
| `main.ts` | プラグイン本体。GAS連携・Obsidianノート生成を担う |
| `utils.ts` | Markdown構築・カレンダーセクション置換などの純粋関数 |
| `gas/Code.gs` | カレンダー情報を取得するGoogle Apps Scriptのバックエンド |
| `__tests__/` | Jest によるユニットテスト |
| `manifest.json` | Obsidianプラグインのメタ情報（ID・バージョン・対応最小バージョン等） |
| `esbuild.config.mjs` | esbuild によるバンドル設定 |

## 技術

- **TypeScript** — プラグイン全体の実装言語
- **Obsidian Plugin API** — リボンアイコン・設定タブ・Vault操作に使用
- **Google Apps Script** — カレンダー情報をWebhook（POSTエンドポイント）として提供。認証にはスクリプトプロパティで管理するトークンを使用
- **esbuild** — TypeScript → JavaScript へのバンドル
- **Jest / ts-jest** — ユニットテスト

## テンプレートのイメージ

プラグインを実行すると、当日の日付ファイル（例: `研修20260411.md`）に以下の形式でカレンダーセクションが書き込まれます。

```markdown
## 4月11日

### 【講義名：〇〇勉強会】
田中さん
山田さん

### **■学んだこと（内容）**

### **■所感**
```

- 既存ファイルがある場合は `## ◯月◯日` セクションのみ上書き更新されます
- イベントが複数ある場合は各イベントのブロックが連続して生成されます
- 予定がない日は `（今日の予定はありません）` と表示されます

## セットアップ

### 1. Google Apps Script を準備する

1. [Google Apps Script](https://script.google.com/) で新しいプロジェクトを作成
2. `gas/Code.gs` の内容を貼り付ける
3. 「プロジェクトの設定」→「スクリプトプロパティ」に以下を追加

| キー | 値 |
|---|---|
| `MY_API_TOKEN` | 任意のトークン文字列（プラグイン側と合わせる） |
| `CALENDAR_ID` | GoogleカレンダーのカレンダーID |

4. 「デプロイ」→「新しいデプロイ」→ 種類：**ウェブアプリ**
   - 「次のユーザーとして実行」：自分
   - 「アクセスできるユーザー」：**全員**
5. デプロイURLをコピーしておく

### 2. プラグインのインストール

```bash
# Obsidianのプラグインディレクトリにクローン
cd <vault>/.obsidian/plugins/
git clone https://github.com/Ilekaede/google-calendar-daily-report.git

# ビルド
cd google-calendar-daily-report
npm install
npm run build
```

### 3. プラグインの設定

Obsidianの設定画面から「Google Calendar Daily Report」を有効化し、以下を入力してください。

- **GAS API URL** — 手順1でコピーしたデプロイURL
- **APIトークン** — スクリプトプロパティに設定した `MY_API_TOKEN` の値

### 4. 日報を生成する

左のリボンアイコン（カレンダーアイコン）をクリックすると、当日の業務日報ノートが自動生成されます。

## 開発

```bash
npm run dev            # 開発ビルド（ウォッチモード）
npm run build          # 本番ビルド
npm test               # テスト実行
npm run test:coverage  # カバレッジ付きテスト
```
