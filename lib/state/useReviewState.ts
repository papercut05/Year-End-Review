"use client";

import { useCallback, useEffect, useReducer, useRef } from "react";
import { EMPTY_PERSISTED_STATE } from "@/lib/store";
import { reviewReducer } from "./reviewReducer";
import { useAnalysis } from "./useAnalysis";
import { useConversation } from "./useConversation";
import { useOutputs } from "./useOutputs";
import { useReviewsList } from "./useReviewsList";
import { useSources } from "./useSources";

export function useReviewState() {
  const [state, dispatch] = useReducer(reviewReducer, EMPTY_PERSISTED_STATE);
  const skipNextSaveRef = useRef(true);
  const resetErrorsRef = useRef<() => void>(() => {});

  const handleBeforeOpen = useCallback(() => {
    resetErrorsRef.current();
  }, []);

  const reviewsList = useReviewsList({
    dispatch,
    skipNextSaveRef,
    onBeforeOpen: handleBeforeOpen,
  });

  const sourcesHook = useSources({
    state,
    dispatch,
    activeReviewId: reviewsList.activeReviewId,
    ensureActiveReview: reviewsList.ensureActiveReview,
    skipNextSaveRef,
    onResetErrors: handleBeforeOpen,
    onSampleError: reviewsList.setReviewsError,
  });

  const analysis = useAnalysis({
    state,
    dispatch,
    activeReviewId: reviewsList.activeReviewId,
    ensureActiveReview: reviewsList.ensureActiveReview,
    flushPendingSourceSave: sourcesHook.flushPendingSourceSave,
    onStorageWarning: sourcesHook.setStorageWarning,
  });

  const conversation = useConversation({
    state,
    dispatch,
    ensureActiveReview: reviewsList.ensureActiveReview,
    flushPendingSourceSave: sourcesHook.flushPendingSourceSave,
  });

  const outputs = useOutputs({
    state,
    dispatch,
    ensureActiveReview: reviewsList.ensureActiveReview,
    flushPendingSourceSave: sourcesHook.flushPendingSourceSave,
  });

  useEffect(() => {
    resetErrorsRef.current = () => {
      analysis.clearAnalysisState();
      conversation.clearChatError();
      outputs.clearOutputErrors();
      sourcesHook.setStorageWarning(null);
    };
  });

  return {
    state,
    reviews: reviewsList.reviews,
    activeReviewId: reviewsList.activeReviewId,
    isLoadingReviews: reviewsList.isLoadingReviews,
    reviewsError: reviewsList.reviewsError,
    dismissReviewsError: reviewsList.dismissReviewsError,
    openReview: reviewsList.openReview,
    createReview: reviewsList.createReview,
    deleteReview: reviewsList.deleteReview,
    storageWarning: sourcesHook.storageWarning,
    dismissStorageWarning: sourcesHook.dismissStorageWarning,
    isAnalyzing: analysis.isAnalyzing,
    analyzeProgress: analysis.analyzeProgress,
    analyzeNotice: analysis.analyzeNotice,
    dismissAnalyzeNotice: analysis.dismissAnalyzeNotice,
    analyzeError: analysis.analyzeError,
    dismissAnalyzeError: analysis.dismissAnalyzeError,
    isSendingChat: conversation.isSendingChat,
    chatError: conversation.chatError,
    dismissChatError: conversation.dismissChatError,
    isGeneratingPlan: outputs.isGeneratingPlan,
    planError: outputs.planError,
    dismissPlanError: outputs.dismissPlanError,
    isGeneratingStory: outputs.isGeneratingStory,
    isSharingStory: outputs.isSharingStory,
    storyError: outputs.storyError,
    dismissStoryError: outputs.dismissStoryError,
    addSource: sourcesHook.addSource,
    toggleSourcePrivate: sourcesHook.toggleSourcePrivate,
    renameSource: sourcesHook.renameSource,
    removeSource: sourcesHook.removeSource,
    loadSampleData: sourcesHook.loadSampleData,
    resetAll: sourcesHook.resetAll,
    analyze: analysis.analyze,
    toggleInsightPrivate: analysis.toggleInsightPrivate,
    challengeInsight: analysis.challengeInsight,
    sendQuestion: conversation.sendQuestion,
    generatePlan: outputs.generatePlan,
    generateStory: outputs.generateStory,
    publishStory: outputs.publishStory,
    unpublishStory: outputs.unpublishStory,
  };
}
