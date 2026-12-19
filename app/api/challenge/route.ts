import { requireUser } from "@/lib/auth/current-user";
import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import {
  buildChallengePrompt,
  CHALLENGE_RESPONSE_SCHEMA,
  CHALLENGE_SYSTEM_PROMPT,
  challengeOutputZodSchema,
} from "@/lib/prompts";
import { getReviewState, replaceInsight } from "@/lib/repo/reviews";
import { checkAndRecordAiUsage } from "@/lib/rate-limit";
import { challengeRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute (Vercel default is shorter).
export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedBody(request, challengeRequestSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const reviewState = await getReviewState(
      auth.user.id,
      parsed.data.reviewId,
    );
    if (!reviewState) {
      return Response.json({ error: "Review not found." }, { status: 404 });
    }

    const targetInsight = reviewState.insights.find(
      (ins) => ins.id === parsed.data.insightId,
    );
    if (!targetInsight) {
      return Response.json({ error: "Insight not found." }, { status: 404 });
    }

    const rateLimit = await checkAndRecordAiUsage(auth.user.id);
    if (!rateLimit.ok) return rateLimit.response;

    const result = await generateStructuredJson({
      systemInstruction: CHALLENGE_SYSTEM_PROMPT,
      prompt: buildChallengePrompt(
        reviewState.sources,
        targetInsight,
        parsed.data.objection,
      ),
      responseSchema: CHALLENGE_RESPONSE_SCHEMA,
      zodSchema: challengeOutputZodSchema,
      temperature: 0.25,
    });

    const updatedInsight = {
      ...result.insight,
      id: targetInsight.id,
      isPrivate: targetInsight.isPrivate,
    };

    await replaceInsight(auth.user.id, parsed.data.reviewId, updatedInsight);

    return Response.json({
      resolution: result.resolution,
      rationale: result.rationale,
      insight: updatedInsight,
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
