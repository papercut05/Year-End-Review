import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import {
  ANALYZE_RESPONSE_SCHEMA,
  ANALYZE_SYSTEM_PROMPT,
  analyzeOutputZodSchema,
  buildAnalyzePrompt,
} from "@/lib/prompts";
import type { SourceItem } from "@/lib/types";
import { analyzeRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute.
export const maxDuration = 300;

export async function POST(request: Request) {
  const parsed = await parseValidatedBody(request, analyzeRequestSchema);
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
      systemInstruction: ANALYZE_SYSTEM_PROMPT,
      prompt: buildAnalyzePrompt(sources),
      responseSchema: ANALYZE_RESPONSE_SCHEMA,
      zodSchema: analyzeOutputZodSchema,
      temperature: 0.25,
    });

    return Response.json({ insights: result.insights });
  } catch (error) {
    return toErrorResponse(error);
  }
}
