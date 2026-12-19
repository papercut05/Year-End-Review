import { generateStructuredJson, toErrorResponse } from "@/lib/gemini";
import { parseValidatedBody } from "@/lib/http";
import {
  buildPlanPrompt,
  PLAN_RESPONSE_SCHEMA,
  PLAN_SYSTEM_PROMPT,
  planOutputZodSchema,
} from "@/lib/prompts";
import { planRequestSchema } from "@/lib/validation";

// Gemini calls on large inputs can take over a minute.
export const maxDuration = 300;

export async function POST(request: Request) {
  const parsed = await parseValidatedBody(request, planRequestSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  try {
    const result = await generateStructuredJson({
      systemInstruction: PLAN_SYSTEM_PROMPT,
      prompt: buildPlanPrompt(parsed.data.insights),
      responseSchema: PLAN_RESPONSE_SCHEMA,
      zodSchema: planOutputZodSchema,
      temperature: 0.35,
    });

    return Response.json({ plan: result });
  } catch (error) {
    return toErrorResponse(error);
  }
}
