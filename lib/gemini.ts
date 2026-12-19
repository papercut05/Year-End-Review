import { GoogleGenAI, ThinkingLevel, type Schema } from "@google/genai";
import type { z } from "zod";

export class GeminiConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GeminiConfigError";
  }
}

export class GeminiApiError extends Error {
  readonly status: number;

  constructor(message: string, status = 502) {
    super(message);
    this.name = "GeminiApiError";
    this.status = status;
  }
}

function getGeminiConfig(): { apiKey: string; model: string } {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new GeminiConfigError(
      "GEMINI_API_KEY is not configured on the server. Add it to .env.local or your Vercel environment variables.",
    );
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-3.8-flash";
  return { apiKey, model };
}

function createClient(): { ai: GoogleGenAI; model: string } {
  const { apiKey, model } = getGeminiConfig();
  return {
    ai: new GoogleGenAI({ apiKey }),
    model,
  };
}

export async function generateStructuredJson<T>(options: {
  systemInstruction: string;
  prompt: string;
  responseSchema: Schema;
  zodSchema: z.ZodType<T>;
  temperature?: number;
}): Promise<T> {
  const { ai, model } = createClient();

  try {
    const response = await ai.models.generateContent({
      model,
      contents: options.prompt,
      config: {
        systemInstruction: options.systemInstruction,
        responseMimeType: "application/json",
        responseSchema: options.responseSchema,
        temperature: options.temperature ?? 0.3,
        // Low thinking keeps latency acceptable for interactive use.
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      },
    });

    const rawText = response.text?.trim();
    if (!rawText) {
      throw new GeminiApiError(
        "Gemini returned an empty response. Please try again.",
        502,
      );
    }

    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawText);
    } catch {
      throw new GeminiApiError(
        "Gemini returned malformed JSON. Please try again.",
        502,
      );
    }

    const validated = options.zodSchema.safeParse(parsedJson);
    if (!validated.success) {
      throw new GeminiApiError(
        "Gemini response did not match the expected structure. Please try again.",
        502,
      );
    }

    return validated.data;
  } catch (error) {
    if (error instanceof GeminiConfigError || error instanceof GeminiApiError) {
      throw error;
    }

    const message =
      error instanceof Error ? error.message : "Unexpected Gemini API error.";
    const safeMessage = message.replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED]");
    throw new GeminiApiError(
      `Failed to generate response from Gemini: ${safeMessage}`,
      502,
    );
  }
}

export function toErrorResponse(error: unknown): Response {
  if (error instanceof GeminiConfigError) {
    return Response.json({ error: error.message }, { status: 503 });
  }
  if (error instanceof GeminiApiError) {
    return Response.json({ error: error.message }, { status: error.status });
  }
  return Response.json(
    { error: "An unexpected server error occurred. Please try again." },
    { status: 500 },
  );
}
