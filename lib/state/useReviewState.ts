"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { createSampleSources } from "@/lib/sample-data";
import { hashSources } from "@/lib/sources-hash";
import {
  clearState,
  createReview as createReviewInStore,
  deleteReview as deleteReviewInStore,
  EMPTY_PERSISTED_STATE,
  getLastReviewId,
  listReviews,
  loadState,
  saveState,
  setLastReviewId,
  toggleInsightPrivacyInStore,
  type ReviewPersistedState,
} from "@/lib/store";
import type {
  ChallengeResponse,
  ChatMessage,
  Insight,
  ReviewSummary,
  SourceItem,
  StoryResult,
  YearPlan,
} from "@/lib/types";

export type ReviewAction =
  | { type: "HYDRATE"; payload: ReviewPersistedState }
  | { type: "ADD_SOURCE"; source: SourceItem }
  | { type: "TOGGLE_SOURCE_PRIVATE"; id: string }
  | { type: "RENAME_SOURCE"; id: string; name: string }
  | { type: "REMOVE_SOURCE"; id: string }
  | { type: "LOAD_SAMPLE_DATA"; sources: SourceItem[] }
  | { type: "RESET_ALL" }
  | { type: "SET_INSIGHTS"; insights: Insight[]; sourcesHash?: string | null }
  | { type: "TOGGLE_INSIGHT_PRIVATE"; id: string }
  | { type: "REPLACE_INSIGHT"; insight: Insight }
  | { type: "APPEND_CHAT_MESSAGE"; message: ChatMessage }
  | { type: "SET_CHAT_SUMMARY"; summary: string; newlySummarized?: number }
  | { type: "SET_PLAN"; plan: YearPlan }
  | { type: "SET_STORY"; story: StoryResult };

export function reviewReducer(
  state: ReviewPersistedState,
  action: ReviewAction,
): ReviewPersistedState {
  switch (action.type) {
    case "HYDRATE":
      return action.payload;

    case "ADD_SOURCE":
      return {
        ...state,
        sources: [...state.sources, action.source],
      };

    case "TOGGLE_SOURCE_PRIVATE":
      return {
        ...state,
        sources: state.sources.map((s) =>
          s.id === action.id ? { ...s, isPrivate: !s.isPrivate } : s,
        ),
      };

    case "RENAME_SOURCE":
      return {
        ...state,
        sources: state.sources.map((s) =>
          s.id === action.id ? { ...s, name: action.name } : s,
        ),
      };

    case "REMOVE_SOURCE":
      return {
        ...state,
        sources: state.sources.filter((s) => s.id !== action.id),
      };

    case "LOAD_SAMPLE_DATA":
      return {
        ...EMPTY_PERSISTED_STATE,
        sources: action.sources,
      };

    case "RESET_ALL":
      return EMPTY_PERSISTED_STATE;

    case "SET_INSIGHTS":
      return {
        ...state,
        insights: action.insights,
        lastAnalyzedHash:
          action.sourcesHash !== undefined
            ? action.sourcesHash
            : state.lastAnalyzedHash,
      };

    case "TOGGLE_INSIGHT_PRIVATE":
      return {
        ...state,
        insights: state.insights.map((ins) =>
          ins.id === action.id ? { ...ins, isPrivate: !ins.isPrivate } : ins,
        ),
      };

    case "REPLACE_INSIGHT":
      return {
        ...state,
        insights: state.insights.map((item) =>
          item.id === action.insight.id ? action.insight : item,
        ),
      };

    case "APPEND_CHAT_MESSAGE":
      return {
        ...state,
        chatMessages: [...state.chatMessages, action.message],
      };

    case "SET_CHAT_SUMMARY":
      return {
        ...state,
        chatSummary: action.summary,
        chatSummarizedCount:
          state.chatSummarizedCount + (action.newlySummarized ?? 0),
      };

    case "SET_PLAN":
      return {
        ...state,
        plan: action.plan,
      };

    case "SET_STORY":
      return {
        ...state,
        story: action.story,
      };

    default:
      return state;
  }
}

const FETCH_TIMEOUT_MS = 90_000;

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const controller = new AbortController();
  const timeoutId = window.setTimeout(
    () => controller.abort(),
    FETCH_TIMEOUT_MS,
  );

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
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
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error("Request timed out after 90 seconds. Please try again.");
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

const SAVE_DEBOUNCE_MS = 500;

export function useReviewState() {
  const [state, dispatch] = useReducer(reviewReducer, EMPTY_PERSISTED_STATE);
  const [reviews, setReviews] = useState<ReviewSummary[]>([]);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(null);
  const [isLoadingReviews, setIsLoadingReviews] = useState(true);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [storageWarning, setStorageWarning] = useState<string | null>(null);

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState<string | null>(null);
  const [analyzeNotice, setAnalyzeNotice] = useState<string | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);

  const skipNextSaveRef = useRef(true);
  const saveTimerRef = useRef<number | null>(null);

  const openReview = useCallback(async (reviewId: string) => {
    setReviewsError(null);
    setAnalyzeError(null);
    setAnalyzeNotice(null);
    setChatError(null);
    setPlanError(null);
    setStoryError(null);
    setStorageWarning(null);

    try {
      const loaded = await loadState(reviewId);
      skipNextSaveRef.current = true;
      setActiveReviewId(reviewId);
      setLastReviewId(reviewId);
      dispatch({ type: "HYDRATE", payload: loaded });
    } catch (err) {
      setReviewsError(
        err instanceof Error ? err.message : "Failed to load review.",
      );
    }
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const list = await listReviews();
        if (!active) return;
        setReviews(list);

        if (list.length > 0) {
          const preferred = getLastReviewId();
          const targetId =
            preferred && list.some((r) => r.id === preferred)
              ? preferred
              : list[0].id;
          await openReview(targetId);
        }
      } catch (err) {
        if (!active) return;
        setReviewsError(
          err instanceof Error ? err.message : "Failed to load your reviews.",
        );
      } finally {
        if (active) setIsLoadingReviews(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [openReview]);

  useEffect(() => {
    if (!activeReviewId) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    if (saveTimerRef.current) {
      window.clearTimeout(saveTimerRef.current);
    }

    saveTimerRef.current = window.setTimeout(() => {
      saveTimerRef.current = null;
      void saveState(state, activeReviewId).then((result) => {
        if (!result.ok) {
          setStorageWarning(result.error);
        } else {
          setStorageWarning(null);
        }
      });
    }, SAVE_DEBOUNCE_MS);

    return () => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
      }
    };
  }, [state.sources, activeReviewId, state]);

  const flushPendingSourceSave = useCallback(
    async (reviewId: string, sources: SourceItem[]) => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const result = await saveState(
        { ...state, sources },
        reviewId,
      );
      if (!result.ok) {
        throw new Error(result.error);
      }
    },
    [state],
  );

  const createReview = useCallback(
    async (input: { title: string; year: number }) => {
      setReviewsError(null);
      const created = await createReviewInStore(input);
      setReviews((prev) => [created, ...prev]);
      skipNextSaveRef.current = true;
      setActiveReviewId(created.id);
      setLastReviewId(created.id);
      dispatch({ type: "RESET_ALL" });
      return created;
    },
    [],
  );

  const deleteReview = useCallback(
    async (reviewId: string) => {
      setReviewsError(null);
      await deleteReviewInStore(reviewId);
      const remaining = reviews.filter((r) => r.id !== reviewId);
      setReviews(remaining);

      if (activeReviewId === reviewId) {
        if (remaining.length > 0) {
          await openReview(remaining[0].id);
        } else {
          skipNextSaveRef.current = true;
          setActiveReviewId(null);
          setLastReviewId(null);
          dispatch({ type: "RESET_ALL" });
        }
      }
    },
    [reviews, activeReviewId, openReview],
  );

  const ensureActiveReview = useCallback(async (): Promise<string> => {
    if (activeReviewId) return activeReviewId;
    const created = await createReview({
      title: "My 2026 Review",
      year: new Date().getFullYear(),
    });
    return created.id;
  }, [activeReviewId, createReview]);

  const addSource = useCallback(
    (source: SourceItem) => {
      void (async () => {
        if (!activeReviewId) {
          const id = await ensureActiveReview();
          const nextSources = [source];
          skipNextSaveRef.current = true;
          dispatch({ type: "ADD_SOURCE", source });
          await saveState({ ...EMPTY_PERSISTED_STATE, sources: nextSources }, id);
        } else {
          dispatch({ type: "ADD_SOURCE", source });
        }
      })();
    },
    [activeReviewId, ensureActiveReview],
  );

  const toggleSourcePrivate = useCallback((id: string) => {
    dispatch({ type: "TOGGLE_SOURCE_PRIVATE", id });
  }, []);

  const renameSource = useCallback((id: string, name: string) => {
    dispatch({ type: "RENAME_SOURCE", id, name });
  }, []);

  const removeSource = useCallback((id: string) => {
    dispatch({ type: "REMOVE_SOURCE", id });
  }, []);

  const loadSampleData = useCallback(() => {
    setAnalyzeError(null);
    setChatError(null);
    setPlanError(null);
    setStoryError(null);
    const samples = createSampleSources();

    void (async () => {
      try {
        const id = await ensureActiveReview();
        skipNextSaveRef.current = true;
        dispatch({ type: "LOAD_SAMPLE_DATA", sources: samples });
        await saveState({ ...EMPTY_PERSISTED_STATE, sources: samples }, id);
      } catch (err) {
        setReviewsError(
          err instanceof Error ? err.message : "Failed to load sample data.",
        );
      }
    })();
  }, [ensureActiveReview]);

  const resetAll = useCallback(() => {
    setAnalyzeError(null);
    setAnalyzeNotice(null);
    setChatError(null);
    setPlanError(null);
    setStoryError(null);
    setStorageWarning(null);
    skipNextSaveRef.current = true;
    dispatch({ type: "RESET_ALL" });
    if (activeReviewId) {
      void clearState(activeReviewId);
    }
  }, [activeReviewId]);

  const analyze = useCallback(
    async (force = false) => {
      setAnalyzeError(null);
      setAnalyzeNotice(null);
      setIsAnalyzing(true);
      setAnalyzeProgress("1/3 · Saving and checking source cache...");

      let stepTimer1: number | undefined;
      let stepTimer2: number | undefined;

      try {
        const reviewId = await ensureActiveReview();
        await flushPendingSourceSave(reviewId, state.sources);

        const sourcesHash = await hashSources(state.sources);
        if (
          !force &&
          state.insights.length > 0 &&
          state.lastAnalyzedHash === sourcesHash
        ) {
          setAnalyzeNotice(
            "Sources have not changed since your last analysis—reusing stored insights. Click Re-analyze to force a fresh call.",
          );
          document
            .getElementById("insights")
            ?.scrollIntoView({ behavior: "smooth" });
          return;
        }

        setAnalyzeProgress(
          "2/3 · Sending sources to Gemini for pattern extraction...",
        );
        stepTimer1 = window.setTimeout(() => {
          setAnalyzeProgress(
            "3/3 · Grounding insights and verifying evidence quotes...",
          );
        }, 2500);
        stepTimer2 = window.setTimeout(() => {
          setAnalyzeProgress(
            "3/3 · Still working—waiting for structured response...",
          );
        }, 12000);

        const data = await postJson<{
          insights: Insight[];
          sourcesHash: string;
        }>("/api/analyze", { reviewId });
        dispatch({
          type: "SET_INSIGHTS",
          insights: data.insights,
          sourcesHash: data.sourcesHash,
        });
        document
          .getElementById("insights")
          ?.scrollIntoView({ behavior: "smooth" });
      } catch (err) {
        setAnalyzeError(
          err instanceof Error ? err.message : "Failed to analyze sources.",
        );
      } finally {
        if (stepTimer1) window.clearTimeout(stepTimer1);
        if (stepTimer2) window.clearTimeout(stepTimer2);
        setAnalyzeProgress(null);
        setIsAnalyzing(false);
      }
    },
    [
      ensureActiveReview,
      flushPendingSourceSave,
      state.sources,
      state.insights.length,
      state.lastAnalyzedHash,
    ],
  );

  const toggleInsightPrivate = useCallback(
    (id: string) => {
      dispatch({ type: "TOGGLE_INSIGHT_PRIVATE", id });
      if (!activeReviewId) return;
      void toggleInsightPrivacyInStore(activeReviewId, id).catch((err) => {
        setStorageWarning(
          err instanceof Error
            ? err.message
            : "Failed to save insight privacy setting.",
        );
      });
    },
    [activeReviewId],
  );

  const challengeInsight = useCallback(
    async (
      insight: Insight,
      objection: string,
    ): Promise<ChallengeResponse> => {
      const reviewId = await ensureActiveReview();
      await flushPendingSourceSave(reviewId, state.sources);
      const data = await postJson<ChallengeResponse>("/api/challenge", {
        reviewId,
        insightId: insight.id,
        objection,
      });
      dispatch({ type: "REPLACE_INSIGHT", insight: data.insight });
      return data;
    },
    [ensureActiveReview, flushPendingSourceSave, state.sources],
  );

  const sendQuestion = useCallback(
    async (question: string) => {
      setChatError(null);
      const userMessage: ChatMessage = {
        id: `msg-${crypto.randomUUID()}`,
        role: "user",
        content: question,
        createdAt: new Date().toISOString(),
      };

      dispatch({ type: "APPEND_CHAT_MESSAGE", message: userMessage });
      setIsSendingChat(true);

      try {
        const reviewId = await ensureActiveReview();
        await flushPendingSourceSave(reviewId, state.sources);
        const data = await postJson<{
          answer: string;
          citations: { sourceName: string; quote: string }[];
          summary?: string;
        }>("/api/chat", { reviewId, question });

        if (typeof data.summary === "string") {
          dispatch({ type: "SET_CHAT_SUMMARY", summary: data.summary });
        }

        const assistantMessage: ChatMessage = {
          id: `msg-${crypto.randomUUID()}`,
          role: "assistant",
          content: data.answer,
          citations: data.citations,
          createdAt: new Date().toISOString(),
        };
        dispatch({ type: "APPEND_CHAT_MESSAGE", message: assistantMessage });
      } catch (err) {
        setChatError(
          err instanceof Error ? err.message : "Failed to answer question.",
        );
      } finally {
        setIsSendingChat(false);
      }
    },
    [ensureActiveReview, flushPendingSourceSave, state.sources],
  );

  const generatePlan = useCallback(async () => {
    setPlanError(null);
    setIsGeneratingPlan(true);
    try {
      const reviewId = await ensureActiveReview();
      const data = await postJson<{ plan: YearPlan }>("/api/plan", {
        reviewId,
      });
      dispatch({ type: "SET_PLAN", plan: data.plan });
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : "Failed to generate plan.",
      );
    } finally {
      setIsGeneratingPlan(false);
    }
  }, [ensureActiveReview]);

  const generateStory = useCallback(
    async (tone: "reflective" | "candid" | "celebratory") => {
      setStoryError(null);
      setIsGeneratingStory(true);
      try {
        const reviewId = await ensureActiveReview();
        await flushPendingSourceSave(reviewId, state.sources);
        const data = await postJson<{ story: StoryResult }>("/api/story", {
          reviewId,
          tone,
        });
        dispatch({ type: "SET_STORY", story: data.story });
      } catch (err) {
        setStoryError(
          err instanceof Error ? err.message : "Failed to generate story.",
        );
      } finally {
        setIsGeneratingStory(false);
      }
    },
    [ensureActiveReview, flushPendingSourceSave, state.sources],
  );

  return {
    state,
    reviews,
    activeReviewId,
    isLoadingReviews,
    reviewsError,
    dismissReviewsError: () => setReviewsError(null),
    openReview,
    createReview,
    deleteReview,
    storageWarning,
    dismissStorageWarning: () => setStorageWarning(null),
    isAnalyzing,
    analyzeProgress,
    analyzeNotice,
    dismissAnalyzeNotice: () => setAnalyzeNotice(null),
    analyzeError,
    dismissAnalyzeError: () => setAnalyzeError(null),
    isSendingChat,
    chatError,
    dismissChatError: () => setChatError(null),
    isGeneratingPlan,
    planError,
    dismissPlanError: () => setPlanError(null),
    isGeneratingStory,
    storyError,
    dismissStoryError: () => setStoryError(null),
    addSource,
    toggleSourcePrivate,
    renameSource,
    removeSource,
    loadSampleData,
    resetAll,
    analyze,
    toggleInsightPrivate,
    challengeInsight,
    sendQuestion,
    generatePlan,
    generateStory,
  };
}
