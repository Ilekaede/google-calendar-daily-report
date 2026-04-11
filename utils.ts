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
      const guests = event.attendees.filter((a) => !a.self);
      const guestLines =
        guests.length > 0
          ? guests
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

export function replaceCalendarSection(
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
