import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import {
  buildChallengePrompt,
  CHALLENGE_RESPONSE_SCHEMA,
  CHALLENGE_SYSTEM_PROMPT,
  challengeOutputZodSchema,
} from "@/lib/prompts";
import type { SourceItem } from "@/lib/types";
import { challengeRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute.
export const maxDuration = 300;

export async function POST(request: Request) {
  const parsed = await parseValidatedBody(request, challengeRequestSchema);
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

    const result = await generateStructuredJson({
      systemInstruction: CHALLENGE_SYSTEM_PROMPT,
      prompt: buildChallengePrompt(
        sources,
        parsed.data.insight,
        parsed.data.objection,
      ),
      responseSchema: CHALLENGE_RESPONSE_SCHEMA,
      zodSchema: challengeOutputZodSchema,
      temperature: 0.25,
    });

    return Response.json({
      ...result,
      insight: {
        ...result.insight,
        id: parsed.data.insight.id,
        isPrivate: parsed.data.insight.isPrivate,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
