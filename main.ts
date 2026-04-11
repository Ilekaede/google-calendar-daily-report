import {
  App,
  Notice,
  Plugin,
  PluginSettingTab,
  Setting,
  requestUrl,
} from "obsidian";

// ===== 型定義 =====

interface PluginSettings {
  gasUrl: string;
  gasToken: string;
}

interface CalendarEvent {
  summary: string;
  attendees: { displayName?: string; email: string; self?: boolean }[];
}

// ===== デフォルト設定 =====

const DEFAULT_SETTINGS: PluginSettings = {
  gasUrl: "",
  gasToken: "",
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
    if (!this.settings.gasUrl || !this.settings.gasToken) {
      new Notice("GAS APIのURLとトークンを設定してください");
      return;
    }

    try {
      new Notice("カレンダー情報を取得中...");
      console.log("[GoogleCalendar] 日報生成 開始");

      const events = await this.fetchTodayEvents();
      console.log("[GoogleCalendar] 取得イベント数:", events.length);

      await this.writeOrUpdateDailyNote(events);
      new Notice("業務日報を生成しました");
    } catch (e) {
      console.error("[GoogleCalendar] エラー:", e);
      new Notice(`エラーが発生しました: ${e instanceof Error ? e.message : String(e)}`);
    }
  }

  // ===== GAS API =====

  private async fetchTodayEvents(): Promise<CalendarEvent[]> {
    console.log("[GoogleCalendar] fetchTodayEvents 開始");

    const response = await requestUrl({
      url: this.settings.gasUrl,
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token: this.settings.gasToken }),
    });

    if (response.status !== 200) {
      throw new Error(`カレンダー取得失敗: ${JSON.stringify(response.json)}`);
    }

    if (response.json.error) {
      throw new Error(`APIエラー: ${response.json.error}`);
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
      await this.app.vault.create(fileName, calendarSection);
    } else {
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

function replaceCalendarSection(
  existingContent: string,
  newCalendarSection: string
): string {
  const dateHeaderRegex = /^## \d+月\d+日$/m;
  const match = dateHeaderRegex.exec(existingContent);

  if (!match) {
    return newCalendarSection + "\n" + existingContent;
  }

  const start = match.index;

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

    new Setting(containerEl)
      .setName("GAS API URL")
      .setDesc("デプロイしたGoogle Apps ScriptのウェブアプリURL")
      .addText((text) =>
        text
          .setPlaceholder("https://script.google.com/macros/s/...")
          .setValue(this.plugin.settings.gasUrl)
          .onChange(async (value) => {
            this.plugin.settings.gasUrl = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("APIトークン")
      .setDesc("GASスクリプトプロパティに設定したMY_API_TOKENの値")
      .addText((text) => {
        text
          .setPlaceholder("トークンを入力")
          .setValue(this.plugin.settings.gasToken)
          .onChange(async (value) => {
            this.plugin.settings.gasToken = value.trim();
            await this.plugin.saveSettings();
          });
        text.inputEl.type = "password";
      });
  }
}
