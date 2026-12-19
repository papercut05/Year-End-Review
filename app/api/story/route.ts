import { requireUser } from "@/lib/auth/current-user";
import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import { filterPublicDataForStory } from "@/lib/privacy";
import {
  buildStoryPrompt,
  STORY_RESPONSE_SCHEMA,
  STORY_SYSTEM_PROMPT,
  storyOutputZodSchema,
} from "@/lib/prompts";
import { getReviewState, saveStory } from "@/lib/repo/reviews";
import { checkAndRecordAiUsage } from "@/lib/rate-limit";
import { storyRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute (Vercel default is shorter).
export const maxDuration = 300;

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedBody(request, storyRequestSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const reviewState = await getReviewState(
      auth.user.id,
      parsed.data.reviewId,
    );
    if (!reviewState) {
      return Response.json({ error: "Review not found." }, { status: 404 });
    }

    // Server-side privacy filter: strip private sources, private insights,
    // and any evidence referencing private sources BEFORE calling Gemini.
    const {
      publicSources,
      publicInsights,
      removedSourcesCount,
      removedInsightsCount,
    } = filterPublicDataForStory(reviewState.sources, reviewState.insights);

    if (publicSources.length === 0 && publicInsights.length === 0) {
      return Response.json(
        {
          error:
            "All sources and insights are currently marked private. Mark at least one source or insight as public to generate a shareable story.",
        },
        { status: 400 },
      );
    }

    const rateLimit = await checkAndRecordAiUsage(auth.user.id);
    if (!rateLimit.ok) return rateLimit.response;

    const tone = parsed.data.tone ?? "reflective";
    const result = await generateStructuredJson({
      systemInstruction: STORY_SYSTEM_PROMPT,
      prompt: buildStoryPrompt(publicSources, publicInsights, tone),
      responseSchema: STORY_RESPONSE_SCHEMA,
      zodSchema: storyOutputZodSchema,
      temperature: 0.45,
    });

    const story = {
      ...result,
      redactedSourcesCount: removedSourcesCount,
      redactedInsightsCount: removedInsightsCount,
    };

    await saveStory(auth.user.id, parsed.data.reviewId, story, tone);

    return Response.json({ story });
  } catch (error) {
    return toErrorResponse(error);
  }
}
