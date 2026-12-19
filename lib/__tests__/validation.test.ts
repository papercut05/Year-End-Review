import { describe, expect, it } from "vitest";
import {
  analyzeRequestSchema,
  chatRequestSchema,
  formatZodError,
  MAX_FILE_SIZE_BYTES,
  MAX_QUESTION_CHARS,
  MAX_SOURCE_CHARS,
  planRequestSchema,
  validateFileUpload,
} from "@/lib/validation";

describe("validateFileUpload", () => {
  it("accepts allowed file extensions within size limit", () => {
    expect(validateFileUpload({ name: "journal.md", size: 1024 })).toEqual({
      ok: true,
    });
    expect(validateFileUpload({ name: "expenses.csv", size: 2048 })).toEqual({
      ok: true,
    });
    expect(validateFileUpload({ name: "events.ics", size: 512 })).toEqual({
      ok: true,
    });
    expect(validateFileUpload({ name: "notes.TXT", size: 100 })).toEqual({
      ok: true,
    });
  });

  it("rejects unsupported extensions, empty files, and oversized files", () => {
    const badExt = validateFileUpload({ name: "archive.zip", size: 100 });
    expect(badExt.ok).toBe(false);

    const empty = validateFileUpload({ name: "empty.txt", size: 0 });
    expect(empty.ok).toBe(false);

    const tooBig = validateFileUpload({
      name: "huge.csv",
      size: MAX_FILE_SIZE_BYTES + 1,
    });
    expect(tooBig.ok).toBe(false);
  });
});

describe("request Zod schemas", () => {
  it("rejects empty sources array on analyzeRequestSchema", () => {
    const result = analyzeRequestSchema.safeParse({ sources: [] });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(formatZodError(result.error)).toContain("at least one source");
    }
  });

  it("rejects source content exceeding MAX_SOURCE_CHARS", () => {
    const result = analyzeRequestSchema.safeParse({
      sources: [
        {
          id: "s1",
          name: "Too Long",
          content: "a".repeat(MAX_SOURCE_CHARS + 1),
          isPrivate: false,
        },
      ],
    });
    expect(result.success).toBe(false);
  });

  it("rejects overly long chat questions", () => {
    const result = chatRequestSchema.safeParse({
      sources: [
        { id: "s1", name: "Notes", content: "Some text", isPrivate: false },
      ],
      insights: [],
      history: [],
      question: "q".repeat(MAX_QUESTION_CHARS + 1),
    });
    expect(result.success).toBe(false);
  });

  it("requires at least one insight for planRequestSchema", () => {
    const result = planRequestSchema.safeParse({ insights: [] });
    expect(result.success).toBe(false);
  });
});
