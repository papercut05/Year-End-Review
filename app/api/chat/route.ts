import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import {
  buildChatPrompt,
  CHAT_RESPONSE_SCHEMA,
  CHAT_SYSTEM_PROMPT,
  chatOutputZodSchema,
} from "@/lib/prompts";
import type { ChatMessage, Insight, SourceItem } from "@/lib/types";
import { chatRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute.
export const maxDuration = 300;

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

    const result = await generateStructuredJson({
      systemInstruction: CHAT_SYSTEM_PROMPT,
      prompt: buildChatPrompt(
        sources,
        insights,
        history,
        parsed.data.question,
      ),
      responseSchema: CHAT_RESPONSE_SCHEMA,
      zodSchema: chatOutputZodSchema,
      temperature: 0.2,
    });

    return Response.json(result);
  } catch (error) {
    return toErrorResponse(error);
  }
}
