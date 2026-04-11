import { buildCalendarSection, replaceCalendarSection, eventTemplate, CalendarEvent } from "../utils";

// ===== buildCalendarSection =====

describe("buildCalendarSection", () => {
  test("イベントが0件のとき「今日の予定はありません」を含む", () => {
    const result = buildCalendarSection(4, 11, []);
    expect(result).toContain("## 4月11日");
    expect(result).toContain("（今日の予定はありません）");
    expect(result).toContain(eventTemplate());
  });

  test("イベントが0件のとき日付ヘッダーが正しい形式", () => {
    const result = buildCalendarSection(12, 1, []);
    expect(result).toMatch(/^## 12月1日/);
  });

  test("イベントが1件のとき講義名ブロックが生成される", () => {
    const events: CalendarEvent[] = [
      { summary: "TypeScript勉強会", attendees: [] },
    ];
    const result = buildCalendarSection(4, 11, events);
    expect(result).toContain("### 【講義名：TypeScript勉強会】");
    expect(result).toContain("（ゲストなし）");
    expect(result).toContain(eventTemplate());
  });

  test("ゲストがいるとき表示名で列挙される", () => {
    const events: CalendarEvent[] = [
      {
        summary: "朝会",
        attendees: [
          { displayName: "田中", email: "tanaka@example.com" },
          { displayName: "山田", email: "yamada@example.com" },
        ],
      },
    ];
    const result = buildCalendarSection(4, 11, events);
    expect(result).toContain("田中さん");
    expect(result).toContain("山田さん");
  });

  test("表示名がないゲストはemailにフォールバックされる", () => {
    const events: CalendarEvent[] = [
      {
        summary: "ミーティング",
        attendees: [{ email: "guest@example.com" }],
      },
    ];
    const result = buildCalendarSection(4, 11, events);
    expect(result).toContain("guest@example.comさん");
  });

  test("selfフラグのあるゲストは除外される", () => {
    const events: CalendarEvent[] = [
      {
        summary: "1on1",
        attendees: [
          { displayName: "自分", email: "me@example.com", self: true },
          { displayName: "上司", email: "boss@example.com" },
        ],
      },
    ];
    const result = buildCalendarSection(4, 11, events);
    expect(result).not.toContain("自分さん");
    expect(result).toContain("上司さん");
  });

  test("イベントが複数件あるとき全て出力される", () => {
    const events: CalendarEvent[] = [
      { summary: "朝会", attendees: [] },
      { summary: "夕会", attendees: [] },
    ];
    const result = buildCalendarSection(4, 11, events);
    expect(result).toContain("### 【講義名：朝会】");
    expect(result).toContain("### 【講義名：夕会】");
  });

  test("各イベントブロックにテンプレートが含まれる", () => {
    const events: CalendarEvent[] = [
      { summary: "A", attendees: [] },
      { summary: "B", attendees: [] },
    ];
    const result = buildCalendarSection(4, 11, events);
    const templateCount = result.split("■学んだこと（内容）").length - 1;
    expect(templateCount).toBe(2);
  });
});

// ===== replaceCalendarSection =====

describe("replaceCalendarSection", () => {
  test("既存コンテンツにカレンダーセクションがない場合は先頭に挿入される", () => {
    const existing = "# 日報\n\n## まとめ\n内容";
    const newSection = "## 4月11日\nイベント";
    const result = replaceCalendarSection(existing, newSection);
    expect(result.startsWith("## 4月11日")).toBe(true);
    expect(result).toContain("# 日報");
  });

  test("既存のカレンダーセクションが新しい内容で置換される", () => {
    const existing = "## 4月11日\n古いイベント\n";
    const newSection = "## 4月11日\n新しいイベント\n";
    const result = replaceCalendarSection(existing, newSection);
    expect(result).toContain("新しいイベント");
    expect(result).not.toContain("古いイベント");
  });

  test("カレンダーセクション以降の別のh2見出しは保持される", () => {
    const existing = "## 4月11日\n古い内容\n## 所感\n感想";
    const newSection = "## 4月11日\n新しい内容\n";
    const result = replaceCalendarSection(existing, newSection);
    expect(result).toContain("## 所感");
    expect(result).toContain("感想");
  });

  test("カレンダーセクション内のh3見出しは次のセクションとして扱われない", () => {
    const existing = "## 4月11日\n### 講義名\n内容\n## まとめ\n感想";
    const newSection = "## 4月11日\n新しい内容\n";
    const result = replaceCalendarSection(existing, newSection);
    expect(result).toContain("## まとめ");
    expect(result).not.toContain("### 講義名");
  });

  test("カレンダーセクションがファイル末尾まで続く場合も正しく置換される", () => {
    const existing = "## 4月11日\n古い内容\n### ■学んだこと\n";
    const newSection = "## 4月11日\n新しい内容\n";
    const result = replaceCalendarSection(existing, newSection);
    expect(result).toContain("新しい内容");
    expect(result).not.toContain("古い内容");
  });

  test("空文字の既存コンテンツに対しても動作する", () => {
    const newSection = "## 4月11日\n内容\n";
    const result = replaceCalendarSection("", newSection);
    expect(result).toContain("## 4月11日");
  });
});
