import { describe, expect, it } from "vitest";
import {
  analyzeRequestSchema,
  chatRequestSchema,
  createReviewSchema,
  formatZodError,
  MAX_FILE_SIZE_BYTES,
  MAX_QUESTION_CHARS,
  saveSourcesSchema,
  validateFileUpload,
} from "@/lib/validation";

const VALID_UUID = "11111111-1111-4111-8111-111111111111";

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
  it("rejects source content exceeding 200 KB on saveSourcesSchema", () => {
    const result = saveSourcesSchema.safeParse({
      sources: [
        {
          id: "s1",
          name: "Too Big",
          content: "a".repeat(MAX_FILE_SIZE_BYTES + 1),
          isPrivate: false,
        },
      ],
    });
    expect(result.success).toBe(false);
    if (!result.success) {
      expect(formatZodError(result.error)).toContain("200 KB");
    }
  });

  it("requires a valid UUID reviewId on analyzeRequestSchema", () => {
    expect(analyzeRequestSchema.safeParse({ reviewId: "not-a-uuid" }).success).toBe(
      false,
    );
    expect(analyzeRequestSchema.safeParse({ reviewId: VALID_UUID }).success).toBe(
      true,
    );
  });

  it("rejects overly long chat questions", () => {
    const result = chatRequestSchema.safeParse({
      reviewId: VALID_UUID,
      question: "q".repeat(MAX_QUESTION_CHARS + 1),
    });
    expect(result.success).toBe(false);
  });

  it("validates review title and year on createReviewSchema", () => {
    expect(
      createReviewSchema.safeParse({ title: "", year: 2026 }).success,
    ).toBe(false);
    expect(
      createReviewSchema.safeParse({ title: "My 2026", year: 2026 }).success,
    ).toBe(true);
  });
});
