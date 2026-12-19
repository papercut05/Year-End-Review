import { requireUser } from "@/lib/auth/current-user";
import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import {
  ANALYZE_RESPONSE_SCHEMA,
  ANALYZE_SYSTEM_PROMPT,
  analyzeOutputZodSchema,
  buildAnalyzePrompt,
} from "@/lib/prompts";
import { getReviewState, saveInsights } from "@/lib/repo/reviews";
import { checkAndRecordAiUsage } from "@/lib/rate-limit";
import { hashSources } from "@/lib/sources-hash";
import { analyzeRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute (Vercel default is shorter).
export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedBody(request, analyzeRequestSchema);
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
        { error: "Please add at least one source before analyzing." },
        { status: 400 },
      );
    }

    const rateLimit = await checkAndRecordAiUsage(auth.user.id);
    if (!rateLimit.ok) return rateLimit.response;

    const result = await generateStructuredJson({
      systemInstruction: ANALYZE_SYSTEM_PROMPT,
      prompt: buildAnalyzePrompt(reviewState.sources),
      responseSchema: ANALYZE_RESPONSE_SCHEMA,
      zodSchema: analyzeOutputZodSchema,
      temperature: 0.25,
    });

    const sourcesHash = await hashSources(reviewState.sources);
    await saveInsights(
      auth.user.id,
      parsed.data.reviewId,
      result.insights,
      sourcesHash,
    );

    return Response.json({ insights: result.insights, sourcesHash });
  } catch (error) {
    return toErrorResponse(error);
  }
}
