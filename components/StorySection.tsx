"use client";

import { useState } from "react";
import type { StoryResult } from "@/lib/types";
import { ErrorBanner } from "./StatusBanner";

type StoryTone = "reflective" | "candid" | "celebratory";

interface StorySectionProps {
  hasPublicData: boolean;
  privateSourcesCount: number;
  privateInsightsCount: number;
  story: StoryResult | null;
  isGenerating: boolean;
  isSharing: boolean;
  error: string | null;
  onDismissError: () => void;
  onGenerateStory: (tone: StoryTone) => void;
  onPublishStory: () => Promise<string | null>;
  onUnpublishStory: () => Promise<void>;
}

export function StorySection({
  hasPublicData,
  privateSourcesCount,
  privateInsightsCount,
  story,
  isGenerating,
  isSharing,
  error,
  onDismissError,
  onGenerateStory,
  onPublishStory,
  onUnpublishStory,
}: StorySectionProps) {
  const [tone, setTone] = useState<StoryTone>("reflective");
  const [copied, setCopied] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [shareStatus, setShareStatus] = useState<string>("");

  async function handleCopy() {
    if (!story) return;
    const text = [
      story.title,
      story.subtitle,
      "",
      story.narrative,
      "",
      "Highlights:",
      ...story.highlights.map((h) => `- ${h}`),
    ].join("\n");

    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  async function handleCreateShareLink() {
    setShareStatus("Creating public share link...");
    const slug = await onPublishStory();
    if (slug) {
      setShareStatus("Share link is live. Anyone with the link can read this story.");
    } else {
      setShareStatus("");
    }
  }

  async function handleCopyShareLink() {
    if (!story?.shareSlug) return;
    const shareUrl = `${window.location.origin}/s/${story.shareSlug}`;
    await navigator.clipboard.writeText(shareUrl);
    setCopiedLink(true);
    setShareStatus("Share link copied to clipboard.");
    setTimeout(() => setCopiedLink(false), 2000);
  }

  async function handleStopSharing() {
    setShareStatus("Removing public share link...");
    await onUnpublishStory();
    setShareStatus("Share link disabled. The link now returns 404.");
  }

  return (
    <section
      id="story"
      aria-labelledby="story-heading"
      className="rounded-2xl border border-stone-200 bg-white p-6 shadow-xs"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-stone-100 pb-5">
        <div>
          <span className="text-xs font-semibold tracking-wider text-amber-800 uppercase">
            Step 5 · Shareable Story
          </span>
          <h2
            id="story-heading"
            className="mt-1 text-xl font-semibold text-stone-900"
          >
            Write a year-in-review story you can share
          </h2>
          <p className="mt-1 text-sm text-stone-600">
            Private sources and private insights are stripped on the server{" "}
            <strong>before</strong> Gemini is called.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label htmlFor="story-tone-select" className="sr-only">
            Story tone
          </label>
          <select
            id="story-tone-select"
            value={tone}
            onChange={(e) => setTone(e.target.value as StoryTone)}
            className="rounded-xl border border-stone-300 bg-white px-3 py-2 text-sm text-stone-800"
          >
            <option value="reflective">Reflective</option>
            <option value="candid">Candid</option>
            <option value="celebratory">Celebratory</option>
          </select>

          <button
            type="button"
            disabled={!hasPublicData || isGenerating}
            onClick={() => onGenerateStory(tone)}
            className="rounded-xl bg-stone-900 px-4 py-2 text-sm font-semibold text-white transition hover:bg-stone-800 disabled:cursor-not-allowed disabled:bg-stone-300 disabled:text-stone-500"
          >
            {isGenerating
              ? "Writing story..."
              : story
                ? "Rewrite story"
                : "Write shareable story"}
          </button>
        </div>
      </div>

      <div className="mt-4 rounded-xl border border-stone-200 bg-stone-50 px-4 py-3 text-xs text-stone-700">
        <strong>Privacy filter active:</strong> {privateSourcesCount} private{" "}
        {privateSourcesCount === 1 ? "source" : "sources"} and{" "}
        {privateInsightsCount} private{" "}
        {privateInsightsCount === 1 ? "insight" : "insights"} will be removed
        server-side before generating.
      </div>

      {error && (
        <div className="mt-4">
          <ErrorBanner message={error} onDismiss={onDismissError} />
        </div>
      )}

      {isGenerating ? (
        <div
          aria-live="polite"
          className="mt-6 h-56 animate-pulse rounded-2xl border border-stone-200 bg-stone-100"
        >
          <span className="sr-only">Writing your shareable story...</span>
        </div>
      ) : !story ? (
        <p className="mt-6 rounded-xl border border-stone-200 bg-stone-50 p-5 text-sm text-stone-600">
          {hasPublicData
            ? "Click Write shareable story to draft a clean, shareable recap."
            : "Add at least one public source or insight to generate a shareable story."}
        </p>
      ) : (
        <article className="mt-6 rounded-2xl border border-stone-200 bg-stone-50/70 p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-2xl font-bold text-stone-900">
                {story.title}
              </h3>
              <p className="mt-1 text-sm font-medium text-stone-600">
                {story.subtitle}
              </p>
            </div>

            <button
              type="button"
              onClick={handleCopy}
              className="rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-900 transition hover:bg-stone-100"
            >
              {copied ? "Copied!" : "Copy"}
            </button>
          </div>

          <div className="mt-5 space-y-4 text-sm leading-relaxed whitespace-pre-wrap text-stone-800">
            {story.narrative}
          </div>

          <div className="mt-6 border-t border-stone-200 pt-4">
            <h4 className="text-xs font-semibold tracking-wide text-stone-600 uppercase">
              Key Highlights
            </h4>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-stone-800">
              {story.highlights.map((item, index) => (
                <li key={index}>{item}</li>
              ))}
            </ul>
          </div>

          {(story.redactedSourcesCount > 0 || story.redactedInsightsCount > 0) && (
            <p className="mt-4 text-xs text-stone-600">
              Server redacted {story.redactedSourcesCount} private{" "}
              {story.redactedSourcesCount === 1 ? "source" : "sources"} and{" "}
              {story.redactedInsightsCount} private/private-backed{" "}
              {story.redactedInsightsCount === 1 ? "insight" : "insights"} before
              sending to Gemini.
            </p>
          )}

          <div className="mt-6 border-t border-stone-200 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-xs text-stone-600">
                This story was already privacy-filtered when it was generated.
              </p>

              <div className="flex flex-wrap items-center gap-2">
                {!story.shareSlug ? (
                  <button
                    type="button"
                    disabled={isSharing}
                    onClick={() => void handleCreateShareLink()}
                    className="rounded-xl bg-amber-700 px-3.5 py-1.5 text-xs font-semibold text-white transition hover:bg-amber-800 disabled:bg-stone-300"
                  >
                    {isSharing ? "Publishing..." : "Create share link"}
                  </button>
                ) : (
                  <>
                    <a
                      href={`/s/${story.shareSlug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-lg border border-stone-300 bg-white px-3 py-1.5 font-mono text-xs text-stone-800 hover:bg-stone-100"
                    >
                      /s/{story.shareSlug}
                    </a>
                    <button
                      type="button"
                      onClick={() => void handleCopyShareLink()}
                      className="rounded-xl border border-stone-300 bg-white px-3 py-1.5 text-xs font-semibold text-stone-900 hover:bg-stone-100"
                    >
                      {copiedLink ? "Link copied!" : "Copy link"}
                    </button>
                    <button
                      type="button"
                      disabled={isSharing}
                      onClick={() => void handleStopSharing()}
                      className="rounded-xl border border-rose-300 bg-white px-3 py-1.5 text-xs font-semibold text-rose-800 hover:bg-rose-50 disabled:opacity-50"
                    >
                      {isSharing ? "Stopping..." : "Stop sharing"}
                    </button>
                  </>
                )}
              </div>
            </div>

            <p aria-live="polite" className="mt-2 text-xs text-stone-600">
              {shareStatus}
            </p>
          </div>
        </article>
      )}
    </section>
  );
}
