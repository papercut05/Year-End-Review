"use client";

import { useRef, useState } from "react";
import type { SourceItem } from "@/lib/types";
import {
  MAX_FILE_SIZE_BYTES,
  MAX_SOURCE_CHARS,
  MAX_SOURCES,
  validateFileUpload,
} from "@/lib/validation";
import { ErrorBanner } from "./StatusBanner";

interface UploadSectionProps {
  sources: SourceItem[];
  onAddSource: (source: SourceItem) => void;
  onTogglePrivate: (id: string) => void;
  onRenameSource: (id: string, name: string) => void;
  onRemoveSource: (id: string) => void;
  onLoadSampleData: () => void;
  onAnalyze: (force?: boolean) => void;
  isAnalyzing: boolean;
  analyzeProgress: string | null;
  hasInsights: boolean;
}

export function UploadSection({
  sources,
  onAddSource,
  onTogglePrivate,
  onRenameSource,
  onRemoveSource,
  onLoadSampleData,
  onAnalyze,
  isAnalyzing,
  analyzeProgress,
  hasInsights,
}: UploadSectionProps) {
  const [pasteName, setPasteName] = useState("");
  const [pasteContent, setPasteContent] = useState("");
  const [pastePrivate, setPastePrivate] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  function handlePasteSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLocalError(null);

    if (sources.length >= MAX_SOURCES) {
      setLocalError(`You can add up to ${MAX_SOURCES} sources.`);
      return;
    }

    const trimmedContent = pasteContent.trim();
    if (!trimmedContent) {
      setLocalError("Please paste some text before adding a source.");
      return;
    }
    if (trimmedContent.length > MAX_SOURCE_CHARS) {
      setLocalError(
        `Pasted text exceeds the ${MAX_SOURCE_CHARS.toLocaleString()} character limit.`,
      );
      return;
    }

    const name =
      pasteName.trim() || `Pasted Note ${sources.length + 1}`;

    onAddSource({
      id: `src-${crypto.randomUUID()}`,
      name,
      content: trimmedContent,
      isPrivate: pastePrivate,
      kind: "paste",
      sizeBytes: new TextEncoder().encode(trimmedContent).length,
      addedAt: new Date().toISOString(),
    });

    setPasteName("");
    setPasteContent("");
    setPastePrivate(false);
  }

  async function handleFilesSelected(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    setLocalError(null);
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    if (sources.length + files.length > MAX_SOURCES) {
      setLocalError(`You can have at most ${MAX_SOURCES} sources total.`);
      event.target.value = "";
      return;
    }

    for (const file of files) {
      const check = validateFileUpload({ name: file.name, size: file.size });
      if (!check.ok) {
        setLocalError(check.error);
        continue;
      }

      const text = (await file.text()).trim();
      if (!text) {
        setLocalError(`File "${file.name}" has no readable text.`);
        continue;
      }
      if (text.length > MAX_SOURCE_CHARS) {
        setLocalError(
          `File "${file.name}" exceeds ${MAX_SOURCE_CHARS.toLocaleString()} characters.`,
        );
        continue;
      }

      onAddSource({
        id: `src-${crypto.randomUUID()}`,
        name: file.name,
        content: text,
        isPrivate: false,
        kind: "file",
        sizeBytes: file.size,
        addedAt: new Date().toISOString(),
      });
    }

    event.target.value = "";
  }

  const totalChars = sources.reduce((sum, s) => sum + s.content.length, 0);
  const privateCount = sources.filter((s) => s.isPrivate).length;

  return (
    <section
      id="upload"
      aria-labelledby="upload-heading"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
        <div>
          <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase">
            Step 1 · Upload Sources
          </span>
          <h2
            id="upload-heading"
            className="mt-1 text-xl font-semibold text-stone-900"
          >
            Bring in your year&apos;s raw records
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Upload <code className="font-mono text-xs">.txt</code>,{" "}
            <code className="font-mono text-xs">.md</code>,{" "}
            <code className="font-mono text-xs">.csv</code>, or{" "}
            <code className="font-mono text-xs">.ics</code> files (up to{" "}
            {Math.round(MAX_FILE_SIZE_BYTES / 1024)} KB each), or paste notes
            below. Mark sensitive sources as Private to exclude them from your
            shareable story.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setLocalError(null);
            onLoadSampleData();
          }}
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-950 transition hover:bg-amber-100"
        >
          Load sample data
        </button>
      </div>

      {localError && (
        <div className="mt-4">
          <ErrorBanner
            message={localError}
            onDismiss={() => setLocalError(null)}
          />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        {/* File upload card */}
        <div className="flex flex-col justify-between rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-5">
          <div>
            <h3 className="text-sm font-semibold text-stone-900">
              Upload files
            </h3>
            <p className="mt-1 text-xs text-stone-600">
              Supported: journal notes (.md, .txt), expense/activity exports
              (.csv), calendar exports (.ics). Saved privately to your account.
            </p>
          </div>

          <div className="mt-4">
            <label
              htmlFor="source-file-input"
              className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-sm font-medium text-white transition hover:bg-stone-800"
            >
              Choose files
            </label>
            <input
              ref={fileInputRef}
              id="source-file-input"
              type="file"
              multiple
              accept=".txt,.md,.csv,.ics,text/plain,text/markdown,text/csv,text/calendar"
              onChange={handleFilesSelected}
              className="sr-only"
            />
          </div>
        </div>

        {/* Paste text form */}
        <form
          onSubmit={handlePasteSubmit}
          className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/70 p-5"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold text-stone-900">
              Or paste text directly
            </h3>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-stone-700">
              <input
                type="checkbox"
                checked={pastePrivate}
                onChange={(e) => setPastePrivate(e.target.checked)}
                className="h-4 w-4 rounded border-stone-300 accent-amber-700"
              />
              Mark private
            </label>
          </div>

          <div>
            <label
              htmlFor="paste-source-name"
              className="block text-xs font-medium text-stone-700"
            >
              Source name
            </label>
            <input
              id="paste-source-name"
              type="text"
              value={pasteName}
              onChange={(e) => setPasteName(e.target.value)}
              placeholder="e.g., Q3 Project Retro"
              maxLength={120}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400"
            />
          </div>

          <div>
            <label
              htmlFor="paste-source-content"
              className="block text-xs font-medium text-stone-700"
            >
              Content
            </label>
            <textarea
              id="paste-source-content"
              rows={3}
              value={pasteContent}
              onChange={(e) => setPasteContent(e.target.value)}
              placeholder="Paste journal entries, retros, or logs..."
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-stone-900 placeholder:text-stone-400"
            />
          </div>

          <button
            type="submit"
            className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-900 transition hover:bg-stone-100"
          >
            Add pasted source
          </button>
        </form>
      </div>

      {/* Sources list */}
      <div className="mt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-semibold text-stone-900">
            Added sources ({sources.length})
          </h3>
          <p className="text-xs text-stone-600">
            {totalChars.toLocaleString()} chars total · {privateCount} private
          </p>
        </div>

        {sources.length === 0 ? (
          <p className="mt-3 rounded-xl border border-stone-200 bg-stone-50 p-4 text-sm text-stone-600">
            No sources yet. Upload a file, paste text, or click{" "}
            <strong>Load sample data</strong> to try the full workflow.
          </p>
        ) : (
          <ul className="mt-3 space-y-2.5" aria-label="Uploaded sources">
            {sources.map((source) => {
              const isExpanded = expandedId === source.id;
              return (
                <li
                  key={source.id}
                  className="rounded-xl border border-stone-200 bg-stone-50/60 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <label
                        htmlFor={`source-name-${source.id}`}
                        className="sr-only"
                      >
                        Source name
                      </label>
                      <input
                        id={`source-name-${source.id}`}
                        type="text"
                        value={source.name}
                        onChange={(e) =>
                          onRenameSource(source.id, e.target.value)
                        }
                        maxLength={120}
                        className="w-full max-w-sm rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-medium text-stone-900 hover:border-stone-300 focus:border-stone-400 focus:bg-white"
                      />
                      <p className="px-1.5 text-xs text-stone-600">
                        {source.content.length.toLocaleString()} chars ·{" "}
                        {(source.sizeBytes / 1024).toFixed(1)} KB
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        aria-pressed={source.isPrivate}
                        onClick={() => onTogglePrivate(source.id)}
                        className={`rounded-full px-3 py-1 text-xs font-medium transition ${
                          source.isPrivate
                            ? "bg-stone-900 text-white"
                            : "border border-stone-300 bg-white text-stone-700 hover:bg-stone-100"
                        }`}
                      >
                        {source.isPrivate ? "Private (excluded from story)" : "Public"}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setExpandedId(isExpanded ? null : source.id)
                        }
                        aria-expanded={isExpanded}
                        className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
                      >
                        {isExpanded ? "Hide" : "Preview"}
                      </button>

                      <button
                        type="button"
                        onClick={() => onRemoveSource(source.id)}
                        aria-label={`Remove ${source.name}`}
                        className="rounded-lg px-2.5 py-1 text-xs font-medium text-rose-700 hover:bg-rose-50"
                      >
                        Remove
                      </button>
                    </div>
                  </div>

                  {isExpanded && (
                    <pre className="mt-3 max-h-48 overflow-auto rounded-lg border border-stone-200 bg-white p-3 font-mono text-xs whitespace-pre-wrap text-stone-700">
                      {source.content}
                    </pre>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-stone-100 pt-5">
        <div aria-live="polite" className="text-xs text-stone-600">
          {isAnalyzing && analyzeProgress ? (
            <span className="font-medium text-amber-900">
              {analyzeProgress}
            </span>
          ) : (
            <span>
              Gemini will ground every insight in direct quotes from these
              sources.
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {hasInsights && (
            <button
              type="button"
              disabled={sources.length === 0 || isAnalyzing}
              onClick={() => onAnalyze(true)}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-800 transition hover:bg-stone-100 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Re-analyze
            </button>
          )}
          <button
            type="button"
            disabled={sources.length === 0 || isAnalyzing}
            onClick={() => onAnalyze(false)}
            className="rounded-xl bg-amber-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-amber-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
          >
            {isAnalyzing ? "Analyzing your year..." : "Analyze my year"}
          </button>
        </div>
      </div>
    </section>
  );
}
