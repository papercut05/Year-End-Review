"use client";

import { useRef } from "react";
import type { SourceItem } from "@/lib/types";
import {
  MAX_SOURCE_CHARS,
  MAX_SOURCES,
  validateFileUpload,
} from "@/lib/validation";

interface FileDropzoneProps {
  sourceCount: number;
  onAddSource: (source: SourceItem) => void;
  onError: (message: string | null) => void;
}

export function FileDropzone({
  sourceCount,
  onAddSource,
  onError,
}: FileDropzoneProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);

  async function handleFilesSelected(
    event: React.ChangeEvent<HTMLInputElement>,
  ) {
    onError(null);
    const files = Array.from(event.target.files ?? []);
    if (files.length === 0) return;

    if (sourceCount + files.length > MAX_SOURCES) {
      onError(`You can have at most ${MAX_SOURCES} sources total.`);
      event.target.value = "";
      return;
    }

    for (const file of files) {
      const check = validateFileUpload({ name: file.name, size: file.size });
      if (!check.ok) {
        onError(check.error);
        continue;
      }

      const text = (await file.text()).trim();
      if (!text) {
        onError(`File "${file.name}" has no readable text.`);
        continue;
      }
      if (text.length > MAX_SOURCE_CHARS) {
        onError(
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

  return (
    <div className="flex flex-col justify-between rounded-xl border border-dashed border-stone-300 bg-stone-50/70 p-5">
      <div>
        <h3 className="text-sm font-semibold text-stone-900">Upload files</h3>
        <p className="mt-1 text-xs text-stone-600">
          Supported: journal notes (.md, .txt), expense/activity exports (.csv),
          calendar exports (.ics). Saved privately to your account.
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
  );
}
