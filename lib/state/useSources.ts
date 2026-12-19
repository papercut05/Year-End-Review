"use client";

import { useCallback, useEffect, useRef, useState, type Dispatch, type MutableRefObject } from "react";
import { createSampleSources } from "@/lib/sample-data";
import {
  clearState,
  EMPTY_PERSISTED_STATE,
  saveState,
  type ReviewPersistedState,
} from "@/lib/store";
import type { SourceItem } from "@/lib/types";
import type { ReviewAction } from "./reviewReducer";

const SAVE_DEBOUNCE_MS = 500;

interface UseSourcesOptions {
  state: ReviewPersistedState;
  dispatch: Dispatch<ReviewAction>;
  activeReviewId: string | null;
  ensureActiveReview: () => Promise<string>;
  skipNextSaveRef: MutableRefObject<boolean>;
  onResetErrors?: () => void;
  onSampleError?: (message: string) => void;
}

export function useSources({
  state,
  dispatch,
  activeReviewId,
  ensureActiveReview,
  skipNextSaveRef,
  onResetErrors,
  onSampleError,
}: UseSourcesOptions) {
  const [storageWarning, setStorageWarning] = useState<string | null>(null);
  const saveTimerRef = useRef<number | null>(null);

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
  }, [state.sources, activeReviewId, state, skipNextSaveRef]);

  const flushPendingSourceSave = useCallback(
    async (reviewId: string, sources: SourceItem[]) => {
      if (saveTimerRef.current) {
        window.clearTimeout(saveTimerRef.current);
        saveTimerRef.current = null;
      }
      const result = await saveState({ ...state, sources }, reviewId);
      if (!result.ok) {
        throw new Error(result.error);
      }
    },
    [state],
  );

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
    [activeReviewId, ensureActiveReview, dispatch, skipNextSaveRef],
  );

  const toggleSourcePrivate = useCallback(
    (id: string) => {
      dispatch({ type: "TOGGLE_SOURCE_PRIVATE", id });
    },
    [dispatch],
  );

  const renameSource = useCallback(
    (id: string, name: string) => {
      dispatch({ type: "RENAME_SOURCE", id, name });
    },
    [dispatch],
  );

  const removeSource = useCallback(
    (id: string) => {
      dispatch({ type: "REMOVE_SOURCE", id });
    },
    [dispatch],
  );

  const loadSampleData = useCallback(() => {
    onResetErrors?.();
    const samples = createSampleSources();

    void (async () => {
      try {
        const id = await ensureActiveReview();
        skipNextSaveRef.current = true;
        dispatch({ type: "LOAD_SAMPLE_DATA", sources: samples });
        await saveState({ ...EMPTY_PERSISTED_STATE, sources: samples }, id);
      } catch (err) {
        onSampleError?.(
          err instanceof Error ? err.message : "Failed to load sample data.",
        );
      }
    })();
  }, [ensureActiveReview, dispatch, skipNextSaveRef, onResetErrors, onSampleError]);

  const resetAll = useCallback(() => {
    onResetErrors?.();
    setStorageWarning(null);
    skipNextSaveRef.current = true;
    dispatch({ type: "RESET_ALL" });
    if (activeReviewId) {
      void clearState(activeReviewId);
    }
  }, [activeReviewId, dispatch, skipNextSaveRef, onResetErrors]);

  return {
    storageWarning,
    setStorageWarning,
    dismissStorageWarning: () => setStorageWarning(null),
    flushPendingSourceSave,
    addSource,
    toggleSourcePrivate,
    renameSource,
    removeSource,
    loadSampleData,
    resetAll,
  };
}
