import { requireUser } from "@/lib/auth/current-user";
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
import {
  appendMessages,
  getReviewState,
  saveChatSummary,
} from "@/lib/repo/reviews";
import { checkAndRecordAiUsage } from "@/lib/rate-limit";
import type { ChatMessage } from "@/lib/types";
import { chatRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute (Vercel default is shorter).
export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedBody(request, chatRequestSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const reviewState = await getReviewState(
      auth.user.id,
      parsed.data.reviewId,
    );
    if (!reviewState) {
      return Response.json({ error: "Review not found." }, { status: 404 });
    }

    if (reviewState.sources.length === 0) {
      return Response.json(
        { error: "Please add at least one source before asking questions." },
        { status: 400 },
      );
    }

    const rateLimit = await checkAndRecordAiUsage(auth.user.id);
    if (!rateLimit.ok) return rateLimit.response;

    const history = reviewState.chatMessages;
    let activeSummary = reviewState.chatSummary;
    let summarizedCount = reviewState.summarizedCount;

    const budgeted = buildChatContext(
      history,
      DEFAULT_CHAT_BUDGET_CHARS,
      activeSummary,
    );

    if (
      budgeted.droppedCount > SUMMARY_REFRESH_DROPPED_TURNS &&
      budgeted.droppedCount > summarizedCount
    ) {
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
        summarizedCount = budgeted.droppedCount;
        await saveChatSummary(
          auth.user.id,
          parsed.data.reviewId,
          activeSummary,
          summarizedCount,
        );
      } catch {
        // Non-fatal: keep existing summary if refresh fails
      }
    }

    const result = await generateStructuredJson({
      systemInstruction: CHAT_SYSTEM_PROMPT,
      prompt: buildChatPrompt(
        reviewState.sources,
        reviewState.insights,
        history,
        parsed.data.question,
        activeSummary,
      ),
      responseSchema: CHAT_RESPONSE_SCHEMA,
      zodSchema: chatOutputZodSchema,
      temperature: 0.2,
    });

    const now = new Date().toISOString();
    const userMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "user",
      content: parsed.data.question,
      createdAt: now,
    };
    const assistantMsg: ChatMessage = {
      id: crypto.randomUUID(),
      role: "assistant",
      content: result.answer,
      citations: result.citations,
      createdAt: now,
    };

    await appendMessages(auth.user.id, parsed.data.reviewId, [
      userMsg,
      assistantMsg,
    ]);

    return Response.json({
      ...result,
      summary: activeSummary,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
