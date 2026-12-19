"use client";

import { useState } from "react";
import type { ChallengeResponse, Insight } from "@/lib/types";
import { MAX_OBJECTION_CHARS } from "@/lib/validation";
import { ErrorBanner } from "./StatusBanner";

interface InsightCardProps {
  insight: Insight;
  onTogglePrivate: (id: string) => void;
  onChallenge: (
    insight: Insight,
    objection: string,
  ) => Promise<ChallengeResponse>;
}

const TYPE_STYLES: Record<
  Insight["type"],
  { label: string; badgeClass: string }
> = {
  pattern: {
    label: "Pattern",
    badgeClass: "bg-sky-100 text-sky-900 border-sky-200",
  },
  turning_point: {
    label: "Turning Point",
    badgeClass: "bg-accent-100 text-accent-950 border-accent-200",
  },
  blind_spot: {
    label: "Blind Spot",
    badgeClass: "bg-rose-100 text-rose-900 border-rose-200",
  },
};

const CONFIDENCE_STYLES: Record<
  Insight["confidence"],
  { label: string; badgeClass: string }
> = {
  high: {
    label: "High confidence",
    badgeClass: "bg-emerald-100 text-emerald-900 border-emerald-200",
  },
  medium: {
    label: "Medium confidence",
    badgeClass: "bg-accent-50 text-accent-900 border-accent-200",
  },
  low: {
    label: "Low confidence",
    badgeClass: "bg-stone-100 text-stone-700 border-stone-300",
  },
};

export function InsightCard({
  insight,
  onTogglePrivate,
  onChallenge,
}: InsightCardProps) {
  const [isChallenging, setIsChallenging] = useState(false);
  const [objection, setObjection] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [challengeResult, setChallengeResult] = useState<{
    resolution: "revised" | "upheld";
    rationale: string;
  } | null>(null);

  const typeMeta = TYPE_STYLES[insight.type];
  const confidenceMeta = CONFIDENCE_STYLES[insight.confidence];

  async function handleSubmitChallenge(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const trimmed = objection.trim();
    if (!trimmed) {
      setError("Please enter your objection before submitting.");
      return;
    }

    setSubmitting(true);
    try {
      const result = await onChallenge(insight, trimmed);
      setChallengeResult({
        resolution: result.resolution,
        rationale: result.rationale,
      });
      setObjection("");
      setIsChallenging(false);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to re-evaluate insight.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <article className="flex flex-col justify-between rounded-lg border border-stone-200 bg-white p-5 shadow-[0_1px_2px_rgb(28_25_23/0.04)]">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-semibold ${typeMeta.badgeClass}`}
            >
              {typeMeta.label}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${confidenceMeta.badgeClass}`}
            >
              {confidenceMeta.label}
            </span>
          </div>

          <button
            type="button"
            aria-pressed={Boolean(insight.isPrivate)}
            onClick={() => onTogglePrivate(insight.id)}
            className={`rounded-full px-2.5 py-0.5 text-xs font-medium transition ${
              insight.isPrivate
                ? "bg-stone-900 text-white"
                : "border border-stone-300 bg-stone-50 text-stone-700 hover:bg-stone-100"
            }`}
          >
            {insight.isPrivate ? "Private" : "Public"}
          </button>
        </div>

        <h3 className="mt-3 text-lg font-semibold text-stone-900">
          {insight.title}
        </h3>

        {insight.months.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5" aria-label="Months">
            {insight.months.map((month) => (
              <span
                key={month}
                className="rounded-md bg-stone-100 px-2 py-0.5 text-xs font-medium text-stone-700"
              >
                {month}
              </span>
            ))}
          </div>
        )}

        <p className="mt-3 text-sm leading-relaxed text-stone-700">
          {insight.explanation}
        </p>

        <div className="mt-4 space-y-2">
          <p className="text-sm font-medium text-stone-700">
            Evidence
          </p>
          <ul className="space-y-2">
            {insight.evidence.map((ev, index) => (
              <li
                key={`${insight.id}-ev-${index}`}
                className="rounded-md border border-stone-200 bg-stone-50 px-3.5 py-2.5 text-xs text-stone-700"
              >
                <blockquote className="italic text-stone-800">
                  &ldquo;{ev.quote}&rdquo;
                </blockquote>
                <p className="mt-1 font-medium text-stone-600">
                  — {ev.sourceName}
                </p>
              </li>
            ))}
          </ul>
        </div>

        {challengeResult && (
          <div
            className={`mt-4 rounded-md border p-3 text-xs leading-relaxed ${
              challengeResult.resolution === "revised"
                ? "border-emerald-200 bg-emerald-50 text-emerald-950"
                : "border-accent-200 bg-accent-50 text-accent-950"
            }`}
          >
            <p className="font-semibold">
              {challengeResult.resolution === "revised"
                ? "Insight revised after challenge"
                : "Original insight upheld"}
            </p>
            <p className="mt-1">{challengeResult.rationale}</p>
          </div>
        )}
      </div>

      <div className="mt-5 border-t border-stone-100 pt-3.5">
        {!isChallenging ? (
          <button
            type="button"
            onClick={() => {
              setError(null);
              setIsChallenging(true);
            }}
            className="rounded-md border border-stone-300 bg-white px-3.5 py-1.5 text-xs font-semibold text-stone-800 transition hover:bg-stone-100"
          >
            Challenge this
          </button>
        ) : (
          <form onSubmit={handleSubmitChallenge} className="space-y-2.5">
            <label
              htmlFor={`challenge-input-${insight.id}`}
              className="block text-xs font-semibold text-stone-800"
            >
              Why do you disagree or what context is missing?
            </label>
            <textarea
              id={`challenge-input-${insight.id}`}
              rows={2}
              value={objection}
              onChange={(e) => setObjection(e.target.value)}
              maxLength={MAX_OBJECTION_CHARS}
              placeholder="e.g., My August spending spiked because I paid for a friend's group dinner and was reimbursed later."
              className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400"
            />
            {error && (
              <ErrorBanner message={error} onDismiss={() => setError(null)} />
            )}
            <div className="flex items-center gap-2">
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-stone-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-stone-800 disabled:bg-stone-300"
              >
                {submitting ? "Re-evaluating..." : "Submit challenge"}
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => {
                  setIsChallenging(false);
                  setError(null);
                }}
                className="rounded-lg px-3 py-1.5 text-xs font-medium text-stone-600 hover:bg-stone-100"
              >
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </article>
  );
}
