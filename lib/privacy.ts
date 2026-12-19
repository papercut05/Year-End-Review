import type { Insight, SourceItem } from "./types";

export interface PrivacyFilterResult {
  publicSources: SourceItem[];
  publicInsights: Insight[];
  removedSourcesCount: number;
  removedInsightsCount: number;
  strippedEvidenceCount: number;
}

/**
 * Removes private sources and private insights BEFORE sending data to Gemini
 * for story generation. Also strips evidence quotes that came from private
 * sources and drops insights whose entire evidence base was private.
 */
export function filterPublicDataForStory(
  sources: SourceItem[],
  insights: Insight[],
): PrivacyFilterResult {
  const privateSourceNames = new Set(
    sources
      .filter((source) => source.isPrivate)
      .map((source) => source.name.trim().toLowerCase()),
  );

  const publicSources = sources.filter((source) => !source.isPrivate);
  const removedSourcesCount = sources.length - publicSources.length;

  let removedInsightsCount = 0;
  let strippedEvidenceCount = 0;
  const publicInsights: Insight[] = [];

  for (const insight of insights) {
    if (insight.isPrivate) {
      removedInsightsCount += 1;
      continue;
    }

    const publicEvidence = insight.evidence.filter((ev) => {
      const isFromPrivateSource = privateSourceNames.has(
        ev.sourceName.trim().toLowerCase(),
      );
      if (isFromPrivateSource) {
        strippedEvidenceCount += 1;
      }
      return !isFromPrivateSource;
    });

    // If the insight had evidence and all of it came from private sources,
    // exclude the insight so private facts do not leak into the story.
    if (insight.evidence.length > 0 && publicEvidence.length === 0) {
      removedInsightsCount += 1;
      continue;
    }

    publicInsights.push({
      ...insight,
      evidence: publicEvidence,
    });
  }

  return {
    publicSources,
    publicInsights,
    removedSourcesCount,
    removedInsightsCount,
    strippedEvidenceCount,
  };
}
