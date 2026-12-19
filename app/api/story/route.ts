import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import { filterPublicDataForStory } from "@/lib/privacy";
import {
  buildStoryPrompt,
  STORY_RESPONSE_SCHEMA,
  STORY_SYSTEM_PROMPT,
  storyOutputZodSchema,
} from "@/lib/prompts";
import type { SourceItem } from "@/lib/types";
import { storyRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute.
export const maxDuration = 300;

export async function POST(request: Request) {
  const parsed = await parseValidatedBody(request, storyRequestSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const normalizedSources: SourceItem[] = parsed.data.sources.map((s) => ({
    ...s,
    kind: s.kind ?? "paste",
    sizeBytes: s.sizeBytes ?? s.content.length,
    addedAt: s.addedAt ?? new Date().toISOString(),
  }));

  // Server-side privacy filter: strip private sources, private insights,
  // and any evidence referencing private sources BEFORE calling Gemini.
  const {
    publicSources,
    publicInsights,
    removedSourcesCount,
    removedInsightsCount,
  } = filterPublicDataForStory(normalizedSources, parsed.data.insights);

  if (publicSources.length === 0 && publicInsights.length === 0) {
    return Response.json(
      {
        error:
          "All sources and insights are currently marked private. Mark at least one source or insight as public to generate a shareable story.",
      },
      { status: 400 },
    );
  }

  try {
    const result = await generateStructuredJson({
      systemInstruction: STORY_SYSTEM_PROMPT,
      prompt: buildStoryPrompt(
        publicSources,
        publicInsights,
        parsed.data.tone ?? "reflective",
      ),
      responseSchema: STORY_RESPONSE_SCHEMA,
      zodSchema: storyOutputZodSchema,
      temperature: 0.45,
    });

    return Response.json({
      story: {
        ...result,
        redactedSourcesCount: removedSourcesCount,
        redactedInsightsCount: removedInsightsCount,
      },
    });
  } catch (error) {
    return toErrorResponse(error);
  }
}
