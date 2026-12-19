import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Insight, SourceItem } from "@/lib/types";

// Route handlers are tested with their dependencies mocked: auth, the database
// repo, the rate limiter and Gemini. This checks the HTTP contract (status
// codes, validation, ownership) and that privacy is enforced before the model call.
const mocks = vi.hoisted(() => ({
  requireUser: vi.fn(),
  getReviewState: vi.fn(),
  saveInsights: vi.fn(),
  saveStory: vi.fn(),
  savePlan: vi.fn(),
  checkAndRecordAiUsage: vi.fn(),
  generateStructuredJson: vi.fn(),
}));

vi.mock("@/lib/auth/current-user", () => ({ requireUser: mocks.requireUser }));
vi.mock("@/lib/repo/reviews", () => ({
  getReviewState: mocks.getReviewState,
  saveInsights: mocks.saveInsights,
  saveStory: mocks.saveStory,
  savePlan: mocks.savePlan,
}));
vi.mock("@/lib/rate-limit", () => ({
  checkAndRecordAiUsage: mocks.checkAndRecordAiUsage,
}));
vi.mock("@/lib/gemini", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/gemini")>();
  return { ...actual, generateStructuredJson: mocks.generateStructuredJson };
});

const { POST: analyze } = await import("@/app/api/analyze/route");
const { POST: story } = await import("@/app/api/story/route");
const { POST: plan } = await import("@/app/api/plan/route");

const USER = { id: "11111111-1111-4111-8111-111111111111", email: "u@example.com" };
const REVIEW_ID = "22222222-2222-4222-8222-222222222222";
const PRIVATE_LINE = "SECRET-THERAPY-NOTE: talked about my divorce";

const publicSource: SourceItem = {
  id: "s1",
  name: "journal.md",
  content: "Jan: exhausted. Jun: started running and felt great.",
  isPrivate: false,
  kind: "file",
  sizeBytes: 52,
  addedAt: "2026-01-01T00:00:00.000Z",
};
const privateSource: SourceItem = {
  id: "s2",
  name: "therapy.md",
  content: PRIVATE_LINE,
  isPrivate: true,
  kind: "file",
  sizeBytes: PRIVATE_LINE.length,
  addedAt: "2026-01-01T00:00:00.000Z",
};

function insight(overrides: Partial<Insight>): Insight {
  return {
    id: "ins-1",
    type: "pattern",
    title: "Running lifted energy",
    explanation: "Energy rose after June.",
    evidence: [{ sourceName: "journal.md", quote: "Jun: started running" }],
    confidence: "high",
    months: ["Jun"],
    isPrivate: false,
    ...overrides,
  } as Insight;
}

function post(body: unknown): Request {
  return new Request("http://localhost/api/x", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  mocks.requireUser.mockResolvedValue({ ok: true, user: USER });
  mocks.checkAndRecordAiUsage.mockResolvedValue({ ok: true, remaining: 19 });
  mocks.saveInsights.mockResolvedValue(true);
  mocks.saveStory.mockResolvedValue(true);
  mocks.savePlan.mockResolvedValue(true);
});

describe("POST /api/analyze", () => {
  it("returns 401 when signed out, without touching the database", async () => {
    mocks.requireUser.mockResolvedValue({
      ok: false,
      response: Response.json({ error: "Please sign in." }, { status: 401 }),
    });
    const res = await analyze(post({ reviewId: REVIEW_ID }));
    expect(res.status).toBe(401);
    expect(mocks.getReviewState).not.toHaveBeenCalled();
  });

  it("returns 400 for malformed JSON and for a non-UUID review id", async () => {
    expect((await analyze(post("{not json"))).status).toBe(400);
    expect((await analyze(post({ reviewId: "../../etc" }))).status).toBe(400);
    expect(mocks.generateStructuredJson).not.toHaveBeenCalled();
  });

  it("returns 404 for a review the user does not own", async () => {
    mocks.getReviewState.mockResolvedValue(null);
    const res = await analyze(post({ reviewId: REVIEW_ID }));
    expect(res.status).toBe(404);
    expect(mocks.getReviewState).toHaveBeenCalledWith(USER.id, REVIEW_ID);
    expect(mocks.generateStructuredJson).not.toHaveBeenCalled();
  });

  it("returns 429 and skips Gemini when the user is rate limited", async () => {
    mocks.getReviewState.mockResolvedValue({ sources: [publicSource], insights: [] });
    mocks.checkAndRecordAiUsage.mockResolvedValue({
      ok: false,
      response: Response.json({ error: "Too many requests" }, { status: 429 }),
    });
    const res = await analyze(post({ reviewId: REVIEW_ID }));
    expect(res.status).toBe(429);
    expect(mocks.generateStructuredJson).not.toHaveBeenCalled();
  });

  it("analyzes, saves the insights with a source hash and returns them", async () => {
    const insights = [insight({})];
    mocks.getReviewState.mockResolvedValue({ sources: [publicSource], insights: [] });
    mocks.generateStructuredJson.mockResolvedValue({ insights });

    const res = await analyze(post({ reviewId: REVIEW_ID }));
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.insights).toEqual(insights);
    expect(data.sourcesHash).toMatch(/^[0-9a-f]{64}$/);
    expect(mocks.saveInsights).toHaveBeenCalledWith(
      USER.id,
      REVIEW_ID,
      insights,
      data.sourcesHash,
    );
  });

  it("returns a 502 error message (not a crash) when Gemini fails", async () => {
    const { GeminiApiError } = await import("@/lib/gemini");
    mocks.getReviewState.mockResolvedValue({ sources: [publicSource], insights: [] });
    mocks.generateStructuredJson.mockRejectedValue(new GeminiApiError("Model overloaded", 502));
    const res = await analyze(post({ reviewId: REVIEW_ID }));
    expect(res.status).toBe(502);
    expect((await res.json()).error).toBe("Model overloaded");
    expect(mocks.saveInsights).not.toHaveBeenCalled();
  });
});

describe("POST /api/story privacy", () => {
  it("never sends private sources or private-only insights to Gemini", async () => {
    mocks.getReviewState.mockResolvedValue({
      sources: [publicSource, privateSource],
      insights: [
        insight({ id: "ins-public" }),
        insight({
          id: "ins-private-evidence",
          title: "Divorce stress",
          evidence: [{ sourceName: "therapy.md", quote: PRIVATE_LINE }],
        }),
        insight({ id: "ins-marked-private", title: "Marked private", isPrivate: true }),
      ],
    });
    mocks.generateStructuredJson.mockResolvedValue({
      title: "My year",
      subtitle: "A year of running",
      body: "I started running.",
    });

    const res = await story(post({ reviewId: REVIEW_ID, tone: "candid" }));
    expect(res.status).toBe(200);

    const prompt: string = mocks.generateStructuredJson.mock.calls[0][0].prompt;
    expect(prompt).toContain("Jun: started running");
    expect(prompt).not.toContain("SECRET-THERAPY-NOTE");
    expect(prompt).not.toContain("Divorce stress");
    expect(prompt).not.toContain("Marked private");

    const data = await res.json();
    expect(data.story.redactedSourcesCount).toBe(1);
  });

  it("refuses with 400 when everything is private", async () => {
    mocks.getReviewState.mockResolvedValue({
      sources: [privateSource],
      insights: [insight({ isPrivate: true })],
    });
    const res = await story(post({ reviewId: REVIEW_ID }));
    expect(res.status).toBe(400);
    expect(mocks.generateStructuredJson).not.toHaveBeenCalled();
  });
});

describe("POST /api/plan", () => {
  it("returns 404 for another user's review", async () => {
    mocks.getReviewState.mockResolvedValue(null);
    const res = await plan(post({ reviewId: REVIEW_ID }));
    expect(res.status).toBe(404);
    expect(mocks.savePlan).not.toHaveBeenCalled();
  });
});
