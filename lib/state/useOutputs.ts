"use client";

import { useCallback, useState, type Dispatch } from "react";
import { postJson } from "@/lib/api-client";
import {
  publishStoryInStore,
  unpublishStoryInStore,
  type ReviewPersistedState,
} from "@/lib/store";
import type { SourceItem, StoryResult, YearPlan } from "@/lib/types";
import type { ReviewAction } from "./reviewReducer";

interface UseOutputsOptions {
  state: ReviewPersistedState;
  dispatch: Dispatch<ReviewAction>;
  ensureActiveReview: () => Promise<string>;
  flushPendingSourceSave: (reviewId: string, sources: SourceItem[]) => Promise<void>;
}

export function useOutputs({
  state,
  dispatch,
  ensureActiveReview,
  flushPendingSourceSave,
}: UseOutputsOptions) {
  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [isSharingStory, setIsSharingStory] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);

  const clearOutputErrors = useCallback(() => {
    setPlanError(null);
    setStoryError(null);
  }, []);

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
  }, [ensureActiveReview, dispatch]);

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
    [ensureActiveReview, flushPendingSourceSave, state.sources, dispatch],
  );

  const publishStory = useCallback(async () => {
    setStoryError(null);
    setIsSharingStory(true);
    try {
      const reviewId = await ensureActiveReview();
      const { slug } = await publishStoryInStore(reviewId);
      dispatch({ type: "SET_STORY_SHARE_SLUG", shareSlug: slug });
      return slug;
    } catch (err) {
      setStoryError(
        err instanceof Error ? err.message : "Failed to create share link.",
      );
      return null;
    } finally {
      setIsSharingStory(false);
    }
  }, [ensureActiveReview, dispatch]);

  const unpublishStory = useCallback(async () => {
    setStoryError(null);
    setIsSharingStory(true);
    try {
      const reviewId = await ensureActiveReview();
      await unpublishStoryInStore(reviewId);
      dispatch({ type: "SET_STORY_SHARE_SLUG", shareSlug: null });
    } catch (err) {
      setStoryError(
        err instanceof Error ? err.message : "Failed to stop sharing.",
      );
    } finally {
      setIsSharingStory(false);
    }
  }, [ensureActiveReview, dispatch]);

  return {
    isGeneratingPlan,
    planError,
    dismissPlanError: () => setPlanError(null),
    isGeneratingStory,
    isSharingStory,
    storyError,
    dismissStoryError: () => setStoryError(null),
    clearOutputErrors,
    generatePlan,
    generateStory,
    publishStory,
    unpublishStory,
  };
}
