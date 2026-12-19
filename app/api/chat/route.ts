import {
  buildChatContext,
  DEFAULT_CHAT_BUDGET_CHARS,
  SUMMARY_REFRESH_DROPPED_TURNS,
} from "@/lib/context-budget";
import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import {
  buildChatPrompt,
  buildChatSummaryPrompt,
  CHAT_RESPONSE_SCHEMA,
  CHAT_SUMMARY_RESPONSE_SCHEMA,
  CHAT_SUMMARY_SYSTEM_PROMPT,
  CHAT_SYSTEM_PROMPT,
  chatOutputZodSchema,
  chatSummaryOutputZodSchema,
} from "@/lib/prompts";
import type { ChatMessage, Insight, SourceItem } from "@/lib/types";
import { chatRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute.
export const maxDuration = 300;

/**
 * The client sends only messages not yet folded into the running summary.
 * When enough of them fall outside the prompt budget, they are summarized once
 * and the client is told how many messages the summary now covers.
 */
export async function POST(request: Request) {
  const parsed = await parseValidatedBody(request, chatRequestSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const sources: SourceItem[] = parsed.data.sources.map((s) => ({
      ...s,
      kind: s.kind ?? "paste",
      sizeBytes: s.sizeBytes ?? s.content.length,
      addedAt: s.addedAt ?? new Date().toISOString(),
    }));
    const insights: Insight[] = parsed.data.insights;
    const history: ChatMessage[] = parsed.data.history.map((m) => ({
      ...m,
      createdAt: m.createdAt ?? new Date().toISOString(),
    }));
    let activeSummary = parsed.data.summary ?? "";

    const budgeted = buildChatContext(
      history,
      DEFAULT_CHAT_BUDGET_CHARS,
      activeSummary,
    );

    let newlySummarized = 0;
    if (budgeted.droppedCount >= SUMMARY_REFRESH_DROPPED_TURNS) {
      try {
        const refreshed = await generateStructuredJson({
          systemInstruction: CHAT_SUMMARY_SYSTEM_PROMPT,
          prompt: buildChatSummaryPrompt(
            activeSummary,
            budgeted.droppedMessages,
          ),
          responseSchema: CHAT_SUMMARY_RESPONSE_SCHEMA,
          zodSchema: chatSummaryOutputZodSchema,
          temperature: 0.2,
        });
        activeSummary = refreshed.summary;
        newlySummarized = budgeted.droppedCount;
      } catch {
        // Non-fatal: keep existing summary if refresh fails
      }
    }

    const result = await generateStructuredJson({
      systemInstruction: CHAT_SYSTEM_PROMPT,
      prompt: buildChatPrompt(
        sources,
        insights,
        history.slice(newlySummarized),
        parsed.data.question,
        activeSummary,
      ),
      responseSchema: CHAT_RESPONSE_SCHEMA,
      zodSchema: chatOutputZodSchema,
      temperature: 0.2,
    });

    return Response.json({
      ...result,
      summary: activeSummary,
      newlySummarized,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
