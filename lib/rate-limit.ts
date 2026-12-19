import type { Sql } from "postgres";
import { getDb } from "@/lib/db";

export const AI_RATE_LIMIT_MAX = 60;
export const AI_RATE_LIMIT_WINDOW_MINUTES = 10;
export const AI_RATE_LIMIT_KIND = "ai_call";

function userSubject(userId: string): string {
  return `user:${userId}`;
}

export type RateLimitResult =
  | { ok: true; remaining: number }
  | { ok: false; response: Response };

/**
 * Enforces 60 Gemini calls per user per 10 minutes via `usage_events`.
 * The 61st call in the window returns 429 with a friendly message.
 */
export async function checkAndRecordAiUsage(
  userId: string,
  db: Sql = getDb(),
): Promise<RateLimitResult> {
  const subject = userSubject(userId);
  // One round trip: count the window and record this call only if it is under the cap.
  const rows = await db<{ count: number; inserted: number }[]>`
    with recent as (
      select count(*)::int as count
      from usage_events
      where subject = ${subject}
        and kind = ${AI_RATE_LIMIT_KIND}
        and created_at > now() - make_interval(mins => ${AI_RATE_LIMIT_WINDOW_MINUTES})
    ), ins as (
      insert into usage_events (subject, kind)
      select ${subject}, ${AI_RATE_LIMIT_KIND} from recent where recent.count < ${AI_RATE_LIMIT_MAX}
      returning 1
    )
    select (select count from recent) as count, (select count(*)::int from ins) as inserted
  `;

  const count = Number(rows[0]?.count ?? 0);
  if (count >= AI_RATE_LIMIT_MAX) {
    return {
      ok: false,
      response: Response.json(
        {
          error: `You've reached the limit of ${AI_RATE_LIMIT_MAX} AI requests per ${AI_RATE_LIMIT_WINDOW_MINUTES} minutes. Please wait a few minutes and try again.`,
        },
        {
          status: 429,
          headers: { "Retry-After": String(AI_RATE_LIMIT_WINDOW_MINUTES * 60) },
        },
      ),
    };
  }

  return {
    ok: true,
    remaining: Math.max(0, AI_RATE_LIMIT_MAX - count - 1),
  };
}
