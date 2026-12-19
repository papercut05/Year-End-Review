import type { Sql } from "postgres";
import { describe, expect, it, vi } from "vitest";
import {
  deleteReview,
  getReviewState,
  listReviews,
  toggleInsightPrivacy,
} from "@/lib/repo/reviews";

function createMockSql(rowsByCall: unknown[][]) {
  let callIndex = 0;
  const captured: Array<{ strings: TemplateStringsArray; values: unknown[] }> =
    [];

  const sqlFn = ((strings: TemplateStringsArray, ...values: unknown[]) => {
    captured.push({ strings, values });
    const rows = rowsByCall[callIndex] ?? [];
    callIndex += 1;
    return Promise.resolve(rows);
  }) as unknown as Sql & { captured: typeof captured };

  (sqlFn as unknown as { captured: typeof captured }).captured = captured;
  return sqlFn;
}

describe("reviews repository scoping", () => {
  it("listReviews scopes query by user_id", async () => {
    const mockSql = createMockSql([
      [
        {
          id: "11111111-1111-4111-8111-111111111111",
          title: "2026 Review",
          year: 2026,
          sources_hash: null,
          created_at: "2026-12-19T00:00:00.000Z",
          updated_at: "2026-12-19T00:00:00.000Z",
        },
      ],
    ]);

    const reviews = await listReviews("user-a", mockSql);
    expect(reviews).toHaveLength(1);
    expect(reviews[0]?.title).toBe("2026 Review");
    expect(mockSql.captured[0]?.values).toEqual(["user-a"]);
  });

  it("getReviewState returns null when user does not own the review", async () => {
    const mockSql = createMockSql([[]]);
    const state = await getReviewState(
      "user-b",
      "11111111-1111-4111-8111-111111111111",
      mockSql,
    );
    expect(state).toBeNull();
    expect(mockSql.captured[0]?.values).toEqual([
      "11111111-1111-4111-8111-111111111111",
      "user-b",
    ]);
  });

  it("deleteReview returns false when review belongs to another user", async () => {
    const mockSql = createMockSql([[]]);
    const deleted = await deleteReview(
      "user-b",
      "11111111-1111-4111-8111-111111111111",
      mockSql,
    );
    expect(deleted).toBe(false);
    expect(mockSql.captured[0]?.values).toEqual([
      "11111111-1111-4111-8111-111111111111",
      "user-b",
    ]);
  });

  it("toggleInsightPrivacy returns null when insight is not owned", async () => {
    const mockSql = createMockSql([[]]);
    const updated = await toggleInsightPrivacy(
      "user-b",
      "11111111-1111-4111-8111-111111111111",
      "ins-1",
      true,
      mockSql,
    );
    expect(updated).toBeNull();
  });
});

describe("review route auth and 404 scoping", () => {
  it("GET /api/reviews/[id] returns 401 when signed out and 404 when not owned", async () => {
    vi.resetModules();

    vi.doMock("@/lib/auth/current-user", () => ({
      requireUser: vi.fn().mockResolvedValueOnce({
        ok: false,
        response: Response.json({ error: "Please sign in." }, { status: 401 }),
      }),
    }));
    vi.doMock("@/lib/repo/reviews", () => ({
      getReviewState: vi.fn().mockResolvedValue(null),
      deleteReview: vi.fn().mockResolvedValue(false),
    }));

    const route = await import("@/app/api/reviews/[id]/route");
    const res401 = await route.GET(new Request("http://localhost/api/reviews/1"), {
      params: Promise.resolve({
        id: "11111111-1111-4111-8111-111111111111",
      }),
    });
    expect(res401.status).toBe(401);

    vi.resetModules();
    vi.doMock("@/lib/auth/current-user", () => ({
      requireUser: vi.fn().mockResolvedValue({
        ok: true,
        user: { id: "user-b", email: "b@example.com", name: null },
      }),
    }));
    vi.doMock("@/lib/repo/reviews", () => ({
      getReviewState: vi.fn().mockResolvedValue(null),
      deleteReview: vi.fn().mockResolvedValue(false),
    }));

    const routeAuthed = await import("@/app/api/reviews/[id]/route");
    const res404 = await routeAuthed.GET(
      new Request("http://localhost/api/reviews/1"),
      {
        params: Promise.resolve({
          id: "11111111-1111-4111-8111-111111111111",
        }),
      },
    );
    expect(res404.status).toBe(404);
  });
});
