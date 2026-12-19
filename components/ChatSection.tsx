"use client";

import { useState } from "react";
import type { ChatMessage } from "@/lib/types";
import { MAX_QUESTION_CHARS } from "@/lib/validation";
import { ErrorBanner } from "./StatusBanner";

interface ChatSectionProps {
  hasSources: boolean;
  messages: ChatMessage[];
  isSending: boolean;
  error: string | null;
  onDismissError: () => void;
  onSendQuestion: (question: string) => Promise<void>;
}

const STARTER_QUESTIONS = [
  "Which months drained me most, and why?",
  "What actually turned my year around?",
  "Did my calendar and spending back up my journal notes?",
  "What does my data NOT tell us about my year?",
];

export function ChatSection({
  hasSources,
  messages,
  isSending,
  error,
  onDismissError,
  onSendQuestion,
}: ChatSectionProps) {
  const [question, setQuestion] = useState("");

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = question.trim();
    if (!trimmed || isSending || !hasSources) return;
    setQuestion("");
    await onSendQuestion(trimmed);
  }

  return (
    <section
      id="ask"
      aria-labelledby="ask-heading"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs"
    >
      <div className="border-b border-stone-100 pb-5">
        <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase">
          Step 3 · Ask About Your Year
        </span>
        <h2
          id="ask-heading"
          className="mt-1 text-xl font-semibold text-stone-900"
        >
          Interrogate your records directly
        </h2>
        <p className="mt-1 text-sm text-stone-600">
          Answers are strictly grounded in your uploaded sources and current
          insights, with citations—and honest admissions when data is missing.
        </p>
      </div>

      {hasSources && (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="Suggested questions">
          {STARTER_QUESTIONS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              disabled={isSending}
              onClick={() => onSendQuestion(prompt)}
              className="rounded-full border border-stone-300 bg-stone-50 px-3 py-1.5 text-xs font-medium text-stone-800 transition hover:bg-stone-100 disabled:opacity-50"
            >
              {prompt}
            </button>
          ))}
        </div>
      )}

      {error && (
        <div className="mt-4">
          <ErrorBanner message={error} onDismiss={onDismissError} />
        </div>
      )}

      <div
        aria-live="polite"
        className="mt-5 max-h-96 space-y-3 overflow-y-auto rounded-xl border border-stone-200 bg-stone-50/70 p-4"
      >
        {messages.length === 0 ? (
          <p className="text-sm text-stone-600">
            {hasSources
              ? "Ask any question about your year, or pick one of the prompts above."
              : "Add at least one source in Step 1 to start asking questions."}
          </p>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={`rounded-xl p-3.5 text-sm ${
                msg.role === "user"
                  ? "ml-auto max-w-2xl bg-stone-900 text-white"
                  : "mr-auto max-w-3xl border border-stone-200 bg-white text-stone-900"
              }`}
            >
              <p className="text-xs font-semibold opacity-75">
                {msg.role === "user" ? "You" : "Analyst"}
              </p>
              <p className="mt-1 whitespace-pre-wrap leading-relaxed">
                {msg.content}
              </p>

              {msg.citations && msg.citations.length > 0 && (
                <ul className="mt-3 space-y-1.5 border-t border-stone-100 pt-2.5">
                  {msg.citations.map((cite, index) => (
                    <li
                      key={`${msg.id}-cite-${index}`}
                      className="text-xs text-stone-600"
                    >
                      <span className="italic text-stone-800">
                        &ldquo;{cite.quote}&rdquo;
                      </span>{" "}
                      — <span className="font-medium">{cite.sourceName}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))
        )}

        {isSending && (
          <div className="mr-auto max-w-xs rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-600">
            Checking sources and insights...
          </div>
        )}
      </div>

      <form onSubmit={handleSubmit} className="mt-4 flex flex-col gap-2 sm:flex-row">
        <label htmlFor="chat-question-input" className="sr-only">
          Ask a question about your year
        </label>
        <input
          id="chat-question-input"
          type="text"
          value={question}
          onChange={(e) => setQuestion(e.target.value)}
          disabled={!hasSources || isSending}
          maxLength={MAX_QUESTION_CHARS}
          placeholder={
            hasSources
              ? "Ask anything about your year..."
              : "Upload or load sample data first..."
          }
          className="flex-1 rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm text-stone-900 placeholder:text-stone-400 disabled:bg-stone-100"
        />
        <button
          type="submit"
          disabled={!hasSources || isSending || !question.trim()}
          className="rounded-xl bg-stone-900 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
        >
          {isSending ? "Asking..." : "Ask"}
        </button>
      </form>
    </section>
  );
}
