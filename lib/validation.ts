import { z } from "zod";

export const MAX_FILE_SIZE_BYTES = 200 * 1024; // 200 KB per file
export const MAX_SOURCE_CHARS = 50_000; // 50k chars per source
export const MAX_SOURCES = 20;
export const MAX_TOTAL_CHARS = 250_000; // 250k chars across all sources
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
    .max(120, "Source name must be 120 characters or fewer"),
  content: z
    .string()
    .trim()
    .min(1, "Source content cannot be empty")
    .max(
      MAX_SOURCE_CHARS,
      `Source content must be ${MAX_SOURCE_CHARS.toLocaleString()} characters or fewer`,
    ),
  isPrivate: z.boolean(),
  kind: z.enum(["paste", "file"]).optional(),
  sizeBytes: z.number().nonnegative().optional(),
  addedAt: z.string().optional(),
});

export const sourcesArraySchema = z
  .array(sourceSchema)
  .min(1, "Please add at least one source before continuing.")
  .max(MAX_SOURCES, `You can analyze up to ${MAX_SOURCES} sources at a time.`)
  .refine(
    (sources) =>
      sources.reduce((sum, item) => sum + item.content.length, 0) <=
      MAX_TOTAL_CHARS,
    {
      message: `Combined source length exceeds ${MAX_TOTAL_CHARS.toLocaleString()} characters. Please trim or remove a source.`,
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

export const analyzeRequestSchema = z.object({
  sources: sourcesArraySchema,
});

export const chatMessageSchema = z.object({
  id: z.string().trim().min(1).max(100),
  role: z.enum(["user", "assistant"]),
  content: z.string().trim().min(1).max(4_000),
  citations: z.array(evidenceSchema).optional(),
  createdAt: z.string().optional(),
});

export const chatRequestSchema = z.object({
  sources: sourcesArraySchema,
  insights: insightsArraySchema,
  history: z.array(chatMessageSchema).max(MAX_CHAT_HISTORY).default([]),
  summary: z.string().trim().max(2_000).optional(),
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
  sources: sourcesArraySchema,
  insight: insightSchema,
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
  insights: insightsArraySchema.refine((items) => items.length > 0, {
    message: "Generate at least one insight before creating a plan.",
  }),
});

export const storyRequestSchema = z.object({
  sources: z.array(sourceSchema).max(MAX_SOURCES),
  insights: insightsArraySchema,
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
