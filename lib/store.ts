import type {
  ChatMessage,
  Insight,
  SourceItem,
  StoryResult,
  YearPlan,
} from "./types";

export const STORAGE_KEY = "year-in-review-analyst:v1";

export interface ReviewPersistedState {
  sources: SourceItem[];
  insights: Insight[];
  chatMessages: ChatMessage[];
  chatSummary: string;
  /** How many leading chatMessages are already folded into chatSummary. */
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

export type SaveStateResult =
  | { ok: true }
  | { ok: false; quotaExceeded: boolean; error: string };

export async function loadState(): Promise<ReviewPersistedState> {
  if (typeof window === "undefined") {
    return EMPTY_PERSISTED_STATE;
  }

  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return EMPTY_PERSISTED_STATE;
    }

    const parsed = JSON.parse(raw) as Partial<ReviewPersistedState>;
    return {
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      insights: Array.isArray(parsed.insights) ? parsed.insights : [],
      chatMessages: Array.isArray(parsed.chatMessages)
        ? parsed.chatMessages
        : [],
      chatSummary: typeof parsed.chatSummary === "string" ? parsed.chatSummary : "",
      chatSummarizedCount:
        typeof parsed.chatSummarizedCount === "number" ? parsed.chatSummarizedCount : 0,
      plan: parsed.plan ?? null,
      story: parsed.story ?? null,
      lastAnalyzedHash:
        typeof parsed.lastAnalyzedHash === "string"
          ? parsed.lastAnalyzedHash
          : null,
    };
  } catch {
    return EMPTY_PERSISTED_STATE;
  }
}

export async function saveState(
  state: ReviewPersistedState,
): Promise<SaveStateResult> {
  if (typeof window === "undefined") {
    return { ok: true };
  }

  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    return { ok: true };
  } catch (err) {
    const isQuotaExceeded =
      err instanceof DOMException &&
      (err.name === "QuotaExceededError" ||
        err.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
        err.code === 22);

    if (isQuotaExceeded) {
      return {
        ok: false,
        quotaExceeded: true,
        error:
          "Browser storage is full (QuotaExceededError). Remove a large source or reset the workspace so your latest changes can be saved.",
      };
    }

    return {
      ok: false,
      quotaExceeded: false,
      error: "Could not save your workspace to browser storage.",
    };
  }
}

export async function clearState(): Promise<void> {
  if (typeof window === "undefined") {
    return;
  }

  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors
  }
}
