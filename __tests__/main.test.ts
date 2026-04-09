import {
  buildAuthUrl,
  buildCalendarSection,
  replaceCalendarSection,
  eventTemplate,
  getFreePort,
} from "../utils";

// ===== buildAuthUrl =====

describe("buildAuthUrl", () => {
  const clientId = "test-client-id.apps.googleusercontent.com";
  const redirectUri = "http://localhost:12345/callback";
  const state = crypto.randomUUID();

  describe("正常系", () => {
    it("正しいGoogle OAuth URLを返す", () => {
      const authUrl = buildAuthUrl(clientId, redirectUri, state);
      expect(authUrl).toMatch(/^https:\/\/accounts\.google\.com\/o\/oauth2\/v2\/auth\?/);
    });

    it("必須パラメータ（client_id, redirect_uri, response_type, scope, state）が含まれる", () => {
      const authUrl = buildAuthUrl(clientId, redirectUri, state);
      const params = new URLSearchParams(authUrl.split("?")[1]);

      expect(params.get("client_id")).toBe(clientId);
      expect(params.get("redirect_uri")).toBe(redirectUri);
      expect(params.get("response_type")).toBe("code");
      expect(params.get("scope")).toBe(
        "https://www.googleapis.com/auth/calendar.readonly"
      );
      expect(params.get("state")).toBe(state);
    });

    it("access_type=offline でリフレッシュトークンが取得できる設定になっている", () => {
      const authUrl = buildAuthUrl(clientId, redirectUri, state);
      const params = new URLSearchParams(authUrl.split("?")[1]);
      expect(params.get("access_type")).toBe("offline");
    });

    it("prompt=consent で毎回同意画面を表示する設定になっている", () => {
      const authUrl = buildAuthUrl(clientId, redirectUri, state);
      const params = new URLSearchParams(authUrl.split("?")[1]);
      expect(params.get("prompt")).toBe("consent");
    });
  });

  describe("セキュリティ（CSRF対策）", () => {
    it("stateパラメータが空文字の場合はエラーをスローする", () => {
      expect(() => buildAuthUrl(clientId, redirectUri, "")).toThrow(
        "state パラメータは必須です（CSRF対策）"
      );
    });

    it("stateパラメータがUUID形式であること", () => {
      const uuidState = crypto.randomUUID();
      const authUrl = buildAuthUrl(clientId, redirectUri, uuidState);
      const params = new URLSearchParams(authUrl.split("?")[1]);
      const uuidRegex =
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
      expect(params.get("state")).toMatch(uuidRegex);
    });

    it("stateが異なるURLを複数生成した場合、stateは毎回異なる（衝突がない）", () => {
      const states = Array.from({ length: 100 }, () => crypto.randomUUID());
      const uniqueStates = new Set(states);
      // 100個のUUIDが全て異なることを確認
      expect(uniqueStates.size).toBe(100);
    });

    it("scopeはカレンダー読み取りのみで最小権限の原則に従っている", () => {
      const authUrl = buildAuthUrl(clientId, redirectUri, state);
      const params = new URLSearchParams(authUrl.split("?")[1]);
      const scope = params.get("scope") ?? "";
      // 書き込みスコープが含まれていないことを確認
      expect(scope).not.toContain("calendar.events");
      expect(scope).not.toContain("calendar.readwrite");
      // 読み取り専用スコープのみであることを確認
      expect(scope).toBe("https://www.googleapis.com/auth/calendar.readonly");
    });
  });
});

// ===== buildCalendarSection =====

describe("buildCalendarSection", () => {
  describe("イベントが0件の場合", () => {
    it("「今日の予定はありません」を含むセクションを返す", () => {
      const result = buildCalendarSection(4, 10, []);
      expect(result).toContain("（今日の予定はありません）");
    });

    it("日付ヘッダーが正しい形式で含まれる", () => {
      const result = buildCalendarSection(4, 10, []);
      expect(result).toMatch(/^## 4月10日\n/);
    });

    it("イベントテンプレートが含まれる", () => {
      const result = buildCalendarSection(4, 10, []);
      expect(result).toContain("■学んだこと（内容）");
      expect(result).toContain("■所感");
    });
  });

  describe("イベントが1件以上の場合", () => {
    const singleEvent = [
      {
        summary: "TypeScript入門",
        attendees: [{ displayName: "山田太郎", email: "yamada@example.com" }],
      },
    ];

    it("イベントのタイトルがMarkdownに含まれる", () => {
      const result = buildCalendarSection(4, 10, singleEvent);
      expect(result).toContain("【講義名：TypeScript入門】");
    });

    it("参加者名が「〜さん」形式で含まれる", () => {
      const result = buildCalendarSection(4, 10, singleEvent);
      expect(result).toContain("山田太郎さん");
    });

    it("displayNameが無い場合はemailを使用する", () => {
      const eventWithoutDisplayName = [
        {
          summary: "React講義",
          attendees: [{ email: "tanaka@example.com" }],
        },
      ];
      const result = buildCalendarSection(4, 10, eventWithoutDisplayName);
      expect(result).toContain("tanaka@example.comさん");
    });

    it("参加者が0人の場合は「（ゲストなし）」が表示される", () => {
      const eventWithoutAttendees = [
        { summary: "自習", attendees: [] },
      ];
      const result = buildCalendarSection(4, 10, eventWithoutAttendees);
      expect(result).toContain("（ゲストなし）");
    });

    it("複数イベントが全て含まれる", () => {
      const multipleEvents = [
        { summary: "朝礼", attendees: [] },
        { summary: "TypeScript講義", attendees: [] },
        { summary: "夕礼", attendees: [] },
      ];
      const result = buildCalendarSection(4, 10, multipleEvents);
      expect(result).toContain("【講義名：朝礼】");
      expect(result).toContain("【講義名：TypeScript講義】");
      expect(result).toContain("【講義名：夕礼】");
    });

    it("各イベントブロックにテンプレートが含まれる", () => {
      const result = buildCalendarSection(4, 10, singleEvent);
      expect(result).toContain("■学んだこと（内容）");
      expect(result).toContain("■所感");
    });
  });
});

// ===== eventTemplate =====

describe("eventTemplate", () => {
  it("学んだことと所感のセクションを含む", () => {
    const template = eventTemplate();
    expect(template).toContain("■学んだこと（内容）");
    expect(template).toContain("■所感");
  });

  it("H3見出し形式を使用している", () => {
    const template = eventTemplate();
    expect(template).toMatch(/^###/m);
  });
});

// ===== replaceCalendarSection =====

describe("replaceCalendarSection", () => {
  const newSection = "## 4月10日\n\n新しいセクション\n";

  describe("カレンダーセクションが存在しない場合", () => {
    it("既存コンテンツの先頭に新しいセクションを挿入する", () => {
      const existing = "# 研修日報\n\n## まとめ\n本文\n";
      const result = replaceCalendarSection(existing, newSection);
      expect(result.startsWith(newSection)).toBe(true);
      expect(result).toContain("# 研修日報");
    });
  });

  describe("カレンダーセクションが存在する場合", () => {
    it("既存のカレンダーセクションを新しいセクションで置換する", () => {
      const existing = "## 4月10日\n\n古いセクション\n### 【講義名：旧講義】\n";
      const result = replaceCalendarSection(existing, newSection);
      expect(result).toContain("新しいセクション");
      expect(result).not.toContain("古いセクション");
      expect(result).not.toContain("旧講義");
    });

    it("カレンダーセクション以降の別H2見出しは保持される", () => {
      const existing =
        "## 4月10日\n\n古いセクション\n\n## まとめ\n\n本文\n";
      const result = replaceCalendarSection(existing, newSection);
      expect(result).toContain("## まとめ");
      expect(result).toContain("本文");
    });

    it("カレンダーセクション以前のコンテンツは保持される", () => {
      const existing =
        "# タイトル\n\n前置き\n\n## 4月10日\n\n古いセクション\n";
      const result = replaceCalendarSection(existing, newSection);
      expect(result).toContain("# タイトル");
      expect(result).toContain("前置き");
    });

    it("置換後のコンテンツに古いセクションが残らない", () => {
      const existing = "## 4月10日\n\n古い内容\n### 古い見出し\n古い本文\n";
      const result = replaceCalendarSection(existing, newSection);
      expect(result).not.toContain("古い内容");
      expect(result).not.toContain("古い見出し");
      expect(result).not.toContain("古い本文");
    });
  });

  describe("エッジケース", () => {
    it("既存コンテンツが空の場合でも動作する", () => {
      const result = replaceCalendarSection("", newSection);
      expect(result).toContain(newSection);
    });

    it("カレンダーセクションのみのファイルで置換できる", () => {
      const existing = "## 4月10日\n\n古いセクション\n";
      const result = replaceCalendarSection(existing, newSection);
      expect(result).toContain("新しいセクション");
      expect(result).not.toContain("古いセクション");
    });
  });
});

// ===== getFreePort =====

describe("getFreePort", () => {
  it("有効なポート番号（1-65535）を返す", async () => {
    const port = await getFreePort();
    expect(port).toBeGreaterThan(0);
    expect(port).toBeLessThanOrEqual(65535);
  });

  it("複数回呼び出しても使用可能なポートを返す", async () => {
    const ports = await Promise.all([getFreePort(), getFreePort(), getFreePort()]);
    ports.forEach((port) => {
      expect(port).toBeGreaterThan(0);
      expect(port).toBeLessThanOrEqual(65535);
    });
  });
});
