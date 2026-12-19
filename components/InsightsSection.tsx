"use client";

import { useState } from "react";
import type { ChallengeResponse, Insight, InsightType } from "@/lib/types";
import { InsightCard } from "./InsightCard";

interface InsightsSectionProps {
  insights: Insight[];
  isAnalyzing: boolean;
  onTogglePrivate: (id: string) => void;
  onChallenge: (
    insight: Insight,
    objection: string,
  ) => Promise<ChallengeResponse>;
}

type FilterOption = "all" | InsightType;

const FILTER_OPTIONS: { value: FilterOption; label: string }[] = [
  { value: "all", label: "All" },
  { value: "pattern", label: "Patterns" },
  { value: "turning_point", label: "Turning Points" },
  { value: "blind_spot", label: "Blind Spots" },
];

export function InsightsSection({
  insights,
  isAnalyzing,
  onTogglePrivate,
  onChallenge,
}: InsightsSectionProps) {
  const [filter, setFilter] = useState<FilterOption>("all");

  const filtered =
    filter === "all"
      ? insights
      : insights.filter((item) => item.type === filter);

  return (
    <section
      id="insights"
      aria-labelledby="insights-heading"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
        <div>
          <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase">
            Step 2 · Insights &amp; Challenge
          </span>
          <h2
            id="insights-heading"
            className="mt-1 text-xl font-semibold text-stone-900"
          >
            Evidence-backed patterns from your year
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Review each insight, challenge anything that feels off, or mark
            sensitive takeaways private before generating your story.
          </p>
        </div>

        {insights.length > 0 && (
          <div
            role="group"
            aria-label="Filter insights by type"
            className="flex flex-wrap gap-1.5"
          >
            {FILTER_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                aria-pressed={filter === option.value}
                onClick={() => setFilter(option.value)}
                className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                  filter === option.value
                    ? "bg-stone-900 text-white"
                    : "border border-stone-300 bg-stone-50 text-stone-700 hover:bg-stone-100"
                }`}
              >
                {option.label}
              </button>
            ))}
          </div>
        )}
      </div>

      {isAnalyzing ? (
        <div
          aria-live="polite"
          className="mt-6 grid gap-4 md:grid-cols-2"
        >
          <span className="sr-only">Analyzing your sources...</span>
          {[1, 2, 3, 4].map((skeleton) => (
            <div
              key={skeleton}
              className="h-52 animate-pulse rounded-2xl border border-stone-200 bg-stone-100"
            />
          ))}
        </div>
      ) : insights.length === 0 ? (
        <p className="mt-6 rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-600">
          Run <strong>Analyze my year</strong> in Step 1 to generate structured
          insights with quotes and confidence levels.
        </p>
      ) : filtered.length === 0 ? (
        <p className="mt-6 rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-600">
          No insights match the selected filter.
        </p>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-2">
          {filtered.map((insight) => (
            <InsightCard
              key={insight.id}
              insight={insight}
              onTogglePrivate={onTogglePrivate}
              onChallenge={onChallenge}
            />
          ))}
        </div>
      )}
    </section>
  );
}
