import type {
  ChatMessage,
  Insight,
  ReviewSummary,
  SourceItem,
  StoryResult,
  YearPlan,
} from "./types";

const LAST_REVIEW_ID_KEY = "year-in-review-analyst:lastReviewId";

export interface ReviewPersistedState {
  sources: SourceItem[];
  insights: Insight[];
  chatMessages: ChatMessage[];
  chatSummary: string;
  chatSummarizedCount: number;
  plan: YearPlan | null;
  story: StoryResult | null;
  lastAnalyzedHash: string | null;
}

export const EMPTY_PERSISTED_STATE: ReviewPersistedState = {
  sources: [],
  insights: [],
  chatMessages: [],
  chatSummary: "",
  chatSummarizedCount: 0,
  plan: null,
  story: null,
  lastAnalyzedHash: null,
};

export type SaveStateResult = { ok: true } | { ok: false; error: string };

async function apiJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init?.headers ?? {}),
    },
  });

  const data = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;

  if (!response.ok) {
    throw new Error(
      data?.error || `Request failed with status ${response.status}.`,
    );
  }

  if (!data) {
    throw new Error("Received an empty response from the server.");
  }

  return data;
}

export function getLastReviewId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(LAST_REVIEW_ID_KEY);
  } catch {
    return null;
  }
}

export function setLastReviewId(reviewId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (reviewId) {
      window.localStorage.setItem(LAST_REVIEW_ID_KEY, reviewId);
    } else {
      window.localStorage.removeItem(LAST_REVIEW_ID_KEY);
    }
  } catch {
    // Ignore localStorage preference errors
  }
}

export async function listReviews(): Promise<ReviewSummary[]> {
  const data = await apiJson<{ reviews: ReviewSummary[] }>("/api/reviews", {
    method: "GET",
  });
  return data.reviews;
}

export async function createReview(input: {
  title: string;
  year: number;
}): Promise<ReviewSummary> {
  const data = await apiJson<{ review: ReviewSummary }>("/api/reviews", {
    method: "POST",
    body: JSON.stringify(input),
  });
  return data.review;
}

export async function deleteReview(reviewId: string): Promise<void> {
  await apiJson<{ ok: boolean }>(
    `/api/reviews/${encodeURIComponent(reviewId)}`,
    { method: "DELETE" },
  );
}

export async function loadState(
  reviewId?: string | null,
): Promise<ReviewPersistedState> {
  const targetId = reviewId ?? getLastReviewId();
  if (!targetId) {
    return EMPTY_PERSISTED_STATE;
  }

  const data = await apiJson<{ state: ReviewPersistedState }>(
    `/api/reviews/${encodeURIComponent(targetId)}`,
    { method: "GET" },
  );
  return data.state;
}

export async function saveState(
  state: ReviewPersistedState,
  reviewId?: string | null,
): Promise<SaveStateResult> {
  const targetId = reviewId ?? getLastReviewId();
  if (!targetId) {
    return { ok: true };
  }

  try {
    await apiJson<{ ok: boolean }>(
      `/api/reviews/${encodeURIComponent(targetId)}/sources`,
      {
        method: "PUT",
        body: JSON.stringify({ sources: state.sources }),
      },
    );
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Could not save your sources to the server.",
    };
  }
}

export async function toggleInsightPrivacyInStore(
  reviewId: string,
  insightId: string,
  isPrivate?: boolean,
): Promise<Insight> {
  const data = await apiJson<{ insight: Insight }>(
    `/api/reviews/${encodeURIComponent(reviewId)}/insights/${encodeURIComponent(insightId)}`,
    {
      method: "PATCH",
      body: JSON.stringify({ isPrivate }),
    },
  );
  return data.insight;
}

export async function clearState(reviewId?: string | null): Promise<void> {
  const targetId = reviewId ?? getLastReviewId();
  if (!targetId) return;
  await saveState({ ...EMPTY_PERSISTED_STATE, sources: [] }, targetId);
}
