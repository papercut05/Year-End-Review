import { describe, expect, it } from "vitest";
import {
  buildChatContext,
  MAX_SINGLE_MESSAGE_CHARS,
  truncateMessageContent,
} from "@/lib/context-budget";
import type { ChatMessage } from "@/lib/types";

function makeMsg(
  index: number,
  role: "user" | "assistant",
  content: string,
): ChatMessage {
  return {
    id: `m-${index}`,
    role,
    content,
    createdAt: "2026-12-19T00:00:00.000Z",
  };
}

describe("buildChatContext", () => {
  it("never exceeds the character budget and keeps the newest message", () => {
    const history: ChatMessage[] = Array.from({ length: 12 }, (_, idx) =>
      makeMsg(
        idx,
        idx % 2 === 0 ? "user" : "assistant",
        `Turn ${idx}: ${"x".repeat(120)}`,
      ),
    );

    const budget = 500;
    const result = buildChatContext(
      history,
      budget,
      "User asked about August burnout.",
    );

    expect(result.totalChars).toBeLessThanOrEqual(budget);
    expect(result.messages.length).toBeGreaterThanOrEqual(1);
    expect(result.messages[result.messages.length - 1]?.content).toContain(
      "Turn 11:",
    );
    expect(result.droppedCount).toBeGreaterThan(0);
    expect(result.summaryText).toContain("Earlier conversation:");
  });

  it("truncates any single message over 1,500 chars", () => {
    const longContent = "a".repeat(2_500);
    expect(truncateMessageContent(longContent).length).toBe(
      MAX_SINGLE_MESSAGE_CHARS,
    );

    const history = [makeMsg(0, "user", longContent)];
    const result = buildChatContext(history, 6_000);

    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]?.content.length).toBe(MAX_SINGLE_MESSAGE_CHARS);
    expect(result.messages[0]?.content.endsWith("...")).toBe(true);
  });

  it("keeps the newest message even under a tight budget", () => {
    const history = [
      makeMsg(0, "user", "First question about January."),
      makeMsg(1, "assistant", "First answer."),
      makeMsg(2, "user", "Latest question about December."),
    ];

    const result = buildChatContext(history, 45);
    expect(result.messages).toHaveLength(1);
    expect(result.messages[0]?.content).toContain("Latest");
    expect(result.totalChars).toBeLessThanOrEqual(45);
  });
});
