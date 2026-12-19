"use client";

import type { YearPlan } from "@/lib/types";
import { ErrorBanner } from "./StatusBanner";

interface PlanSectionProps {
  hasInsights: boolean;
  plan: YearPlan | null;
  isGenerating: boolean;
  error: string | null;
  onDismissError: () => void;
  onGeneratePlan: () => void;
}

export function PlanSection({
  hasInsights,
  plan,
  isGenerating,
  error,
  onDismissError,
  onGeneratePlan,
}: PlanSectionProps) {
  return (
    <section
      id="plan"
      aria-labelledby="plan-heading"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
        <div>
          <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase">
            Step 4 · Year-Ahead Plan
          </span>
          <h2
            id="plan-heading"
            className="mt-1 text-xl font-semibold text-stone-900"
          >
            Turn insights into realistic goals
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Generates up to 5 concrete goals (fewer when evidence is thin) tied directly to your final insights,
            with quarterly milestones and a small first step.
          </p>
        </div>

        <button
          type="button"
          disabled={!hasInsights || isGenerating}
          onClick={onGeneratePlan}
          className="rounded-xl bg-amber-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
        >
          {isGenerating
            ? "Building plan..."
            : plan
              ? "Regenerate plan"
              : "Build year-ahead plan"}
        </button>
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner message={error} onDismiss={onDismissError} />
        </div>
      )}

      {isGenerating ? (
        <div
          aria-live="polite"
          className="mt-6 space-y-3"
        >
          <span className="sr-only">Generating your year-ahead plan...</span>
          {[1, 2, 3].map((item) => (
            <div
              key={item}
              className="h-36 animate-pulse rounded-2xl border border-stone-200 bg-stone-100"
            />
          ))}
        </div>
      ) : !plan ? (
        <p className="mt-6 rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-600">
          {hasInsights
            ? "Click Build year-ahead plan once you have reviewed and challenged your insights."
            : "Generate insights in Step 2 first to unlock your Year-Ahead Plan."}
        </p>
      ) : (
        <div className="mt-6 space-y-5">
          <p className="rounded-xl border border-amber-200 bg-amber-50/70 p-4 text-sm leading-relaxed text-stone-800">
            {plan.summary}
          </p>

          <div className="space-y-4">
            {plan.goals.map((goal, index) => (
              <article
                key={goal.id}
                className="rounded-2xl border border-stone-200 bg-stone-50/50 p-5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold tracking-wide text-amber-800 uppercase">
                    Goal {index + 1}
                  </span>
                  <span className="rounded-full border border-stone-300 bg-white px-2.5 py-0.5 text-xs font-medium text-stone-700">
                    Linked to: {goal.linkedInsightTitle}
                  </span>
                </div>

                <h3 className="mt-2 text-lg font-semibold text-stone-900">
                  {goal.title}
                </h3>
                <p className="mt-1.5 text-sm leading-relaxed text-stone-700">
                  {goal.reason}
                </p>

                <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {(
                    [
                      ["Q1", goal.quarterlyMilestones.q1],
                      ["Q2", goal.quarterlyMilestones.q2],
                      ["Q3", goal.quarterlyMilestones.q3],
                      ["Q4", goal.quarterlyMilestones.q4],
                    ] as const
                  ).map(([quarter, milestone]) => (
                    <div
                      key={quarter}
                      className="rounded-xl border border-stone-200 bg-white p-3"
                    >
                      <dt className="text-xs font-semibold text-stone-600">
                        {quarter}
                      </dt>
                      <dd className="mt-1 text-xs leading-relaxed text-stone-800">
                        {milestone}
                      </dd>
                    </div>
                  ))}
                </dl>

                <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs text-emerald-950">
                  <span className="font-semibold">Small first step: </span>
                  {goal.firstStep}
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
