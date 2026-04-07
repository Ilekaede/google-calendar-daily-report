import {
  App,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  requestUrl,
} from "obsidian";
import * as http from "http";
import * as url from "url";
import * as net from "net";

// ===== 型定義 =====

interface PluginSettings {
  clientId: string;
  clientSecret: string;
  accessToken: string;
  refreshToken: string;
  tokenExpiry: number; // Unix timestamp (ms)
}

interface CalendarEvent {
  summary: string;
  attendees: { displayName?: string; email: string; self?: boolean }[];
}

// ===== デフォルト設定 =====

const DEFAULT_SETTINGS: PluginSettings = {
  clientId: "",
  clientSecret: "",
  accessToken: "",
  refreshToken: "",
  tokenExpiry: 0,
};

// ===== メインプラグイン =====

export default class GoogleCalendarDailyReportPlugin extends Plugin {
  settings: PluginSettings;

  async onload() {
    await this.loadSettings();

    this.addRibbonIcon("calendar", "業務日報を生成", async () => {
      await this.generateDailyReport();
    });

    this.addSettingTab(new GoogleCalendarSettingTab(this.app, this));
  }

  async loadSettings() {
    this.settings = Object.assign({}, DEFAULT_SETTINGS, await this.loadData());
  }

  async saveSettings() {
    await this.saveData(this.settings);
  }

  // ===== 日報生成メイン処理 =====

  async generateDailyReport() {
    if (!this.settings.clientId || !this.settings.clientSecret) {
      new Notice(
        "Google APIのクライアントIDとクライアントシークレットを設定してください"
      );
      return;
    }

    try {
      new Notice("カレンダー情報を取得中...");
      console.log("[GoogleCalendar] 日報生成 開始");

      const token = await this.ensureValidToken();
      console.log("[GoogleCalendar] トークン取得成功");

      const events = await this.fetchTodayEvents(token);
      console.log("[GoogleCalendar] 取得イベント数:", events.length);

      await this.writeOrUpdateDailyNote(events);
      new Notice("業務日報を生成しました");
    } catch (e) {
      console.error("[GoogleCalendar] エラー:", e);
      new Notice(`エラーが発生しました: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // ===== トークン管理 =====

  private async ensureValidToken(): Promise<string> {
    const now = Date.now();

    // アクセストークンが有効な場合はそのまま返す（5分の余裕を持たせる）
    if (this.settings.accessToken && this.settings.tokenExpiry > now + 5 * 60 * 1000) {
      return this.settings.accessToken;
    }

    // リフレッシュトークンがある場合はサイレント更新
    if (this.settings.refreshToken) {
      return await this.refreshAccessToken();
    }

    // 初回認証
    return await this.startOAuthFlow();
  }

  private async refreshAccessToken(): Promise<string> {
    const response = await requestUrl({
      url: "https://oauth2.googleapis.com/token",
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: this.settings.clientId,
        client_secret: this.settings.clientSecret,
        refresh_token: this.settings.refreshToken,
        grant_type: "refresh_token",
      }).toString(),
    });

    if (response.status !== 200) {
      // リフレッシュトークンが無効な場合は再認証
      this.settings.refreshToken = "";
      await this.saveSettings();
      return await this.startOAuthFlow();
    }

    const data = response.json;
    this.settings.accessToken = data.access_token;
    this.settings.tokenExpiry = Date.now() + data.expires_in * 1000;
    await this.saveSettings();

    return this.settings.accessToken;
  }

  private startOAuthFlow(): Promise<string> {
    return new Promise((resolve, reject) => {
      getFreePort().then((port) => {
        const redirectUri = `http://localhost:${port}/callback`;
        const authUrl = buildAuthUrl(
          this.settings.clientId,
          redirectUri
        );

        // ローカルサーバーを起動してコールバックを待つ
        const server = http.createServer(async (req, res) => {
          if (!req.url?.startsWith("/callback")) return;

          const params = new url.URL(req.url, `http://localhost:${port}`).searchParams;
          const code = params.get("code");
          const error = params.get("error");

          res.writeHead(200, { "Content-Type": "text/html; charset=utf-8" });
          if (error || !code) {
            res.end("<h1>認証に失敗しました。Obsidianに戻ってください。</h1>");
            server.close();
            reject(new Error(`OAuth認証エラー: ${error}`));
            return;
          }

          res.end("<h1>認証が完了しました。Obsidianに戻ってください。</h1>");
          server.close();

          try {
            const token = await this.exchangeCodeForToken(code, redirectUri);
            resolve(token);
          } catch (e) {
            reject(e);
          }
        });

        server.listen(port, "localhost", () => {
          // システムブラウザでGoogle認証ページを開く
          // Electronの shell.openExternal を利用
          // eslint-disable-next-line @typescript-eslint/no-var-requires
          const { shell } = require("electron");
          shell.openExternal(authUrl);
          new Notice("ブラウザでGoogleアカウントの認証を行ってください");
        });

        server.on("error", (e) => {
          reject(new Error(`ローカルサーバーの起動に失敗しました: ${e.message}`));
        });

        // 5分でタイムアウト
        setTimeout(() => {
          server.close();
          reject(new Error("認証がタイムアウトしました（5分）"));
        }, 5 * 60 * 1000);
      });
    });
  }

  private async exchangeCodeForToken(
    code: string,
    redirectUri: string
  ): Promise<string> {
    const response = await requestUrl({
      url: "https://oauth2.googleapis.com/token",
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: this.settings.clientId,
        client_secret: this.settings.clientSecret,
        redirect_uri: redirectUri,
        grant_type: "authorization_code",
      }).toString(),
    });

    if (response.status !== 200) {
      throw new Error(`トークン取得失敗: ${JSON.stringify(response.json)}`);
    }

    const data = response.json;
    this.settings.accessToken = data.access_token;
    this.settings.refreshToken = data.refresh_token;
    this.settings.tokenExpiry = Date.now() + data.expires_in * 1000;
    await this.saveSettings();

    return this.settings.accessToken;
  }

  // ===== Google Calendar API =====

  private async fetchTodayEvents(accessToken: string): Promise<CalendarEvent[]> {
    console.log("[GoogleCalendar] fetchTodayEvents 開始");
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    console.log("[GoogleCalendar] 取得期間:", startOfDay.toISOString(), "〜", endOfDay.toISOString());

    const params = new URLSearchParams({
      calendarId: "primary",
      timeMin: startOfDay.toISOString(),
      timeMax: endOfDay.toISOString(),
      singleEvents: "true",
      orderBy: "startTime",
    });

    const response = await requestUrl({
      url: `https://www.googleapis.com/calendar/v3/calendars/primary/events?${params}`,
      method: "GET",
      headers: { Authorization: `Bearer ${accessToken}` },
    });

    if (response.status !== 200) {
      throw new Error(`カレンダー取得失敗: ${JSON.stringify(response.json)}`);
    }

    console.log("[GoogleCalendar] API response:", JSON.stringify(response.json, null, 2));

    const items: CalendarEvent[] = (response.json.items ?? []).map(
      (item: Record<string, unknown>) => ({
        summary: (item.summary as string) ?? "(タイトルなし)",
        attendees: Array.isArray(item.attendees)
          ? (item.attendees as { displayName?: string; email: string; self?: boolean }[]).filter(
              (a) => !a.self
            )
          : [],
      })
    );

    return items;
  }

  // ===== Markdown生成・書き込み =====

  private async writeOrUpdateDailyNote(events: CalendarEvent[]) {
    const now = new Date();
    const yyyy = now.getFullYear();
    const mm = String(now.getMonth() + 1).padStart(2, "0");
    const dd = String(now.getDate()).padStart(2, "0");
    const fileName = `研修${yyyy}${mm}${dd}.md`;

    const month = now.getMonth() + 1;
    const day = now.getDate();
    const calendarSection = buildCalendarSection(month, day, events);

    const existingFile = this.app.vault.getAbstractFileByPath(fileName);

    if (!existingFile) {
      // ファイル新規作成
      await this.app.vault.create(fileName, calendarSection);
    } else {
      // 既存ファイルのカレンダーセクションを更新
      const content = await this.app.vault.read(existingFile as import("obsidian").TFile);
      const updatedContent = replaceCalendarSection(content, calendarSection);
      await this.app.vault.modify(existingFile as import("obsidian").TFile, updatedContent);
    }
  }
}

// ===== Markdown構築 =====

function buildCalendarSection(
  month: number,
  day: number,
  events: CalendarEvent[]
): string {
  const dateHeader = `## ${month}月${day}日\n`;

  if (events.length === 0) {
    return (
      dateHeader +
      "\n（今日の予定はありません）\n\n" +
      eventTemplate()
    );
  }

  const eventBlocks = events
    .map((event) => {
      const guestLines =
        event.attendees.length > 0
          ? event.attendees
              .map((a) => `${a.displayName ?? a.email}さん`)
              .join("\n")
          : "（ゲストなし）";
      return (
        `### 【講義名：${event.summary}】\n` +
        guestLines +
        "\n\n" +
        eventTemplate()
      );
    })
    .join("\n");

  return dateHeader + "\n" + eventBlocks;
}

function eventTemplate(): string {
  return "### **■学んだこと（内容）**\n\n### **■所感**\n";
}

// カレンダーセクション（## ◯月◯日 から始まる部分）を置換する
// カレンダーセクションが存在しない場合はファイル先頭に挿入する
function replaceCalendarSection(
  existingContent: string,
  newCalendarSection: string
): string {
  // ## ◯月◯日 の行を探す（数字+月+数字+日 のパターン）
  const dateHeaderRegex = /^## \d+月\d+日$/m;
  const match = dateHeaderRegex.exec(existingContent);

  if (!match) {
    // セクションが存在しない場合は先頭に挿入
    return newCalendarSection + "\n" + existingContent;
  }

  const start = match.index;

  // 次の ## 見出しの手前までをカレンダーセクションとみなす
  // ただし ### は含む（イベントブロック内の見出しのため）
  const afterSection = existingContent.slice(start + match[0].length);
  const nextH2Match = /\n## /m.exec(afterSection);

  const end =
    nextH2Match !== null
      ? start + match[0].length + nextH2Match.index + 1
      : existingContent.length;

  return (
    existingContent.slice(0, start) +
    newCalendarSection +
    "\n" +
    existingContent.slice(end)
  );
}

// ===== OAuth ヘルパー =====

function buildAuthUrl(clientId: string, redirectUri: string): string {
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/calendar.readonly",
    access_type: "offline",
    prompt: "consent",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

function getFreePort(): Promise<number> {
  return new Promise((resolve, reject) => {
    const srv = net.createServer();
    srv.listen(0, "localhost", () => {
      const addr = srv.address();
      if (addr && typeof addr === "object") {
        const port = addr.port;
        srv.close(() => resolve(port));
      } else {
        reject(new Error("ポートの取得に失敗しました"));
      }
    });
    srv.on("error", reject);
  });
}

// ===== 設定タブ =====

class GoogleCalendarSettingTab extends PluginSettingTab {
  plugin: GoogleCalendarDailyReportPlugin;

  constructor(app: App, plugin: GoogleCalendarDailyReportPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    containerEl.createEl("h2", { text: "Google Calendar 設定" });

    containerEl.createEl("p", {
      text: "Google Cloud ConsoleでOAuth 2.0クライアントIDを作成し、リダイレクトURIに「http://localhost」を追加してください。",
    });

    new Setting(containerEl)
      .setName("クライアントID")
      .setDesc("Google Cloud ConsoleのOAuth 2.0クライアントID")
      .addText((text) =>
        text
          .setPlaceholder("xxxx.apps.googleusercontent.com")
          .setValue(this.plugin.settings.clientId)
          .onChange(async (value) => {
            this.plugin.settings.clientId = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("クライアントシークレット")
      .setDesc("Google Cloud ConsoleのOAuth 2.0クライアントシークレット")
      .addText((text) => {
        text
          .setPlaceholder("GOCSPX-...")
          .setValue(this.plugin.settings.clientSecret)
          .onChange(async (value) => {
            this.plugin.settings.clientSecret = value.trim();
            await this.plugin.saveSettings();
          });
        text.inputEl.type = "password";
      });

    if (this.plugin.settings.refreshToken) {
      new Setting(containerEl)
        .setName("認証状態")
        .setDesc("Googleアカウントと連携済みです")
        .addButton((btn) =>
          btn
            .setButtonText("連携を解除する")
            .setWarning()
            .onClick(async () => {
              this.plugin.settings.accessToken = "";
              this.plugin.settings.refreshToken = "";
              this.plugin.settings.tokenExpiry = 0;
              await this.plugin.saveSettings();
              this.display();
              new Notice("Google連携を解除しました");
            })
        );
    } else {
      new Setting(containerEl)
        .setName("認証状態")
        .setDesc("未連携です。リボンアイコンをクリックすると認証が始まります。");
    }
  }
}
