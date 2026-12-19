import crypto from "node:crypto";
import type { Sql } from "postgres";
import { getDb } from "@/lib/db";
import type { ReviewPersistedState } from "@/lib/store";
import type {
  ChatMessage,
  EvidenceItem,
  Insight,
  ReviewSummary,
  SourceItem,
  StoryResult,
  YearPlan,
} from "@/lib/types";
import { isValidShareSlug } from "@/lib/validation";

type DbSourceKind = "paste" | "txt" | "md" | "csv" | "ics";

function toDbSourceKind(source: SourceItem): DbSourceKind {
  if (source.kind === "paste") return "paste";
  const lower = source.name.trim().toLowerCase();
  if (lower.endsWith(".md")) return "md";
  if (lower.endsWith(".csv")) return "csv";
  if (lower.endsWith(".ics")) return "ics";
  return "txt";
}

function encodeMessageContent(msg: ChatMessage): string {
  if (msg.citations && msg.citations.length > 0) {
    return JSON.stringify({ text: msg.content, citations: msg.citations });
  }
  return msg.content;
}

function decodeMessageContent(raw: string): {
  content: string;
  citations?: EvidenceItem[];
} {
  if (raw.startsWith("{")) {
    try {
      const parsed = JSON.parse(raw) as {
        text?: unknown;
        citations?: unknown;
      };
      if (typeof parsed.text === "string") {
        return {
          content: parsed.text,
          citations: Array.isArray(parsed.citations)
            ? (parsed.citations as EvidenceItem[])
            : undefined,
        };
      }
    } catch {
      // Plain text fallback
    }
  }
  return { content: raw };
}

function encodeStoryBody(story: StoryResult): string {
  return JSON.stringify({
    subtitle: story.subtitle,
    narrative: story.narrative,
    highlights: story.highlights,
    redactedSourcesCount: story.redactedSourcesCount,
    redactedInsightsCount: story.redactedInsightsCount,
  });
}

function decodeStoryBody(
  title: string,
  rawBody: string,
  shareSlug?: string | null,
): StoryResult {
  if (rawBody.startsWith("{")) {
    try {
      const parsed = JSON.parse(rawBody) as Partial<StoryResult>;
      if (typeof parsed.narrative === "string") {
        return {
          title,
          subtitle: parsed.subtitle ?? "",
          narrative: parsed.narrative,
          highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
          redactedSourcesCount: parsed.redactedSourcesCount ?? 0,
          redactedInsightsCount: parsed.redactedInsightsCount ?? 0,
          shareSlug: shareSlug ?? null,
        };
      }
    } catch {
      // Plain text fallback
    }
  }
  return {
    title,
    subtitle: "",
    narrative: rawBody,
    highlights: [],
    redactedSourcesCount: 0,
    redactedInsightsCount: 0,
    shareSlug: shareSlug ?? null,
  };
}

function toReviewSummary(row: Record<string, unknown>): ReviewSummary {
  return {
    id: String(row.id),
    title: String(row.title),
    year: Number(row.year),
    sourcesHash:
      typeof row.sources_hash === "string" ? row.sources_hash : null,
    createdAt: new Date(String(row.created_at)).toISOString(),
    updatedAt: new Date(String(row.updated_at)).toISOString(),
  };
}

async function verifyReviewOwner(
  sql: Sql,
  userId: string,
  reviewId: string,
): Promise<boolean> {
  const rows = await sql`
    select id from reviews
    where id = ${reviewId} and user_id = ${userId}
    limit 1
  `;
  return rows.length > 0;
}

export async function listReviews(
  userId: string,
  db: Sql = getDb(),
): Promise<ReviewSummary[]> {
  const rows = await db`
    select id, title, year, sources_hash, created_at, updated_at
    from reviews
    where user_id = ${userId}
    order by updated_at desc, created_at desc
  `;
  return rows.map((row) => toReviewSummary(row as Record<string, unknown>));
}

export async function createReview(
  userId: string,
  input: { title: string; year: number },
  db: Sql = getDb(),
): Promise<ReviewSummary> {
  const rows = await db`
    insert into reviews (user_id, title, year)
    values (${userId}, ${input.title}, ${input.year})
    returning id, title, year, sources_hash, created_at, updated_at
  `;
  return toReviewSummary(rows[0] as Record<string, unknown>);
}

export async function getReviewState(
  userId: string,
  reviewId: string,
  db: Sql = getDb(),
): Promise<(ReviewPersistedState & { summarizedCount: number }) | null> {
  const reviewRows = await db`
    select id, sources_hash
    from reviews
    where id = ${reviewId} and user_id = ${userId}
    limit 1
  `;
  if (reviewRows.length === 0) {
    return null;
  }

  const sourcesHash =
    typeof reviewRows[0].sources_hash === "string"
      ? reviewRows[0].sources_hash
      : null;

  const [sourceRows, insightRows, messageRows, summaryRows, planRows, storyRows] =
    await Promise.all([
      db`
        select s.id, s.name, s.kind, s.content, s.is_private, s.created_at
        from sources s
        join reviews r on r.id = s.review_id
        where s.review_id = ${reviewId} and r.user_id = ${userId}
        order by s.created_at asc
      `,
      db`
        select i.payload, i.is_private
        from insights i
        join reviews r on r.id = i.review_id
        where i.review_id = ${reviewId} and r.user_id = ${userId}
        order by i.position asc
      `,
      db`
        select m.id, m.role, m.content, m.created_at
        from messages m
        join reviews r on r.id = m.review_id
        where m.review_id = ${reviewId} and r.user_id = ${userId}
        order by m.created_at asc
      `,
      db`
        select cs.summary, cs.summarized_count
        from chat_summaries cs
        join reviews r on r.id = cs.review_id
        where cs.review_id = ${reviewId} and r.user_id = ${userId}
        limit 1
      `,
      db`
        select p.payload
        from plans p
        join reviews r on r.id = p.review_id
        where p.review_id = ${reviewId} and r.user_id = ${userId}
        limit 1
      `,
      db`
        select st.title, st.body, st.share_slug
        from stories st
        join reviews r on r.id = st.review_id
        where st.review_id = ${reviewId} and r.user_id = ${userId}
        order by st.created_at desc
        limit 1
      `,
    ]);

  const sources: SourceItem[] = sourceRows.map((row) => {
    const content = String(row.content);
    const kindStr = String(row.kind);
    return {
      id: String(row.id),
      name: String(row.name),
      content,
      isPrivate: Boolean(row.is_private),
      kind: kindStr === "paste" ? "paste" : "file",
      sizeBytes: new TextEncoder().encode(content).length,
      addedAt: new Date(String(row.created_at)).toISOString(),
    };
  });

  const insights: Insight[] = insightRows.map((row) => {
    const payload =
      typeof row.payload === "string"
        ? (JSON.parse(row.payload) as Insight)
        : (row.payload as Insight);
    return {
      ...payload,
      isPrivate: Boolean(row.is_private),
    };
  });

  const chatMessages: ChatMessage[] = messageRows.map((row) => {
    const decoded = decodeMessageContent(String(row.content));
    return {
      id: String(row.id),
      role: row.role === "assistant" ? "assistant" : "user",
      content: decoded.content,
      citations: decoded.citations,
      createdAt: new Date(String(row.created_at)).toISOString(),
    };
  });

  const chatSummary =
    summaryRows.length > 0 ? String(summaryRows[0].summary) : "";
  const summarizedCount =
    summaryRows.length > 0 ? Number(summaryRows[0].summarized_count ?? 0) : 0;

  const plan: YearPlan | null =
    planRows.length > 0
      ? typeof planRows[0].payload === "string"
        ? (JSON.parse(planRows[0].payload) as YearPlan)
        : (planRows[0].payload as YearPlan)
      : null;

  const story: StoryResult | null =
    storyRows.length > 0
      ? decodeStoryBody(
          String(storyRows[0].title),
          String(storyRows[0].body),
          typeof storyRows[0].share_slug === "string"
            ? storyRows[0].share_slug
            : null,
        )
      : null;

  return {
    sources,
    insights,
    chatMessages,
    chatSummary,
    chatSummarizedCount: summarizedCount,
    summarizedCount,
    plan,
    story,
    lastAnalyzedHash: sourcesHash,
  };
}

export async function saveSources(
  userId: string,
  reviewId: string,
  sources: SourceItem[],
  db: Sql = getDb(),
): Promise<boolean> {
  return db.begin(async (tx) => {
    const q = tx as unknown as Sql;
    const owned = await verifyReviewOwner(q, userId, reviewId);
    if (!owned) return false;

    await q`
      delete from sources
      where review_id = ${reviewId}
        and review_id in (select id from reviews where user_id = ${userId})
    `;

    // One round-trip for all rows instead of one insert per source.
    if (sources.length > 0) {
      const rows = sources.map((source) => ({
        name: source.name,
        kind: toDbSourceKind(source),
        content: source.content,
        is_private: source.isPrivate,
      }));
      await q`
        insert into sources (review_id, name, kind, content, is_private)
        select ${reviewId}::uuid, x.name, x.kind, x.content, x.is_private
        from jsonb_to_recordset(${JSON.stringify(rows)}::text::jsonb)
          as x(name text, kind text, content text, is_private boolean)
      `;
    }

    await q`
      update reviews
      set updated_at = now()
      where id = ${reviewId} and user_id = ${userId}
    `;
    return true;
  });
}

export async function saveInsights(
  userId: string,
  reviewId: string,
  insights: Insight[],
  sourcesHash: string | null,
  db: Sql = getDb(),
): Promise<boolean> {
  return db.begin(async (tx) => {
    const q = tx as unknown as Sql;
    const owned = await verifyReviewOwner(q, userId, reviewId);
    if (!owned) return false;

    await q`
      delete from insights
      where review_id = ${reviewId}
        and review_id in (select id from reviews where user_id = ${userId})
    `;

    // One round-trip for all rows instead of one insert per insight.
    if (insights.length > 0) {
      const rows = insights.map((insight, position) => ({
        payload: insight,
        is_private: Boolean(insight.isPrivate),
        position,
      }));
      await q`
        insert into insights (review_id, payload, is_private, position)
        select ${reviewId}::uuid, x.payload, x.is_private, x.position
        from jsonb_to_recordset(${JSON.stringify(rows)}::text::jsonb)
          as x(payload jsonb, is_private boolean, position int)
      `;
    }

    await q`
      update reviews
      set sources_hash = ${sourcesHash}, updated_at = now()
      where id = ${reviewId} and user_id = ${userId}
    `;
    return true;
  });
}

export async function toggleInsightPrivacy(
  userId: string,
  reviewId: string,
  insightId: string,
  isPrivate?: boolean,
  db: Sql = getDb(),
): Promise<Insight | null> {
  const rows = await db`
    select i.id, i.payload, i.is_private
    from insights i
    join reviews r on r.id = i.review_id
    where i.review_id = ${reviewId}
      and r.user_id = ${userId}
      and (i.payload->>'id' = ${insightId} or i.id::text = ${insightId})
    limit 1
  `;

  if (rows.length === 0) {
    return null;
  }

  const row = rows[0];
  const payload =
    typeof row.payload === "string"
      ? (JSON.parse(row.payload) as Insight)
      : (row.payload as Insight);
  const nextPrivate =
    typeof isPrivate === "boolean" ? isPrivate : !Boolean(row.is_private);
  const nextPayload: Insight = { ...payload, isPrivate: nextPrivate };

  await db`
    update insights i
    set is_private = ${nextPrivate},
        payload = ${JSON.stringify(nextPayload)}::text::jsonb
    from reviews r
    where i.id = ${String(row.id)}
      and i.review_id = r.id
      and r.user_id = ${userId}
  `;

  return nextPayload;
}

export async function replaceInsight(
  userId: string,
  reviewId: string,
  insight: Insight,
  db: Sql = getDb(),
): Promise<boolean> {
  const rows = await db`
    update insights i
    set payload = ${JSON.stringify(insight)}::text::jsonb,
        is_private = ${Boolean(insight.isPrivate)}
    from reviews r
    where i.review_id = ${reviewId}
      and i.review_id = r.id
      and r.user_id = ${userId}
      and (i.payload->>'id' = ${insight.id} or i.id::text = ${insight.id})
    returning i.id
  `;
  return rows.length > 0;
}

export async function appendMessages(
  userId: string,
  reviewId: string,
  messages: ChatMessage[],
  db: Sql = getDb(),
): Promise<boolean> {
  return db.begin(async (tx) => {
    const q = tx as unknown as Sql;
    const owned = await verifyReviewOwner(q, userId, reviewId);
    if (!owned) return false;

    if (messages.length > 0) {
      const rows = messages.map((msg) => ({
        role: msg.role,
        content: encodeMessageContent(msg),
      }));
      // with ordinality keeps insertion order for created_at ties.
      await q`
        insert into messages (review_id, role, content, created_at)
        select ${reviewId}::uuid, x.role, x.content, now() + (x.ord * interval '1 microsecond')
        from rows from (
          jsonb_to_recordset(${JSON.stringify(rows)}::text::jsonb) as (role text, content text)
        ) with ordinality as x(role, content, ord)
      `;
    }

    await q`
      update reviews
      set updated_at = now()
      where id = ${reviewId} and user_id = ${userId}
    `;
    return true;
  });
}

export async function saveChatSummary(
  userId: string,
  reviewId: string,
  summary: string,
  summarizedCount: number,
  db: Sql = getDb(),
): Promise<boolean> {
  const owned = await verifyReviewOwner(db, userId, reviewId);
  if (!owned) return false;

  await db`
    insert into chat_summaries (review_id, summary, summarized_count, updated_at)
    values (${reviewId}, ${summary}, ${summarizedCount}, now())
    on conflict (review_id)
    do update set
      summary = excluded.summary,
      summarized_count = excluded.summarized_count,
      updated_at = now()
  `;
  return true;
}

export async function savePlan(
  userId: string,
  reviewId: string,
  plan: YearPlan,
  db: Sql = getDb(),
): Promise<boolean> {
  const owned = await verifyReviewOwner(db, userId, reviewId);
  if (!owned) return false;

  await db`
    insert into plans (review_id, payload, updated_at)
    values (${reviewId}, ${JSON.stringify(plan)}::text::jsonb, now())
    on conflict (review_id)
    do update set
      payload = excluded.payload,
      updated_at = now()
  `;
  return true;
}

export async function saveStory(
  userId: string,
  reviewId: string,
  story: StoryResult,
  tone: string,
  db: Sql = getDb(),
): Promise<boolean> {
  const owned = await verifyReviewOwner(db, userId, reviewId);
  if (!owned) return false;

  await db`
    insert into stories (review_id, title, body, tone)
    values (${reviewId}, ${story.title}, ${encodeStoryBody(story)}, ${tone})
  `;
  return true;
}

export async function deleteReview(
  userId: string,
  reviewId: string,
  db: Sql = getDb(),
): Promise<boolean> {
  const rows = await db`
    delete from reviews
    where id = ${reviewId} and user_id = ${userId}
    returning id
  `;
  return rows.length > 0;
}

export async function publishStory(
  userId: string,
  reviewId: string,
  db: Sql = getDb(),
): Promise<string | null> {
  const latestRows = await db`
    select st.id
    from stories st
    join reviews r on r.id = st.review_id
    where st.review_id = ${reviewId} and r.user_id = ${userId}
    order by st.created_at desc
    limit 1
  `;

  if (latestRows.length === 0) {
    return null;
  }

  const storyId = String(latestRows[0].id);
  const slug = crypto.randomBytes(16).toString("base64url");

  const updated = await db`
    update stories st
    set share_slug = ${slug}
    from reviews r
    where st.id = ${storyId}
      and st.review_id = r.id
      and r.user_id = ${userId}
    returning st.share_slug
  `;

  return updated.length > 0 ? String(updated[0].share_slug) : null;
}

export async function unpublishStory(
  userId: string,
  reviewId: string,
  db: Sql = getDb(),
): Promise<boolean> {
  const owned = await verifyReviewOwner(db, userId, reviewId);
  if (!owned) return false;

  await db`
    update stories st
    set share_slug = null
    from reviews r
    where st.review_id = ${reviewId}
      and st.review_id = r.id
      and r.user_id = ${userId}
  `;
  return true;
}

export interface PublishedStoryView {
  title: string;
  subtitle: string;
  body: string;
  highlights: string[];
  createdAt: string;
}

export async function getPublishedStory(
  slug: string,
  db: Sql = getDb(),
): Promise<PublishedStoryView | null> {
  if (!isValidShareSlug(slug)) {
    return null;
  }

  const rows = await db`
    select title, body, created_at
    from stories
    where share_slug = ${slug}
    limit 1
  `;

  if (rows.length === 0) {
    return null;
  }

  const decoded = decodeStoryBody(
    String(rows[0].title),
    String(rows[0].body),
    slug,
  );

  return {
    title: decoded.title,
    subtitle: decoded.subtitle,
    body: decoded.narrative,
    highlights: decoded.highlights,
    createdAt: new Date(String(rows[0].created_at)).toISOString(),
  };
}
