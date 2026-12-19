"use client";

import { useReviewState } from "@/lib/state/useReviewState";
import { ChatSection } from "./ChatSection";
import { InsightsSection } from "./InsightsSection";
import { PlanSection } from "./PlanSection";
import { ReviewsBar } from "./ReviewsBar";
import { ErrorBanner, NoticeBanner } from "./StatusBanner";
import { StorySection } from "./StorySection";
import { UploadSection } from "./UploadSection";

const NAV_ITEMS = [
  { href: "#upload", label: "1. Upload" },
  { href: "#insights", label: "2. Insights" },
  { href: "#ask", label: "3. Ask" },
  { href: "#plan", label: "4. Plan" },
  { href: "#story", label: "5. Story" },
];

export function YearInReviewApp() {
  const review = useReviewState();
  const { state } = review;

  const privateSourcesCount = state.sources.filter((s) => s.isPrivate).length;
  const privateInsightsCount = state.insights.filter((i) => i.isPrivate).length;
  const hasPublicData =
    state.sources.some((s) => !s.isPrivate) ||
    state.insights.some((i) => !i.isPrivate);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-stone-50/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-stone-900">
              Year-in-Review Analyst
            </h1>
            <p className="text-xs text-stone-600">
              Evidence-first reflection · Account-synced workspace
            </p>
          </div>

          <nav aria-label="Workflow steps" className="flex flex-wrap items-center gap-1.5">
            {NAV_ITEMS.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-200/70 hover:text-stone-900"
              >
                {item.label}
              </a>
            ))}
            {state.sources.length > 0 && (
              <button
                type="button"
                onClick={review.resetAll}
                className="ml-2 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
              >
                Clear sources
              </button>
            )}
          </nav>
        </div>
      </header>

      <main
        id="main-content"
        tabIndex={-1}
        className="mx-auto max-w-5xl space-y-8 px-4 py-8 outline-none sm:px-6"
      >
        <ReviewsBar
          reviews={review.reviews}
          activeReviewId={review.activeReviewId}
          isLoading={review.isLoadingReviews}
          error={review.reviewsError}
          onDismissError={review.dismissReviewsError}
          onOpenReview={review.openReview}
          onCreateReview={review.createReview}
          onDeleteReview={review.deleteReview}
        />

        {review.storageWarning && (
          <ErrorBanner message={review.storageWarning} onDismiss={review.dismissStorageWarning} />
        )}
        {review.analyzeError && (
          <ErrorBanner
            message={review.analyzeError}
            onRetry={() => void review.analyze(true)}
            onDismiss={review.dismissAnalyzeError}
          />
        )}
        {review.analyzeNotice && (
          <NoticeBanner message={review.analyzeNotice} onDismiss={review.dismissAnalyzeNotice} />
        )}

        <UploadSection
          sources={state.sources}
          onAddSource={review.addSource}
          onTogglePrivate={review.toggleSourcePrivate}
          onRenameSource={review.renameSource}
          onRemoveSource={review.removeSource}
          onLoadSampleData={review.loadSampleData}
          onAnalyze={(force) => void review.analyze(force)}
          isAnalyzing={review.isAnalyzing}
          analyzeProgress={review.analyzeProgress}
          hasInsights={state.insights.length > 0}
        />
        <InsightsSection
          insights={state.insights}
          isAnalyzing={review.isAnalyzing}
          onTogglePrivate={review.toggleInsightPrivate}
          onChallenge={review.challengeInsight}
        />
        <ChatSection
          hasSources={state.sources.length > 0}
          messages={state.chatMessages}
          isSending={review.isSendingChat}
          error={review.chatError}
          onDismissError={review.dismissChatError}
          onSendQuestion={review.sendQuestion}
        />
        <PlanSection
          hasInsights={state.insights.length > 0}
          plan={state.plan}
          isGenerating={review.isGeneratingPlan}
          error={review.planError}
          onDismissError={review.dismissPlanError}
          onGeneratePlan={review.generatePlan}
        />
        <StorySection
          hasPublicData={hasPublicData}
          privateSourcesCount={privateSourcesCount}
          privateInsightsCount={privateInsightsCount}
          story={state.story}
          isGenerating={review.isGeneratingStory}
          isSharing={review.isSharingStory}
          error={review.storyError}
          onDismissError={review.dismissStoryError}
          onGenerateStory={review.generateStory}
          onPublishStory={review.publishStory}
          onUnpublishStory={review.unpublishStory}
        />
      </main>
    </div>
  );
}
