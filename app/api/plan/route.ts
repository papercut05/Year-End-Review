import { requireUser } from "@/lib/auth/current-user";
import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import {
  buildPlanPrompt,
  PLAN_RESPONSE_SCHEMA,
  PLAN_SYSTEM_PROMPT,
  planOutputZodSchema,
} from "@/lib/prompts";
import { getReviewState, savePlan } from "@/lib/repo/reviews";
import { planRequestSchema } from "@/lib/validation";

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedBody(request, planRequestSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const reviewState = await getReviewState(
      auth.user.id,
      parsed.data.reviewId,
    );
    if (!reviewState) {
      return Response.json({ error: "Review not found." }, { status: 404 });
    }

    if (reviewState.insights.length === 0) {
      return Response.json(
        { error: "Generate at least one insight before creating a plan." },
        { status: 400 },
      );
    }

    const result = await generateStructuredJson({
      systemInstruction: PLAN_SYSTEM_PROMPT,
      prompt: buildPlanPrompt(reviewState.insights),
      responseSchema: PLAN_RESPONSE_SCHEMA,
      zodSchema: planOutputZodSchema,
      temperature: 0.35,
    });

    await savePlan(auth.user.id, parsed.data.reviewId, result);

    return Response.json({ plan: result });
  } catch (error) {
    return toErrorResponse(error);
  }
}
