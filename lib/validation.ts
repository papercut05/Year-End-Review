import { z } from "zod";

export const MAX_FILE_SIZE_BYTES = 200 * 1024; // 200 KB per file
export const MAX_REVIEW_BYTES = 2 * 1024 * 1024; // 2 MB total per review
export const MAX_SOURCE_CHARS = 200_000; // bounded by 200 KB byte check below
export const MAX_SOURCES = 20;
export const MAX_TOTAL_CHARS = 2_000_000; // bounded by 2 MB byte check below
export const MAX_QUESTION_CHARS = 1_500;
export const MAX_OBJECTION_CHARS = 1_500;
export const MAX_CHAT_HISTORY = 60;
export const ALLOWED_FILE_EXTENSIONS = [".txt", ".md", ".csv", ".ics"] as const;

export function isAllowedFileExtension(fileName: string): boolean {
  const lower = fileName.trim().toLowerCase();
  return ALLOWED_FILE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

export function validateFileUpload(file: {
  name: string;
  size: number;
}): { ok: true } | { ok: false; error: string } {
  if (!isAllowedFileExtension(file.name)) {
    return {
      ok: false,
      error: `Unsupported file type for "${file.name}". Please upload .txt, .md, .csv, or .ics files.`,
    };
  }
  if (file.size <= 0) {
    return {
      ok: false,
      error: `File "${file.name}" is empty.`,
    };
  }
  if (file.size > MAX_FILE_SIZE_BYTES) {
    const maxKb = Math.round(MAX_FILE_SIZE_BYTES / 1024);
    return {
      ok: false,
      error: `File "${file.name}" exceeds the ${maxKb} KB size limit.`,
    };
  }
  return { ok: true };
}

export const sourceSchema = z.object({
  id: z.string().trim().min(1, "Source ID is required").max(100),
  name: z
    .string()
    .trim()
    .min(1, "Source name is required")
    .max(160, "Source name must be 160 characters or fewer"),
  content: z
    .string()
    .trim()
    .min(1, "Source content cannot be empty")
    .refine(
      (val) => new TextEncoder().encode(val).length <= MAX_FILE_SIZE_BYTES,
      `Source content must be ${Math.round(MAX_FILE_SIZE_BYTES / 1024)} KB or smaller.`,
    ),
  isPrivate: z.boolean(),
  kind: z.enum(["paste", "file"]).optional(),
  sizeBytes: z.number().nonnegative().optional(),
  addedAt: z.string().optional(),
});

export const sourcesArraySchema = z
  .array(sourceSchema)
  .max(MAX_SOURCES, `You can save up to ${MAX_SOURCES} sources per review.`)
  .refine(
    (sources) =>
      sources.reduce(
        (sum, item) => sum + new TextEncoder().encode(item.content).length,
        0,
      ) <= MAX_REVIEW_BYTES,
    {
      message: "Combined source size exceeds the 2 MB review limit.",
    },
  );

export const evidenceSchema = z.object({
  sourceName: z.string().trim().min(1).max(160),
  quote: z.string().trim().min(1).max(1_000),
});

export const insightSchema = z.object({
  id: z.string().trim().min(1).max(100),
  type: z.enum(["pattern", "turning_point", "blind_spot"]),
  title: z.string().trim().min(1).max(200),
  explanation: z.string().trim().min(1).max(2_500),
  evidence: z.array(evidenceSchema).min(1).max(10),
  confidence: z.enum(["high", "medium", "low"]),
  months: z.array(z.string().trim().min(1).max(30)).max(12),
  isPrivate: z.boolean().optional(),
});

export const insightsArraySchema = z.array(insightSchema).max(30);

export const uuidSchema = z.string().uuid("Invalid ID format.");

export const SHARE_SLUG_REGEX = /^[A-Za-z0-9_-]{22}$/;

export function isValidShareSlug(slug: string): boolean {
  return SHARE_SLUG_REGEX.test(slug);
}

export const createReviewSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Review title is required.")
    .max(120, "Review title must be 120 characters or fewer."),
  year: z
    .number()
    .int("Year must be a whole number.")
    .min(1900, "Year must be 1900 or later.")
    .max(2100, "Year must be 2100 or earlier."),
});

export const saveSourcesSchema = z.object({
  sources: sourcesArraySchema,
});

export const toggleInsightPrivacySchema = z.object({
  isPrivate: z.boolean().optional(),
});

export const analyzeRequestSchema = z.object({
  reviewId: uuidSchema,
});

export const chatMessageSchema = z.object({
  id: z.string().trim().min(1).max(100),
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4_000),
  citations: z.array(evidenceSchema).optional(),
  createdAt: z.string().optional(),
});

export const chatRequestSchema = z.object({
  reviewId: uuidSchema,
  question: z
    .string()
    .trim()
    .min(1, "Please enter a question.")
    .max(
      MAX_QUESTION_CHARS,
      `Question must be ${MAX_QUESTION_CHARS.toLocaleString()} characters or fewer.`,
    ),
});

export const challengeRequestSchema = z.object({
  reviewId: uuidSchema,
  insightId: z.string().trim().min(1, "Insight ID is required.").max(100),
  objection: z
    .string()
    .trim()
    .min(1, "Please explain why you are challenging this insight.")
    .max(
      MAX_OBJECTION_CHARS,
      `Objection must be ${MAX_OBJECTION_CHARS.toLocaleString()} characters or fewer.`,
    ),
});

export const planRequestSchema = z.object({
  reviewId: uuidSchema,
});

export const storyRequestSchema = z.object({
  reviewId: uuidSchema,
  tone: z.enum(["reflective", "candid", "celebratory"]).optional(),
});

export function formatZodError(error: z.ZodError): string {
  const first = error.issues[0];
  if (!first) {
    return "Invalid request payload.";
  }
  const path = first.path.length > 0 ? `${first.path.join(".")}: ` : "";
  return `${path}${first.message}`;
}
