import {
  EMPTY_PERSISTED_STATE,
  type ReviewPersistedState,
} from "@/lib/store";
import type {
  ChatMessage,
  Insight,
  SourceItem,
  StoryResult,
  YearPlan,
} from "@/lib/types";

export type ReviewAction =
  | { type: "HYDRATE"; payload: ReviewPersistedState }
  | { type: "ADD_SOURCE"; source: SourceItem }
  | { type: "TOGGLE_SOURCE_PRIVATE"; id: string }
  | { type: "RENAME_SOURCE"; id: string; name: string }
  | { type: "REMOVE_SOURCE"; id: string }
  | { type: "LOAD_SAMPLE_DATA"; sources: SourceItem[] }
  | { type: "RESET_ALL" }
  | { type: "SET_INSIGHTS"; insights: Insight[]; sourcesHash?: string | null }
  | { type: "TOGGLE_INSIGHT_PRIVATE"; id: string }
  | { type: "REPLACE_INSIGHT"; insight: Insight }
  | { type: "APPEND_CHAT_MESSAGE"; message: ChatMessage }
  | { type: "SET_CHAT_SUMMARY"; summary: string; newlySummarized?: number }
  | { type: "SET_PLAN"; plan: YearPlan }
  | { type: "SET_STORY"; story: StoryResult }
  | { type: "SET_STORY_SHARE_SLUG"; shareSlug: string | null };

export function reviewReducer(
  state: ReviewPersistedState,
  action: ReviewAction,
): ReviewPersistedState {
  switch (action.type) {
    case "HYDRATE":
      return action.payload;

    case "ADD_SOURCE":
      return {
        ...state,
        sources: [...state.sources, action.source],
      };

    case "TOGGLE_SOURCE_PRIVATE":
      return {
        ...state,
        sources: state.sources.map((s) =>
          s.id === action.id ? { ...s, isPrivate: !s.isPrivate } : s,
        ),
      };

    case "RENAME_SOURCE":
      return {
        ...state,
        sources: state.sources.map((s) =>
          s.id === action.id ? { ...s, name: action.name } : s,
        ),
      };

    case "REMOVE_SOURCE":
      return {
        ...state,
        sources: state.sources.filter((s) => s.id !== action.id),
      };

    case "LOAD_SAMPLE_DATA":
      return {
        ...EMPTY_PERSISTED_STATE,
        sources: action.sources,
      };

    case "RESET_ALL":
      return EMPTY_PERSISTED_STATE;

    case "SET_INSIGHTS":
      return {
        ...state,
        insights: action.insights,
        lastAnalyzedHash:
          action.sourcesHash !== undefined
            ? action.sourcesHash
            : state.lastAnalyzedHash,
      };

    case "TOGGLE_INSIGHT_PRIVATE":
      return {
        ...state,
        insights: state.insights.map((ins) =>
          ins.id === action.id ? { ...ins, isPrivate: !ins.isPrivate } : ins,
        ),
      };

    case "REPLACE_INSIGHT":
      return {
        ...state,
        insights: state.insights.map((item) =>
          item.id === action.insight.id ? action.insight : item,
        ),
      };

    case "APPEND_CHAT_MESSAGE":
      return {
        ...state,
        chatMessages: [...state.chatMessages, action.message],
      };

    case "SET_CHAT_SUMMARY":
      return {
        ...state,
        chatSummary: action.summary,
        chatSummarizedCount:
          state.chatSummarizedCount + (action.newlySummarized ?? 0),
      };

    case "SET_PLAN":
      return {
        ...state,
        plan: action.plan,
      };

    case "SET_STORY":
      return {
        ...state,
        story: action.story,
      };

    case "SET_STORY_SHARE_SLUG":
      return {
        ...state,
        story: state.story
          ? { ...state.story, shareSlug: action.shareSlug }
          : null,
      };

    default:
      return state;
  }
}
