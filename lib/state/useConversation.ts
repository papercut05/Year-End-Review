"use client";

import { useCallback, useState, type Dispatch } from "react";
import { postJson } from "@/lib/api-client";
import type { ReviewPersistedState } from "@/lib/store";
import type { ChatMessage, SourceItem } from "@/lib/types";
import type { ReviewAction } from "./reviewReducer";

interface UseConversationOptions {
  state: ReviewPersistedState;
  dispatch: Dispatch<ReviewAction>;
  ensureActiveReview: () => Promise<string>;
  flushPendingSourceSave: (reviewId: string, sources: SourceItem[]) => Promise<void>;
}

export function useConversation({
  state,
  dispatch,
  ensureActiveReview,
  flushPendingSourceSave,
}: UseConversationOptions) {
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const clearChatError = useCallback(() => {
    setChatError(null);
  }, []);

  const sendQuestion = useCallback(
    async (question: string) => {
      setChatError(null);
      const userMessage: ChatMessage = {
        id: `msg-${crypto.randomUUID()}`,
        role: "user",
        content: question,
        createdAt: new Date().toISOString(),
      };

      dispatch({ type: "APPEND_CHAT_MESSAGE", message: userMessage });
      setIsSendingChat(true);

      try {
        const reviewId = await ensureActiveReview();
        await flushPendingSourceSave(reviewId, state.sources);
        const data = await postJson<{
          answer: string;
          citations: { sourceName: string; quote: string }[];
          summary?: string;
        }>("/api/chat", { reviewId, question });

        if (typeof data.summary === "string") {
          dispatch({ type: "SET_CHAT_SUMMARY", summary: data.summary });
        }

        const assistantMessage: ChatMessage = {
          id: `msg-${crypto.randomUUID()}`,
          role: "assistant",
          content: data.answer,
          citations: data.citations,
          createdAt: new Date().toISOString(),
        };
        dispatch({ type: "APPEND_CHAT_MESSAGE", message: assistantMessage });
      } catch (err) {
        setChatError(
          err instanceof Error ? err.message : "Failed to answer question.",
        );
      } finally {
        setIsSendingChat(false);
      }
    },
    [ensureActiveReview, flushPendingSourceSave, state.sources, dispatch],
  );

  return {
    isSendingChat,
    chatError,
    dismissChatError: clearChatError,
    clearChatError,
    sendQuestion,
  };
}
