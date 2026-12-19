"use client";

import { useCallback, useState, type Dispatch } from "react";
import { postJson } from "@/lib/api-client";
import { hashSources } from "@/lib/sources-hash";
import { toggleInsightPrivacyInStore, type ReviewPersistedState } from "@/lib/store";
import type { ChallengeResponse, Insight, SourceItem } from "@/lib/types";
import type { ReviewAction } from "./reviewReducer";

interface UseAnalysisOptions {
  state: ReviewPersistedState;
  dispatch: Dispatch<ReviewAction>;
  activeReviewId: string | null;
  ensureActiveReview: () => Promise<string>;
  flushPendingSourceSave: (reviewId: string, sources: SourceItem[]) => Promise<void>;
  onStorageWarning: (message: string) => void;
}

export function useAnalysis({
  state,
  dispatch,
  activeReviewId,
  ensureActiveReview,
  flushPendingSourceSave,
  onStorageWarning,
}: UseAnalysisOptions) {
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeProgress, setAnalyzeProgress] = useState<string | null>(null);
  const [analyzeNotice, setAnalyzeNotice] = useState<string | null>(null);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const clearAnalysisState = useCallback(() => {
    setAnalyzeError(null);
    setAnalyzeNotice(null);
  }, []);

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
      dispatch,
    ],
  );

  const toggleInsightPrivate = useCallback(
    (id: string) => {
      dispatch({ type: "TOGGLE_INSIGHT_PRIVATE", id });
      if (!activeReviewId) return;
      void toggleInsightPrivacyInStore(activeReviewId, id).catch((err) => {
        onStorageWarning(
          err instanceof Error
            ? err.message
            : "Failed to save insight privacy setting.",
        );
      });
    },
    [activeReviewId, dispatch, onStorageWarning],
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
    [ensureActiveReview, flushPendingSourceSave, state.sources, dispatch],
  );

  return {
    isAnalyzing,
    analyzeProgress,
    analyzeNotice,
    dismissAnalyzeNotice: () => setAnalyzeNotice(null),
    analyzeError,
    dismissAnalyzeError: () => setAnalyzeError(null),
    clearAnalysisState,
    analyze,
    toggleInsightPrivate,
    challengeInsight,
  };
}
