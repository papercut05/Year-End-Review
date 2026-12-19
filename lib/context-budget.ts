import type { ChatMessage } from "./types";

export const DEFAULT_CHAT_BUDGET_CHARS = 6_000;
export const MAX_SINGLE_MESSAGE_CHARS = 1_500;
export const SUMMARY_REFRESH_DROPPED_TURNS = 6;

export interface BudgetedChatMessage {
  role: ChatMessage["role"];
  content: string;
}

export interface ChatContextResult {
  messages: BudgetedChatMessage[];
  droppedMessages: ChatMessage[];
  droppedCount: number;
  summaryText: string | null;
  totalChars: number;
}

export function truncateMessageContent(
  content: string,
  maxChars = MAX_SINGLE_MESSAGE_CHARS,
): string {
  if (maxChars <= 0) return "";
  if (content.length <= maxChars) return content;
  if (maxChars <= 3) return content.slice(0, maxChars);
  return `${content.slice(0, maxChars - 3)}...`;
}

function formatLineLength(role: ChatMessage["role"], content: string): number {
  // Matches `ROLE: content\n`
  return role.toUpperCase().length + 2 + content.length + 1;
}

/**
 * Keeps the most recent chat messages within `budgetChars` (default 6,000 chars,
 * ~1,500 tokens at ~4 chars/token). Truncates any single message over 1,500 chars,
 * guarantees the newest message survives, and includes `earlierSummary` when older
 * turns are dropped.
 */
export function buildChatContext(
  history: ChatMessage[],
  budgetChars = DEFAULT_CHAT_BUDGET_CHARS,
  earlierSummary?: string,
): ChatContextResult {
  if (history.length === 0 || budgetChars <= 0) {
    return {
      messages: [],
      droppedMessages: [],
      droppedCount: 0,
      summaryText: null,
      totalChars: 0,
    };
  }

  const trimmedSummary = earlierSummary?.trim() || "";
  const summaryPrefix = "Earlier conversation: ";

  // Prepare truncated versions of all messages
  const prepared = history.map((msg) => ({
    raw: msg,
    role: msg.role,
    content: truncateMessageContent(msg.content, MAX_SINGLE_MESSAGE_CHARS),
  }));

  // Ensure the newest message always survives and fits within budgetChars
  const newestIndex = prepared.length - 1;
  const newest = prepared[newestIndex];
  const roleOverhead = newest.role.toUpperCase().length + 3; // "USER: " + "\n"
  const maxNewestContent = Math.max(0, budgetChars - roleOverhead);
  if (newest.content.length > maxNewestContent) {
    newest.content = truncateMessageContent(newest.content, maxNewestContent);
  }

  const selectedReversed: BudgetedChatMessage[] = [
    { role: newest.role, content: newest.content },
  ];
  let usedChars = Math.min(
    budgetChars,
    formatLineLength(newest.role, newest.content),
  );

  // Reserve space for summary if we end up dropping older turns
  const summaryReserve =
    trimmedSummary && history.length > 1
      ? Math.min(
          Math.floor(budgetChars * 0.25),
          summaryPrefix.length + trimmedSummary.length + 2,
        )
      : 0;

  let firstKeptIndex = newestIndex;

  for (let i = newestIndex - 1; i >= 0; i -= 1) {
    const candidate = prepared[i];
    const cost = formatLineLength(candidate.role, candidate.content);
    const effectiveLimit = i > 0 ? budgetChars - summaryReserve : budgetChars;

    if (usedChars + cost <= effectiveLimit) {
      selectedReversed.push({
        role: candidate.role,
        content: candidate.content,
      });
      usedChars += cost;
      firstKeptIndex = i;
    } else {
      break;
    }
  }

  const droppedMessages = history.slice(0, firstKeptIndex);
  const droppedCount = droppedMessages.length;

  let summaryText: string | null = null;
  if (droppedCount > 0 && trimmedSummary) {
    const remainingBudget = budgetChars - usedChars;
    if (remainingBudget > summaryPrefix.length + 10) {
      const maxSummaryBody = remainingBudget - summaryPrefix.length - 2;
      const body = truncateMessageContent(trimmedSummary, maxSummaryBody);
      summaryText = `${summaryPrefix}${body}`;
      usedChars += summaryText.length + 2;
    }
  }

  return {
    messages: selectedReversed.reverse(),
    droppedMessages,
    droppedCount,
    summaryText,
    totalChars: usedChars,
  };
}
