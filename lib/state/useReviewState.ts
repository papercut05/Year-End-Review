"use client";

import { useCallback, useEffect, useReducer, useRef, useState } from "react";
import { createSampleSources } from "@/lib/sample-data";
import { hashSources } from "@/lib/sources-hash";
import { MAX_CHAT_HISTORY } from "@/lib/validation";
import {
  clearState,
  EMPTY_PERSISTED_STATE,
  loadState,
  saveState,
  type ReviewPersistedState,
} from "@/lib/store";
import type {
  ChallengeResponse,
  ChatMessage,
  Insight,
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
  | { type: "SET_CHAT_SUMMARY"; summary: string; newlySummarized: number }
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
        chatSummarizedCount: state.chatSummarizedCount + action.newlySummarized,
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
  const timeoutId = window.setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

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
      throw new Error(
        "Request timed out after 90 seconds. Please try again.",
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timeoutId);
  }
}

const SAVE_DEBOUNCE_MS = 500;

export function useReviewState() {
  const [state, dispatch] = useReducer(reviewReducer, EMPTY_PERSISTED_STATE);
  const [isHydrated, setIsHydrated] = useState(false);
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

  useEffect(() => {
    let active = true;
    loadState().then((loaded) => {
      if (!active) return;
      skipNextSaveRef.current = true;
      dispatch({ type: "HYDRATE", payload: loaded });
      setIsHydrated(true);
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isHydrated) return;
    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    const timer = window.setTimeout(() => {
      saveState(state).then((result) => {
        if (!result.ok) {
          setStorageWarning(result.error);
        } else {
          setStorageWarning(null);
        }
      });
    }, SAVE_DEBOUNCE_MS);

    return () => window.clearTimeout(timer);
  }, [state, isHydrated]);

  const addSource = useCallback((source: SourceItem) => {
    dispatch({ type: "ADD_SOURCE", source });
  }, []);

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
    dispatch({ type: "LOAD_SAMPLE_DATA", sources: createSampleSources() });
  }, []);

  const resetAll = useCallback(() => {
    setAnalyzeError(null);
    setChatError(null);
    setPlanError(null);
    setStoryError(null);
    setStorageWarning(null);
    dispatch({ type: "RESET_ALL" });
    void clearState();
  }, []);

  const analyze = useCallback(
    async (force = false) => {
      setAnalyzeError(null);
      setAnalyzeNotice(null);
      setIsAnalyzing(true);
      setAnalyzeProgress("1/3 · Hashing and checking source cache...");

      let stepTimer1: number | undefined;
      let stepTimer2: number | undefined;

      try {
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

        const data = await postJson<{ insights: Insight[] }>("/api/analyze", {
          sources: state.sources,
        });
        dispatch({
          type: "SET_INSIGHTS",
          insights: data.insights,
          sourcesHash,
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
    [state.sources, state.insights.length, state.lastAnalyzedHash],
  );

  const toggleInsightPrivate = useCallback((id: string) => {
    dispatch({ type: "TOGGLE_INSIGHT_PRIVATE", id });
  }, []);

  const challengeInsight = useCallback(
    async (
      insight: Insight,
      objection: string,
    ): Promise<ChallengeResponse> => {
      const data = await postJson<ChallengeResponse>("/api/challenge", {
        sources: state.sources,
        insight,
        objection,
      });
      dispatch({ type: "REPLACE_INSIGHT", insight: data.insight });
      return data;
    },
    [state.sources],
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
        const data = await postJson<{
          answer: string;
          citations: { sourceName: string; quote: string }[];
          summary?: string;
          newlySummarized?: number;
        }>("/api/chat", {
          sources: state.sources,
          insights: state.insights,
          // Only messages not yet covered by the running summary are sent.
          history: state.chatMessages
            .slice(state.chatSummarizedCount)
            .slice(-MAX_CHAT_HISTORY),
          summary: state.chatSummary,
          question,
        });

        if (typeof data.summary === "string") {
          dispatch({
            type: "SET_CHAT_SUMMARY",
            summary: data.summary,
            newlySummarized: data.newlySummarized ?? 0,
          });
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
    [
      state.sources,
      state.insights,
      state.chatMessages,
      state.chatSummary,
      state.chatSummarizedCount,
    ],
  );

  const generatePlan = useCallback(async () => {
    setPlanError(null);
    setIsGeneratingPlan(true);
    try {
      const data = await postJson<{ plan: YearPlan }>("/api/plan", {
        insights: state.insights,
      });
      dispatch({ type: "SET_PLAN", plan: data.plan });
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : "Failed to generate plan.",
      );
    } finally {
      setIsGeneratingPlan(false);
    }
  }, [state.insights]);

  const generateStory = useCallback(
    async (tone: "reflective" | "candid" | "celebratory") => {
      setStoryError(null);
      setIsGeneratingStory(true);
      try {
        const data = await postJson<{ story: StoryResult }>("/api/story", {
          sources: state.sources,
          insights: state.insights,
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
    [state.sources, state.insights],
  );

  return {
    state,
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
