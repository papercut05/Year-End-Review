"use client";

import { useState } from "react";
import type { SourceItem } from "@/lib/types";
import { MAX_SOURCE_CHARS, MAX_SOURCES } from "@/lib/validation";

interface PasteSourceFormProps {
  sourceCount: number;
  onAddSource: (source: SourceItem) => void;
  onError: (message: string | null) => void;
}

export function PasteSourceForm({
  sourceCount,
  onAddSource,
  onError,
}: PasteSourceFormProps) {
  const [pasteName, setPasteName] = useState("");
  const [pasteContent, setPasteContent] = useState("");
  const [pastePrivate, setPastePrivate] = useState(false);

  function handlePasteSubmit(event: React.FormEvent) {
    event.preventDefault();
    onError(null);

    if (sourceCount >= MAX_SOURCES) {
      onError(`You can add up to ${MAX_SOURCES} sources.`);
      return;
    }

    const trimmedContent = pasteContent.trim();
    if (!trimmedContent) {
      onError("Please paste some text before adding a source.");
      return;
    }
    if (trimmedContent.length > MAX_SOURCE_CHARS) {
      onError(
        `Pasted text exceeds the ${MAX_SOURCE_CHARS.toLocaleString()} character limit.`,
      );
      return;
    }

    const name = pasteName.trim() || `Pasted Note ${sourceCount + 1}`;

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

  return (
    <form
      onSubmit={handlePasteSubmit}
      className="space-y-3 rounded-md border border-stone-200 bg-stone-50/70 p-5"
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
            className="h-4 w-4 rounded border-stone-300 accent-accent-700"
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
        className="rounded-md border border-stone-300 bg-white px-4 py-2 text-sm font-medium text-stone-900 transition hover:bg-stone-100"
      >
        Add pasted source
      </button>
    </form>
  );
}
