"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
import { createSampleSources } from "@/lib/sample-data";
import type {
  ChallengeResponse,
  ChatMessage,
  Insight,
  SourceItem,
  StoryResult,
  YearPlan,
} from "@/lib/types";
import { ChatSection } from "./ChatSection";
import { InsightsSection } from "./InsightsSection";
import { PlanSection } from "./PlanSection";
import { ErrorBanner } from "./StatusBanner";
import { StorySection } from "./StorySection";
import { UploadSection } from "./UploadSection";

const STORAGE_KEY = "year-in-review-analyst:v1";

interface PersistedState {
  sources: SourceItem[];
  insights: Insight[];
  chatMessages: ChatMessage[];
  plan: YearPlan | null;
  story: StoryResult | null;
}

const EMPTY_STATE: PersistedState = {
  sources: [],
  insights: [],
  chatMessages: [],
  plan: null,
  story: null,
};

let cachedRaw: string | null = null;
let cachedParsed: PersistedState = EMPTY_STATE;
const listeners = new Set<() => void>();

function subscribeStorage(callback: () => void) {
  listeners.add(callback);
  const onStorage = (e: StorageEvent) => {
    if (e.key === STORAGE_KEY) callback();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(callback);
    window.removeEventListener("storage", onStorage);
  };
}

function getStorageSnapshot(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw === cachedRaw) {
      return cachedParsed;
    }
    cachedRaw = raw;
    if (!raw) {
      cachedParsed = EMPTY_STATE;
      return cachedParsed;
    }
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    cachedParsed = {
      sources: Array.isArray(parsed.sources) ? parsed.sources : [],
      insights: Array.isArray(parsed.insights) ? parsed.insights : [],
      chatMessages: Array.isArray(parsed.chatMessages)
        ? parsed.chatMessages
        : [],
      plan: parsed.plan ?? null,
      story: parsed.story ?? null,
    };
    return cachedParsed;
  } catch {
    return EMPTY_STATE;
  }
}

function getServerSnapshot(): PersistedState {
  return EMPTY_STATE;
}

function writeStorageState(next: PersistedState) {
  const raw = JSON.stringify(next);
  cachedRaw = raw;
  cachedParsed = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, raw);
  } catch {
    // Ignore quota errors
  }
  listeners.forEach((listener) => listener());
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const data = (await response.json().catch(() => null)) as
    | (T & { error?: string })
    | null;

  if (!response.ok) {
    throw new Error(
      data?.error || `Request failed with status ${response.status}.`,
    );
  }

  if (!data) {
    throw new Error("Received an empty response from the server.");
  }

  return data;
}

export function YearInReviewApp() {
  const state = useSyncExternalStore(
    subscribeStorage,
    getStorageSnapshot,
    getServerSnapshot,
  );

  const setState = useCallback(
    (updater: PersistedState | ((prev: PersistedState) => PersistedState)) => {
      const prev = getStorageSnapshot();
      const next = typeof updater === "function" ? updater(prev) : updater;
      writeStorageState(next);
    },
    [],
  );

  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analyzeError, setAnalyzeError] = useState<string | null>(null);

  const [isSendingChat, setIsSendingChat] = useState(false);
  const [chatError, setChatError] = useState<string | null>(null);

  const [isGeneratingPlan, setIsGeneratingPlan] = useState(false);
  const [planError, setPlanError] = useState<string | null>(null);

  const [isGeneratingStory, setIsGeneratingStory] = useState(false);
  const [storyError, setStoryError] = useState<string | null>(null);

  function handleAddSource(source: SourceItem) {
    setState((prev) => ({
      ...prev,
      sources: [...prev.sources, source],
    }));
  }

  function handleToggleSourcePrivate(id: string) {
    setState((prev) => ({
      ...prev,
      sources: prev.sources.map((s) =>
        s.id === id ? { ...s, isPrivate: !s.isPrivate } : s,
      ),
    }));
  }

  function handleRenameSource(id: string, name: string) {
    setState((prev) => ({
      ...prev,
      sources: prev.sources.map((s) => (s.id === id ? { ...s, name } : s)),
    }));
  }

  function handleRemoveSource(id: string) {
    setState((prev) => ({
      ...prev,
      sources: prev.sources.filter((s) => s.id !== id),
    }));
  }

  function handleLoadSampleData() {
    setAnalyzeError(null);
    setChatError(null);
    setPlanError(null);
    setStoryError(null);
    setState({
      sources: createSampleSources(),
      insights: [],
      chatMessages: [],
      plan: null,
      story: null,
    });
  }

  function handleResetAll() {
    setAnalyzeError(null);
    setChatError(null);
    setPlanError(null);
    setStoryError(null);
    setState(EMPTY_STATE);
    try {
      window.localStorage.removeItem(STORAGE_KEY);
    } catch {
      // Ignore
    }
  }

  async function handleAnalyze() {
    setAnalyzeError(null);
    setIsAnalyzing(true);
    try {
      const data = await postJson<{ insights: Insight[] }>("/api/analyze", {
        sources: state.sources,
      });
      setState((prev) => ({
        ...prev,
        insights: data.insights,
      }));
      document
        .getElementById("insights")
        ?.scrollIntoView({ behavior: "smooth" });
    } catch (err) {
      setAnalyzeError(
        err instanceof Error ? err.message : "Failed to analyze sources.",
      );
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleToggleInsightPrivate(id: string) {
    setState((prev) => ({
      ...prev,
      insights: prev.insights.map((ins) =>
        ins.id === id ? { ...ins, isPrivate: !ins.isPrivate } : ins,
      ),
    }));
  }

  async function handleChallengeInsight(
    insight: Insight,
    objection: string,
  ): Promise<ChallengeResponse> {
    const data = await postJson<ChallengeResponse>("/api/challenge", {
      sources: state.sources,
      insight,
      objection,
    });

    setState((prev) => ({
      ...prev,
      insights: prev.insights.map((item) =>
        item.id === insight.id ? data.insight : item,
      ),
    }));

    return data;
  }

  async function handleSendQuestion(question: string) {
    setChatError(null);
    const userMessage: ChatMessage = {
      id: `msg-${crypto.randomUUID()}`,
      role: "user",
      content: question,
      createdAt: new Date().toISOString(),
    };

    const nextHistory = [...state.chatMessages, userMessage];
    setState((prev) => ({ ...prev, chatMessages: nextHistory }));
    setIsSendingChat(true);

    try {
      const data = await postJson<{
        answer: string;
        citations: { sourceName: string; quote: string }[];
      }>("/api/chat", {
        sources: state.sources,
        insights: state.insights,
        history: state.chatMessages,
        question,
      });

      const assistantMessage: ChatMessage = {
        id: `msg-${crypto.randomUUID()}`,
        role: "assistant",
        content: data.answer,
        citations: data.citations,
        createdAt: new Date().toISOString(),
      };

      setState((prev) => ({
        ...prev,
        chatMessages: [...prev.chatMessages, assistantMessage],
      }));
    } catch (err) {
      setChatError(
        err instanceof Error ? err.message : "Failed to answer question.",
      );
    } finally {
      setIsSendingChat(false);
    }
  }

  async function handleGeneratePlan() {
    setPlanError(null);
    setIsGeneratingPlan(true);
    try {
      const data = await postJson<{ plan: YearPlan }>("/api/plan", {
        insights: state.insights,
      });
      setState((prev) => ({ ...prev, plan: data.plan }));
    } catch (err) {
      setPlanError(
        err instanceof Error ? err.message : "Failed to generate plan.",
      );
    } finally {
      setIsGeneratingPlan(false);
    }
  }

  async function handleGenerateStory(
    tone: "reflective" | "candid" | "celebratory",
  ) {
    setStoryError(null);
    setIsGeneratingStory(true);
    try {
      const data = await postJson<{ story: StoryResult }>("/api/story", {
        sources: state.sources,
        insights: state.insights,
        tone,
      });
      setState((prev) => ({ ...prev, story: data.story }));
    } catch (err) {
      setStoryError(
        err instanceof Error ? err.message : "Failed to generate story.",
      );
    } finally {
      setIsGeneratingStory(false);
    }
  }

  const privateSourcesCount = state.sources.filter((s) => s.isPrivate).length;
  const privateInsightsCount = state.insights.filter((i) => i.isPrivate).length;
  const hasPublicData =
    state.sources.some((s) => !s.isPrivate) ||
    state.insights.some((i) => !i.isPrivate);

  return (
    <div className="min-h-screen">
      <header className="sticky top-0 z-20 border-b border-stone-200 bg-stone-50/95 backdrop-blur">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div>
            <h1 className="text-lg font-bold tracking-tight text-stone-900">
              Year-in-Review Analyst
            </h1>
            <p className="text-xs text-stone-600">
              Evidence-first reflection · Browser-only storage
            </p>
          </div>

          <nav aria-label="Workflow steps" className="flex flex-wrap items-center gap-1.5">
            {[
              { href: "#upload", label: "1. Upload" },
              { href: "#insights", label: "2. Insights" },
              { href: "#ask", label: "3. Ask" },
              { href: "#plan", label: "4. Plan" },
              { href: "#story", label: "5. Story" },
            ].map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-200/70 hover:text-stone-900"
              >
                {item.label}
              </a>
            ))}
            {state.sources.length > 0 && (
              <button
                type="button"
                onClick={handleResetAll}
                className="ml-2 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 hover:bg-stone-100"
              >
                Reset
              </button>
            )}
          </nav>
        </div>
      </header>

      <main className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
        {analyzeError && (
          <ErrorBanner
            message={analyzeError}
            onDismiss={() => setAnalyzeError(null)}
          />
        )}

        <UploadSection
          sources={state.sources}
          onAddSource={handleAddSource}
          onTogglePrivate={handleToggleSourcePrivate}
          onRenameSource={handleRenameSource}
          onRemoveSource={handleRemoveSource}
          onLoadSampleData={handleLoadSampleData}
          onAnalyze={handleAnalyze}
          isAnalyzing={isAnalyzing}
          hasInsights={state.insights.length > 0}
        />

        <InsightsSection
          insights={state.insights}
          isAnalyzing={isAnalyzing}
          onTogglePrivate={handleToggleInsightPrivate}
          onChallenge={handleChallengeInsight}
        />

        <ChatSection
          hasSources={state.sources.length > 0}
          messages={state.chatMessages}
          isSending={isSendingChat}
          error={chatError}
          onDismissError={() => setChatError(null)}
          onSendQuestion={handleSendQuestion}
        />

        <PlanSection
          hasInsights={state.insights.length > 0}
          plan={state.plan}
          isGenerating={isGeneratingPlan}
          error={planError}
          onDismissError={() => setPlanError(null)}
          onGeneratePlan={handleGeneratePlan}
        />

        <StorySection
          hasPublicData={hasPublicData}
          privateSourcesCount={privateSourcesCount}
          privateInsightsCount={privateInsightsCount}
          story={state.story}
          isGenerating={isGeneratingStory}
          error={storyError}
          onDismissError={() => setStoryError(null)}
          onGenerateStory={handleGenerateStory}
        />
      </main>
    </div>
  );
}
