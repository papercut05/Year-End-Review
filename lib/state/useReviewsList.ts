"use client";

import { useCallback, useEffect, useState, type Dispatch, type MutableRefObject } from "react";
import {
  createReview as createReviewInStore,
  deleteReview as deleteReviewInStore,
  getLastReviewId,
  listReviews,
  loadState,
  setLastReviewId,
} from "@/lib/store";
import type { ReviewSummary } from "@/lib/types";
import type { ReviewAction } from "./reviewReducer";

interface UseReviewsListOptions {
  dispatch: Dispatch<ReviewAction>;
  skipNextSaveRef: MutableRefObject<boolean>;
  onBeforeOpen?: () => void;
}

export function useReviewsList({
  dispatch,
  skipNextSaveRef,
  onBeforeOpen,
}: UseReviewsListOptions) {
  const [reviews, setReviews] = useState<ReviewSummary[]>([]);
  const [activeReviewId, setActiveReviewId] = useState<string | null>(null);
  const [isLoadingReviews, setIsLoadingReviews] = useState(true);
  const [reviewsError, setReviewsError] = useState<string | null>(null);

  const openReview = useCallback(
    async (reviewId: string) => {
      setReviewsError(null);
      onBeforeOpen?.();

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
    },
    [dispatch, skipNextSaveRef, onBeforeOpen],
  );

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
    [dispatch, skipNextSaveRef],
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
    [reviews, activeReviewId, openReview, dispatch, skipNextSaveRef],
  );

  const ensureActiveReview = useCallback(async (): Promise<string> => {
    if (activeReviewId) return activeReviewId;
    const created = await createReview({
      title: "My 2026 Review",
      year: new Date().getFullYear(),
    });
    return created.id;
  }, [activeReviewId, createReview]);

  return {
    reviews,
    activeReviewId,
    isLoadingReviews,
    reviewsError,
    setReviewsError,
    dismissReviewsError: () => setReviewsError(null),
    openReview,
    createReview,
    deleteReview,
    ensureActiveReview,
  };
}
