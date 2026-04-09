import * as net from "net";

// ===== 型定義 =====

export interface CalendarEvent {
  summary: string;
  attendees: { displayName?: string; email: string; self?: boolean }[];
}

// ===== Markdown構築 =====

export function buildCalendarSection(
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

export function eventTemplate(): string {
  return "### **■学んだこと（内容）**\n\n### **■所感**\n";
}

// カレンダーセクション（## ◯月◯日 から始まる部分）を置換する
// カレンダーセクションが存在しない場合はファイル先頭に挿入する
export function replaceCalendarSection(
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

export function buildAuthUrl(clientId: string, redirectUri: string, state: string): string {
  if (!state) {
    throw new Error("state パラメータは必須です（CSRF対策）");
  }
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: "https://www.googleapis.com/auth/calendar.readonly",
    access_type: "offline",
    prompt: "consent",
    state,
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
}

export function getFreePort(): Promise<number> {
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
