import { describe, expect, it } from "vitest";
import { filterPublicDataForStory } from "@/lib/privacy";
import type { Insight, SourceItem } from "@/lib/types";

const baseSources: SourceItem[] = [
  {
    id: "src-1",
    name: "Journal.md",
    content: "Public journal reflection.",
    isPrivate: false,
    kind: "file",
    sizeBytes: 25,
    addedAt: "2026-12-19T00:00:00.000Z",
  },
  {
    id: "src-2",
    name: "Expenses.csv",
    content: "2026-08-14,Therapy,160.00",
    isPrivate: true,
    kind: "file",
    sizeBytes: 26,
    addedAt: "2026-12-19T00:00:00.000Z",
  },
];

const baseInsights: Insight[] = [
  {
    id: "ins-1",
    type: "pattern",
    title: "Consistent morning writing",
    explanation: "Kept a morning routine in Q1.",
    evidence: [{ sourceName: "Journal.md", quote: "Public journal reflection." }],
    confidence: "high",
    months: ["Jan", "Feb"],
    isPrivate: false,
  },
  {
    id: "ins-2",
    type: "blind_spot",
    title: "Personal therapy budget",
    explanation: "Marked private by the user.",
    evidence: [{ sourceName: "Journal.md", quote: "Public journal reflection." }],
    confidence: "medium",
    months: ["Oct"],
    isPrivate: true,
  },
  {
    id: "ins-3",
    type: "turning_point",
    title: "Expense-only insight",
    explanation: "Derived solely from a private source.",
    evidence: [{ sourceName: "expenses.csv", quote: "2026-08-14,Therapy,160.00" }],
    confidence: "medium",
    months: ["Aug"],
    isPrivate: false,
  },
  {
    id: "ins-4",
    type: "pattern",
    title: "Mixed evidence insight",
    explanation: "Backed by both public and private sources.",
    evidence: [
      { sourceName: "Journal.md", quote: "Public journal reflection." },
      { sourceName: "Expenses.csv", quote: "2026-08-14,Therapy,160.00" },
    ],
    confidence: "high",
    months: ["Aug"],
    isPrivate: false,
  },
];

describe("filterPublicDataForStory", () => {
  it("removes private sources and private insights", () => {
    const result = filterPublicDataForStory(baseSources, baseInsights);

    expect(result.publicSources.map((s) => s.id)).toEqual(["src-1"]);
    expect(result.removedSourcesCount).toBe(1);

    // ins-2 is explicitly private; ins-3 only had evidence from Expenses.csv
    expect(result.publicInsights.map((i) => i.id)).toEqual(["ins-1", "ins-4"]);
    expect(result.removedInsightsCount).toBe(2);
  });

  it("strips private source evidence from mixed-evidence insights", () => {
    const result = filterPublicDataForStory(baseSources, baseInsights);
    const mixed = result.publicInsights.find((i) => i.id === "ins-4");

    expect(mixed).toBeDefined();
    expect(mixed?.evidence).toEqual([
      { sourceName: "Journal.md", quote: "Public journal reflection." },
    ]);
    // ins-3 (1) + ins-4 (1) = 2 stripped evidence items
    expect(result.strippedEvidenceCount).toBe(2);
  });

  it("returns empty arrays when everything is private", () => {
    const allPrivateSources = baseSources.map((s) => ({
      ...s,
      isPrivate: true,
    }));
    const allPrivateInsights = baseInsights.map((i) => ({
      ...i,
      isPrivate: true,
    }));

    const result = filterPublicDataForStory(
      allPrivateSources,
      allPrivateInsights,
    );

    expect(result.publicSources).toHaveLength(0);
    expect(result.publicInsights).toHaveLength(0);
    expect(result.removedSourcesCount).toBe(2);
    expect(result.removedInsightsCount).toBe(4);
  });
});
