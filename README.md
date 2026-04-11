# Google Calendar Daily Report

Googleカレンダーから当日のイベント情報を取得し、Obsidianの業務日報ノートを自動生成するObsidianプラグインです。

<img width="800" alt="Flowchart Whiteboard in Bright Green Lime Green Pink Corporate Neon Style" src="https://github.com/user-attachments/assets/33ff5939-bd51-4de1-961e-ed6869585f72" />


## 内容物

| ファイル/ディレクトリ | 説明 |
|---|---|
| `main.ts` | プラグイン本体。OAuth認証、Google Calendar API連携、Obsidianノート生成を担う |
| `utils.ts` | Markdown構築・カレンダーセクション置換・OAuth URLヘルパーなどのユーティリティ関数 |
| `gas/Code.gs` | Google Apps Script版のカレンダー取得バックエンド（プラグイン版の代替実装） |
| `__tests__/` | Jest によるユニットテスト |
| `manifest.json` | Obsidianプラグインのメタ情報（ID・バージョン・対応最小バージョン等） |
| `esbuild.config.mjs` | esbuild によるバンドル設定 |

## 技術

- **TypeScript** — プラグイン全体の実装言語
- **Obsidian Plugin API** — リボンアイコン・設定タブ・Vault操作に使用
- **Google Calendar API v3** — 当日のイベント一覧を取得
- **OAuth 2.0（Authorization Code Flow）** — ローカルHTTPサーバーでコールバックを受け取り、CSRF対策として `state` パラメータによる検証を実施
- **esbuild** — TypeScript → JavaScript へのバンドル
- **Jest / ts-jest** — ユニットテスト
- **Google Apps Script** — プラグイン版の代替として、GASからカレンダー情報をWebhookで提供する実装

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

### 1. Google Cloud Consoleで OAuth クライアントを作成

1. [Google Cloud Console](https://console.cloud.google.com/) でプロジェクトを作成
2. 「APIとサービス」→「認証情報」→「OAuthクライアントID」を作成
3. アプリケーションの種類：**デスクトップアプリ**
4. リダイレクトURIに `http://localhost` を追加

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

Obsidianの設定画面から「Google Calendar Daily Report」を有効化し、**クライアントID** と **クライアントシークレット** を入力してください。

### 4. 日報を生成する

左のリボンアイコン（カレンダーアイコン）をクリックすると、初回はブラウザでGoogle認証が開きます。認証後、当日の業務日報ノートが自動生成されます。

## 開発

```bash
npm run dev          # 開発ビルド（ウォッチモード）
npm run build        # 本番ビルド
npm test             # テスト実行
npm run test:coverage  # カバレッジ付きテスト
```
