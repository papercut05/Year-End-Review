export type SourceKind = "paste" | "file";

export interface SourceItem {
  id: string;
  name: string;
  content: string;
  isPrivate: boolean;
  kind: SourceKind;
  sizeBytes: number;
  addedAt: string;
}

export type InsightType = "pattern" | "turning_point" | "blind_spot";
export type ConfidenceLevel = "high" | "medium" | "low";

export interface EvidenceItem {
  sourceName: string;
  quote: string;
}

export interface Insight {
  id: string;
  type: InsightType;
  title: string;
  explanation: string;
  evidence: EvidenceItem[];
  confidence: ConfidenceLevel;
  months: string[];
  isPrivate?: boolean;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  citations?: EvidenceItem[];
  createdAt: string;
}

export interface ChallengeResponse {
  resolution: "revised" | "upheld";
  rationale: string;
  insight: Insight;
}

export interface PlanGoal {
  id: string;
  title: string;
  reason: string;
  linkedInsightId: string;
  linkedInsightTitle: string;
  quarterlyMilestones: {
    q1: string;
    q2: string;
    q3: string;
    q4: string;
  };
  firstStep: string;
}

export interface YearPlan {
  summary: string;
  goals: PlanGoal[];
}

export interface ReviewSummary {
  id: string;
  title: string;
  year: number;
  sourcesHash: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface StoryResult {
  title: string;
  subtitle: string;
  narrative: string;
  highlights: string[];
  redactedSourcesCount: number;
  redactedInsightsCount: number;
  shareSlug?: string | null;
}
