"use client";

import { useState } from "react";
import type { SourceItem } from "@/lib/types";
import { SourceRow } from "./SourceRow";

interface SourceListProps {
  sources: SourceItem[];
  onTogglePrivate: (id: string) => void;
  onRenameSource: (id: string, name: string) => void;
  onRemoveSource: (id: string) => void;
}

export function SourceList({
  sources,
  onTogglePrivate,
  onRenameSource,
  onRemoveSource,
}: SourceListProps) {
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const totalChars = sources.reduce((sum, s) => sum + s.content.length, 0);
  const privateCount = sources.filter((s) => s.isPrivate).length;

  return (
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
          {sources.map((source) => (
            <SourceRow
              key={source.id}
              source={source}
              isExpanded={expandedId === source.id}
              onToggleExpand={() =>
                setExpandedId(expandedId === source.id ? null : source.id)
              }
              onTogglePrivate={onTogglePrivate}
              onRename={onRenameSource}
              onRemove={onRemoveSource}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
