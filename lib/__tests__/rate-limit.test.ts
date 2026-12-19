import type { Sql } from "postgres";
import { describe, expect, it } from "vitest";
import {
  AI_RATE_LIMIT_MAX,
  checkAndRecordAiUsage,
} from "@/lib/rate-limit";

function createRateLimitMockSql(initialCount: number) {
  let count = initialCount;
  const inserts: unknown[][] = [];

  const sqlFn = ((strings: TemplateStringsArray, ...values: unknown[]) => {
    const query = strings.join(" ").toLowerCase();
    if (query.includes("with recent") && query.includes("insert into usage_events")) {
      const max = values[values.length - 1] as number;
      const current = count;
      let inserted = 0;
      if (current < max) {
        inserts.push(values.slice(0, 2));
        count += 1;
        inserted = 1;
      }
      return Promise.resolve([{ count: current, inserted }]);
    }
    return Promise.resolve([]);
  }) as unknown as Sql;

  return { sqlFn, inserts };
}

describe("checkAndRecordAiUsage", () => {
  it("allows calls below the limit and records usage", async () => {
    const { sqlFn, inserts } = createRateLimitMockSql(0);

    const first = await checkAndRecordAiUsage("user-1", sqlFn);
    expect(first.ok).toBe(true);
    if (first.ok) {
      expect(first.remaining).toBe(AI_RATE_LIMIT_MAX - 1);
    }
    expect(inserts).toHaveLength(1);
    expect(inserts[0]).toEqual(["user:user-1", "ai_call"]);
  });

  it("allows the last call in the window and returns 429 on the next", async () => {
    const { sqlFn, inserts } = createRateLimitMockSql(AI_RATE_LIMIT_MAX - 1);

    const twentieth = await checkAndRecordAiUsage("user-1", sqlFn);
    expect(twentieth.ok).toBe(true);
    if (twentieth.ok) {
      expect(twentieth.remaining).toBe(0);
    }

    const twentyFirst = await checkAndRecordAiUsage("user-1", sqlFn);
    expect(twentyFirst.ok).toBe(false);
    if (!twentyFirst.ok) {
      expect(twentyFirst.response.status).toBe(429);
      const body = (await twentyFirst.response.json()) as { error: string };
      expect(body.error).toContain(`${AI_RATE_LIMIT_MAX} AI requests per 10 minutes`);
    }
    expect(inserts).toHaveLength(1);
  });
});
