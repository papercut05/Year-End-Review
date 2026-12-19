import { Type, type Schema } from "@google/genai";
import { z } from "zod";
import {
  buildChatContext,
  DEFAULT_CHAT_BUDGET_CHARS,
} from "./context-budget";
import { preprocessSourceForPrompt } from "./preprocess";
import type { ChatMessage, Insight, SourceItem } from "./types";
import { evidenceSchema, insightSchema } from "./validation";

/**
 * Neutralises text that imitates our source delimiters, so an uploaded file cannot
 * "close" its own block and smuggle instructions outside it (prompt injection).
 */
export function escapeSourceText(text: string): string {
  return text.replace(/-{3,}\s*(END\s+)?SOURCE/gi, "- - SOURCE");
}

/**
 * Deterministic for a given review, and always placed first in the user prompt, so the
 * system instruction + sources form a stable prefix that Gemini's implicit caching can reuse
 * across chat turns. Keep anything that changes per request (insights, history, question) after it.
 */
function formatSourcesBlock(sources: SourceItem[]): string {
  return sources
    .map((s, index) => {
      const name = escapeSourceText(s.name).replace(/"/g, "'");
      return `--- SOURCE ${index + 1}: "${name}" ---\n${escapeSourceText(preprocessSourceForPrompt(s))}\n--- END SOURCE "${name}" ---`;
    })
    .join("\n\n");
}

function formatInsightsBlock(insights: Insight[]): string {
  if (insights.length === 0) {
    return "No insights generated yet.";
  }
  return insights
    .map(
      (ins) =>
        `[${ins.id}] (${ins.type} | confidence: ${ins.confidence} | months: ${ins.months.join(", ") || "unspecified"})\nTitle: ${ins.title}\nExplanation: ${ins.explanation}\nEvidence: ${ins.evidence
          .map((e) => `"${e.quote}" — ${e.sourceName}`)
          .join(" | ")}`,
    )
    .join("\n\n");
}

// ---------------------------------------------------------------------------
// 1. ANALYZE
// ---------------------------------------------------------------------------

export const ANALYZE_SYSTEM_PROMPT = `You are a careful, honest Year-in-Review Analyst.
Your job is to surface meaningful patterns, turning points, and blind spots from the user's personal records.

Strict grounding rules:
1. Every insight MUST quote specific, verbatim (or near-verbatim) evidence from the provided sources, including the exact sourceName.
2. NEVER invent facts, dates, expenses, events, or quotes that are not present in the sources.
3. If the evidence for an insight is thin, ambiguous, or comes from only one brief mention, set confidence to "low" and state plainly in the explanation that the evidence is thin.
4. Aim for 4 to 8 high-signal insights covering a mix of "pattern", "turning_point", and "blind_spot" where supported by the data.
5. Keep insight IDs short and unique (e.g., "ins-1", "ins-2").
6. Use standard month names (e.g., "Jan", "Feb", ..., "Dec") in months[] when months are identifiable.`;

export function buildAnalyzePrompt(sources: SourceItem[]): string {
  return `Analyze the following sources from the user's year and return structured insights.\n\n${formatSourcesBlock(sources)}`;
}

const evidenceItemSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    sourceName: { type: Type.STRING },
    quote: { type: Type.STRING },
  },
  required: ["sourceName", "quote"],
};

const insightItemResponseSchema: Schema = {
  type: Type.OBJECT,
  properties: {
    id: { type: Type.STRING },
    type: {
      type: Type.STRING,
      enum: ["pattern", "turning_point", "blind_spot"],
    },
    title: { type: Type.STRING },
    explanation: { type: Type.STRING },
    evidence: {
      type: Type.ARRAY,
      items: evidenceItemSchema,
    },
    confidence: {
      type: Type.STRING,
      enum: ["high", "medium", "low"],
    },
    months: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: [
    "id",
    "type",
    "title",
    "explanation",
    "evidence",
    "confidence",
    "months",
  ],
};

export const ANALYZE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    insights: {
      type: Type.ARRAY,
      items: insightItemResponseSchema,
    },
  },
  required: ["insights"],
};

export const analyzeOutputZodSchema = z.object({
  insights: z.array(insightSchema).min(1).max(20),
});

// ---------------------------------------------------------------------------
// 2. ASK (CHAT)
// ---------------------------------------------------------------------------

export const CHAT_SYSTEM_PROMPT = `You are a grounded Year-in-Review Analyst answering questions about the user's year.

Strict grounding rules:
1. Answer using ONLY the provided sources and current insights.
2. Cite specific evidence (sourceName and exact quote) in the citations array whenever you make a claim.
3. If the provided data does NOT support an answer, or only partially answers the question, admit that plainly and clearly instead of guessing or extrapolating.
4. Never invent facts, motives, or numbers.`;

export function buildChatPrompt(
  sources: SourceItem[],
  insights: Insight[],
  history: ChatMessage[],
  question: string,
  earlierSummary?: string,
): string {
  const budgeted = buildChatContext(
    history,
    DEFAULT_CHAT_BUDGET_CHARS,
    earlierSummary,
  );

  const recentLines =
    budgeted.messages.length === 0
      ? "None"
      : budgeted.messages
          .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
          .join("\n");

  const historyText = budgeted.summaryText
    ? `${budgeted.summaryText}\n\n${recentLines}`
    : recentLines;

  return `SOURCES:\n${formatSourcesBlock(sources)}\n\nCURRENT INSIGHTS:\n${formatInsightsBlock(insights)}\n\nRECENT CONVERSATION:\n${historyText}\n\nUSER QUESTION:\n${question}`;
}

export const CHAT_SUMMARY_SYSTEM_PROMPT = `Summarize the earlier conversation turns into a concise, factual recap of at most 120 words. Capture only the key questions asked, conclusions reached, and evidence cited. Never invent facts.`;

export function buildChatSummaryPrompt(
  previousSummary: string,
  droppedMessages: ChatMessage[],
): string {
  const turns = droppedMessages
    .map((m) => `${m.role.toUpperCase()}: ${m.content}`)
    .join("\n");
  return `PREVIOUS SUMMARY:\n${previousSummary || "None"}\n\nNEWLY DROPPED TURNS:\n${turns}\n\nWrite an updated summary in 120 words or fewer.`;
}

export const CHAT_SUMMARY_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
  },
  required: ["summary"],
};

export const chatSummaryOutputZodSchema = z.object({
  summary: z.string().trim().min(1).max(1_200),
});

export const CHAT_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    answer: { type: Type.STRING },
    citations: {
      type: Type.ARRAY,
      items: evidenceItemSchema,
    },
  },
  required: ["answer", "citations"],
};

export const chatOutputZodSchema = z.object({
  answer: z.string().trim().min(1),
  citations: z.array(evidenceSchema).max(10),
});

// ---------------------------------------------------------------------------
// 3. CHALLENGE
// ---------------------------------------------------------------------------

export const CHALLENGE_SYSTEM_PROMPT = `You are a rigorous, fair Year-in-Review Analyst re-evaluating an insight after the user challenged it.

Rules:
1. Re-examine the insight against BOTH the raw sources and the user's objection.
2. If the user's objection reveals a flaw, missing nuance, overstatement, or alternative explanation supported by the sources, set resolution to "revised" and return a revised insight (keep the same id).
3. If the raw evidence still supports the original insight, set resolution to "upheld" and explain clearly why it stands, citing specific quotes.
4. Never invent evidence. If revising makes the evidence thinner, lower the confidence accordingly.`;

export function buildChallengePrompt(
  sources: SourceItem[],
  insight: Insight,
  objection: string,
): string {
  return `SOURCES:\n${formatSourcesBlock(sources)}\n\nCHALLENGED INSIGHT:\n${formatInsightsBlock([insight])}\n\nUSER OBJECTION:\n${objection}`;
}

export const CHALLENGE_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    resolution: {
      type: Type.STRING,
      enum: ["revised", "upheld"],
    },
    rationale: { type: Type.STRING },
    insight: insightItemResponseSchema,
  },
  required: ["resolution", "rationale", "insight"],
};

export const challengeOutputZodSchema = z.object({
  resolution: z.enum(["revised", "upheld"]),
  rationale: z.string().trim().min(1),
  insight: insightSchema,
});

// ---------------------------------------------------------------------------
// 4. PLAN
// ---------------------------------------------------------------------------

export const PLAN_SYSTEM_PROMPT = `You are a pragmatic Year-Ahead Strategist.
Turn the user's final Year-in-Review insights into a realistic, grounded plan for the year ahead.

Rules:
1. Create 1 to 5 realistic goals: usually 3 to 5, but fewer when there are few insights. Never pad with goals the evidence doesn't support.
2. Every goal MUST include a clear reason directly linked to one of the provided insights (using its exact id and title).
3. Include concrete, realistic quarterly milestones (Q1, Q2, Q3, Q4).
4. Include a small, low-friction firstStep the user can take this week.
5. Avoid generic platitudes; tailor each goal to the specific insights.`;

export function buildPlanPrompt(insights: Insight[]): string {
  return `Create a realistic year-ahead plan (1 to 5 goals, fewer if the insights are few) based on these final insights:\n\n${formatInsightsBlock(insights)}`;
}

export const PLAN_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    summary: { type: Type.STRING },
    goals: {
      type: Type.ARRAY,
      items: {
        type: Type.OBJECT,
        properties: {
          id: { type: Type.STRING },
          title: { type: Type.STRING },
          reason: { type: Type.STRING },
          linkedInsightId: { type: Type.STRING },
          linkedInsightTitle: { type: Type.STRING },
          quarterlyMilestones: {
            type: Type.OBJECT,
            properties: {
              q1: { type: Type.STRING },
              q2: { type: Type.STRING },
              q3: { type: Type.STRING },
              q4: { type: Type.STRING },
            },
            required: ["q1", "q2", "q3", "q4"],
          },
          firstStep: { type: Type.STRING },
        },
        required: [
          "id",
          "title",
          "reason",
          "linkedInsightId",
          "linkedInsightTitle",
          "quarterlyMilestones",
          "firstStep",
        ],
      },
    },
  },
  required: ["summary", "goals"],
};

export const planOutputZodSchema = z.object({
  summary: z.string().trim().min(1),
  goals: z
    .array(
      z.object({
        id: z.string().trim().min(1),
        title: z.string().trim().min(1),
        reason: z.string().trim().min(1),
        linkedInsightId: z.string().trim().min(1),
        linkedInsightTitle: z.string().trim().min(1),
        quarterlyMilestones: z.object({
          q1: z.string().trim().min(1),
          q2: z.string().trim().min(1),
          q3: z.string().trim().min(1),
          q4: z.string().trim().min(1),
        }),
        firstStep: z.string().trim().min(1),
      }),
    )
    .min(1)
    .max(5),
});

// ---------------------------------------------------------------------------
// 5. STORY
// ---------------------------------------------------------------------------

export const STORY_SYSTEM_PROMPT = `You are a thoughtful editorial writer crafting a shareable Year-in-Review story.

Rules:
1. Base the story ONLY on the public sources and public insights provided in this prompt.
2. Never invent events, metrics, or quotes.
3. Write in an engaging, human, shareable first-person or second-person narrative (choose first-person "I" / "my" so the user can share it directly).
4. Include a crisp title, a one-line subtitle, a 3 to 5 paragraph narrative, and 3 to 5 concise highlights.`;

export function buildStoryPrompt(
  publicSources: SourceItem[],
  publicInsights: Insight[],
  tone: "reflective" | "candid" | "celebratory" = "reflective",
): string {
  return `TONE: ${tone}\n\nPUBLIC SOURCES:\n${formatSourcesBlock(publicSources)}\n\nPUBLIC INSIGHTS:\n${formatInsightsBlock(publicInsights)}`;
}

export const STORY_RESPONSE_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    title: { type: Type.STRING },
    subtitle: { type: Type.STRING },
    narrative: { type: Type.STRING },
    highlights: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
    },
  },
  required: ["title", "subtitle", "narrative", "highlights"],
};

export const storyOutputZodSchema = z.object({
  title: z.string().trim().min(1),
  subtitle: z.string().trim().min(1),
  narrative: z.string().trim().min(1),
  highlights: z.array(z.string().trim().min(1)).min(1).max(6),
});
