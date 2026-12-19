import type { SourceItem } from "./types";

/**
 * Computes a deterministic SHA-256 hex digest of source names, contents,
 * and privacy flags using Web Crypto (works in browser and Node 20+).
 */
export async function hashSources(sources: SourceItem[]): Promise<string> {
  const payload = JSON.stringify(
    sources.map((s) => ({
      name: s.name,
      content: s.content,
      isPrivate: s.isPrivate,
    })),
  );
  const bytes = new TextEncoder().encode(payload);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
}
