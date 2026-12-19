"use client";

import type { SourceItem } from "@/lib/types";

interface SourceRowProps {
  source: SourceItem;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onTogglePrivate: (id: string) => void;
  onRename: (id: string, name: string) => void;
  onRemove: (id: string) => void;
}

export function SourceRow({
  source,
  isExpanded,
  onToggleExpand,
  onTogglePrivate,
  onRename,
  onRemove,
}: SourceRowProps) {
  return (
    <li className="rounded-md border border-stone-200 bg-stone-50/60 p-3.5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0 flex-1">
          <label htmlFor={`source-name-${source.id}`} className="sr-only">
            Source name
          </label>
          <input
            id={`source-name-${source.id}`}
            type="text"
            value={source.name}
            onChange={(e) => onRename(source.id, e.target.value)}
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
            onClick={onToggleExpand}
            aria-expanded={isExpanded}
            className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-100"
          >
            {isExpanded ? "Hide" : "Preview"}
          </button>

          <button
            type="button"
            onClick={() => onRemove(source.id)}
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
}
