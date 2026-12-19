"use client";

import { useState } from "react";
import type { ReviewSummary } from "@/lib/types";
import { ErrorBanner } from "./StatusBanner";

interface ReviewsBarProps {
  reviews: ReviewSummary[];
  activeReviewId: string | null;
  isLoading: boolean;
  error: string | null;
  onDismissError: () => void;
  onOpenReview: (id: string) => Promise<void>;
  onCreateReview: (input: { title: string; year: number }) => Promise<unknown>;
  onDeleteReview: (id: string) => Promise<void>;
}

export function ReviewsBar({
  reviews,
  activeReviewId,
  isLoading,
  error,
  onDismissError,
  onOpenReview,
  onCreateReview,
  onDeleteReview,
}: ReviewsBarProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [title, setTitle] = useState("");
  const [year, setYear] = useState(new Date().getFullYear());
  const [busy, setBusy] = useState(false);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [localError, setLocalError] = useState<string | null>(null);

  async function handleCreate(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setLocalError("Please enter a review title.");
      return;
    }

    setLocalError(null);
    setBusy(true);
    try {
      await onCreateReview({ title: trimmed, year: Number(year) });
      setTitle("");
      setIsCreating(false);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Failed to create review.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function handleDelete(id: string) {
    setBusy(true);
    setLocalError(null);
    try {
      await onDeleteReview(id);
      setConfirmDeleteId(null);
    } catch (err) {
      setLocalError(
        err instanceof Error ? err.message : "Failed to delete review.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <section
      aria-labelledby="my-reviews-heading"
      className="rounded-lg border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgb(28_25_23/0.04)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2
            id="my-reviews-heading"
            className="text-sm font-medium text-stone-900"
          >
            My reviews
          </h2>
          <p className="text-xs text-stone-600">
            Saved to your account across devices and refreshes.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLocalError(null);
            setIsCreating((prev) => !prev);
          }}
          className="rounded-md border border-stone-300 bg-stone-50 px-3.5 py-1.5 text-xs font-semibold text-stone-900 hover:bg-stone-100"
        >
          {isCreating ? "Cancel" : "+ New review"}
        </button>
      </div>

      {(error || localError) && (
        <div className="mt-3">
          <ErrorBanner
            message={localError ?? error ?? ""}
            onDismiss={() => {
              setLocalError(null);
              onDismissError();
            }}
          />
        </div>
      )}

      {isCreating && (
        <form
          onSubmit={handleCreate}
          className="mt-4 flex flex-wrap items-end gap-3 rounded-md border border-stone-200 bg-stone-50 p-3.5"
        >
          <div className="min-w-48 flex-1">
            <label
              htmlFor="new-review-title"
              className="block text-xs font-medium text-stone-700"
            >
              Title
            </label>
            <input
              id="new-review-title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., 2026 Career & Health Review"
              maxLength={120}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-900"
            />
          </div>

          <div className="w-28">
            <label
              htmlFor="new-review-year"
              className="block text-xs font-medium text-stone-700"
            >
              Year
            </label>
            <input
              id="new-review-year"
              type="number"
              min={1900}
              max={2100}
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-1.5 text-sm text-stone-900"
            />
          </div>

          <button
            type="submit"
            disabled={busy}
            className="rounded-md bg-stone-900 px-4 py-2 text-xs font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300"
          >
            {busy ? "Creating..." : "Create"}
          </button>
        </form>
      )}

      {isLoading ? (
        <p aria-live="polite" className="mt-3 text-xs text-stone-600">
          Loading your reviews...
        </p>
      ) : reviews.length === 0 ? (
        <p className="mt-3 text-xs text-stone-600">
          No saved reviews yet. Click <strong>+ New review</strong> above or{" "}
          <strong>Load sample data</strong> below to get started.
        </p>
      ) : (
        <ul className="mt-3 flex flex-wrap gap-2" aria-label="Saved reviews">
          {reviews.map((review) => {
            const isActive = review.id === activeReviewId;
            const isConfirming = confirmDeleteId === review.id;
            return (
              <li
                key={review.id}
                className={`flex items-center gap-2 rounded-md border px-3 py-1.5 text-xs ${
                  isActive
                    ? "border-accent-400 bg-accent-50 text-accent-950"
                    : "border-stone-200 bg-stone-50 text-stone-800"
                }`}
              >
                <button
                  type="button"
                  onClick={() => void onOpenReview(review.id)}
                  className="font-medium hover:underline"
                >
                  {review.title} ({review.year})
                </button>

                {!isConfirming ? (
                  <button
                    type="button"
                    aria-label={`Delete ${review.title}`}
                    onClick={() => setConfirmDeleteId(review.id)}
                    className="rounded px-1.5 py-0.5 text-stone-600 hover:bg-rose-100 hover:text-rose-800"
                  >
                    ×
                  </button>
                ) : (
                  <span className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleDelete(review.id)}
                      className="rounded bg-rose-700 px-2 py-0.5 font-semibold text-white hover:bg-rose-800"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(null)}
                      className="rounded px-1.5 py-0.5 text-stone-600 hover:bg-stone-200"
                    >
                      No
                    </button>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
