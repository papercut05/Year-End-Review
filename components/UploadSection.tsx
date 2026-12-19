"use client";

import { useState } from "react";
import type { SourceItem } from "@/lib/types";
import { MAX_FILE_SIZE_BYTES } from "@/lib/validation";
import { ErrorBanner } from "./StatusBanner";
import { FileDropzone } from "./upload/FileDropzone";
import { PasteSourceForm } from "./upload/PasteSourceForm";
import { SourceList } from "./upload/SourceList";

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
  const [localError, setLocalError] = useState<string | null>(null);

  return (
    <section id="upload" aria-labelledby="upload-heading" className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
        <div>
          <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase">Step 1 · Upload Sources</span>
          <h2 id="upload-heading" className="mt-1 text-xl font-semibold text-stone-900">
            Bring in your year&apos;s raw records
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Upload <code className="font-mono text-xs">.txt</code>, <code className="font-mono text-xs">.md</code>,{" "}
            <code className="font-mono text-xs">.csv</code>, or <code className="font-mono text-xs">.ics</code> files (up to{" "}
            {Math.round(MAX_FILE_SIZE_BYTES / 1024)} KB each), or paste notes below. Mark sensitive sources as Private to exclude them from your shareable story.
          </p>
        </div>

        <button
          type="button"
          onClick={() => { setLocalError(null); onLoadSampleData(); }}
          className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-sm font-medium text-amber-950 transition hover:bg-amber-100"
        >
          Load sample data
        </button>
      </div>

      {localError && (
        <div className="mt-4">
          <ErrorBanner message={localError} onDismiss={() => setLocalError(null)} />
        </div>
      )}

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <FileDropzone sourceCount={sources.length} onAddSource={onAddSource} onError={setLocalError} />
        <PasteSourceForm sourceCount={sources.length} onAddSource={onAddSource} onError={setLocalError} />
      </div>

      <SourceList
        sources={sources}
        onTogglePrivate={onTogglePrivate}
        onRenameSource={onRenameSource}
        onRemoveSource={onRemoveSource}
      />

      <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-stone-100 pt-5">
        <div aria-live="polite" className="text-xs text-stone-600">
          {isAnalyzing && analyzeProgress ? (
            <span className="font-medium text-amber-900">{analyzeProgress}</span>
          ) : (
            <span>Gemini will ground every insight in direct quotes from these sources.</span>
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
