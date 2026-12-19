import { beforeEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

const generateContent = vi.hoisted(() => vi.fn());

vi.mock("@google/genai", () => ({
  GoogleGenAI: class {
    models = { generateContent };
  },
  ThinkingLevel: { LOW: "LOW" },
}));

const { generateStructuredJson, GeminiApiError, GeminiConfigError } = await import(
  "@/lib/gemini"
);

const options = {
  systemInstruction: "sys",
  prompt: "prompt",
  responseSchema: {},
  zodSchema: z.object({ answer: z.string().min(1) }),
};

beforeEach(() => {
  generateContent.mockReset();
  vi.spyOn(console, "warn").mockImplementation(() => {});
  process.env.GEMINI_API_KEY = "test-key";
  process.env.GEMINI_MODEL = "primary-model";
  process.env.GEMINI_FALLBACK_MODEL = "fallback-model";
});

describe("generateStructuredJson", () => {
  it("returns schema-validated output from the primary model", async () => {
    generateContent.mockResolvedValue({ text: '{"answer":"ok"}' });
    await expect(generateStructuredJson(options)).resolves.toEqual({ answer: "ok" });
    expect(generateContent).toHaveBeenCalledTimes(1);
    expect(generateContent.mock.calls[0][0].model).toBe("primary-model");
    expect(generateContent.mock.calls[0][0].config.abortSignal).toBeInstanceOf(AbortSignal);
  });

  it("retries on the fallback model when the primary times out", async () => {
    generateContent
      .mockRejectedValueOnce(new DOMException("The operation timed out.", "TimeoutError"))
      .mockResolvedValueOnce({ text: '{"answer":"from fallback"}' });

    await expect(generateStructuredJson(options)).resolves.toEqual({ answer: "from fallback" });
    expect(generateContent.mock.calls[1][0].model).toBe("fallback-model");
  });

  it("retries on the fallback when the primary returns invalid structure", async () => {
    generateContent
      .mockResolvedValueOnce({ text: '{"wrong":"shape"}' })
      .mockResolvedValueOnce({ text: '{"answer":"fixed"}' });
    await expect(generateStructuredJson(options)).resolves.toEqual({ answer: "fixed" });
  });

  it("throws a GeminiApiError with the API key redacted when both models fail", async () => {
    generateContent.mockRejectedValue(new Error("bad request for key AIzaSyA1234567890abcdefghijklmnop"));
    const error = await generateStructuredJson(options).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(GeminiApiError);
    expect((error as Error).message).toContain("[REDACTED]");
    expect((error as Error).message).not.toContain("AIzaSy");
  });

  it("does not call the API at all when the key is missing", async () => {
    delete process.env.GEMINI_API_KEY;
    await expect(generateStructuredJson(options)).rejects.toBeInstanceOf(GeminiConfigError);
    expect(generateContent).not.toHaveBeenCalled();
  });
});
