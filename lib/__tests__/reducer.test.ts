import { describe, expect, it } from "vitest";
import { reviewReducer } from "@/lib/state/useReviewState";
import { EMPTY_PERSISTED_STATE } from "@/lib/store";
import type { Insight, SourceItem } from "@/lib/types";

const sampleSource: SourceItem = {
  id: "src-1",
  name: "Journal.md",
  content: "January was calm.",
  isPrivate: false,
  kind: "file",
  sizeBytes: 17,
  addedAt: "2026-12-19T00:00:00.000Z",
};

const sampleInsight: Insight = {
  id: "ins-1",
  type: "pattern",
  title: "Calm start",
  explanation: "January was steady.",
  evidence: [{ sourceName: "Journal.md", quote: "January was calm." }],
  confidence: "medium",
  months: ["Jan"],
  isPrivate: false,
};

describe("reviewReducer", () => {
  it("adds and removes a source", () => {
    const added = reviewReducer(EMPTY_PERSISTED_STATE, {
      type: "ADD_SOURCE",
      source: sampleSource,
    });
    expect(added.sources).toHaveLength(1);
    expect(added.sources[0]?.id).toBe("src-1");

    const removed = reviewReducer(added, {
      type: "REMOVE_SOURCE",
      id: "src-1",
    });
    expect(removed.sources).toHaveLength(0);
  });

  it("sets insights and replaces a challenged insight", () => {
    const withInsights = reviewReducer(EMPTY_PERSISTED_STATE, {
      type: "SET_INSIGHTS",
      insights: [sampleInsight],
      sourcesHash: "abc123",
    });
    expect(withInsights.insights).toHaveLength(1);
    expect(withInsights.lastAnalyzedHash).toBe("abc123");

    const revisedInsight: Insight = {
      ...sampleInsight,
      title: "Calm start, revised",
      confidence: "high",
    };

    const replaced = reviewReducer(withInsights, {
      type: "REPLACE_INSIGHT",
      insight: revisedInsight,
    });
    expect(replaced.insights).toHaveLength(1);
    expect(replaced.insights[0]?.title).toBe("Calm start, revised");
    expect(replaced.insights[0]?.confidence).toBe("high");
  });

  it("toggles private on sources and insights", () => {
    const withBoth = reviewReducer(
      reviewReducer(EMPTY_PERSISTED_STATE, {
        type: "ADD_SOURCE",
        source: sampleSource,
      }),
      { type: "SET_INSIGHTS", insights: [sampleInsight] },
    );

    const toggledSource = reviewReducer(withBoth, {
      type: "TOGGLE_SOURCE_PRIVATE",
      id: "src-1",
    });
    expect(toggledSource.sources[0]?.isPrivate).toBe(true);

    const toggledInsight = reviewReducer(toggledSource, {
      type: "TOGGLE_INSIGHT_PRIVATE",
      id: "ins-1",
    });
    expect(toggledInsight.insights[0]?.isPrivate).toBe(true);
  });

  it("accumulates how many chat messages the summary covers", () => {
    const first = reviewReducer(EMPTY_PERSISTED_STATE, {
      type: "SET_CHAT_SUMMARY",
      summary: "Asked about burnout months.",
      newlySummarized: 6,
    });
    const second = reviewReducer(first, {
      type: "SET_CHAT_SUMMARY",
      summary: "Asked about burnout months, then about spending.",
      newlySummarized: 7,
    });
    expect(second.chatSummarizedCount).toBe(13);
    expect(second.chatSummary).toContain("spending");
  });
});
