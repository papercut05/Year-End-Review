import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchJson, postJson } from "@/lib/api-client";

describe("api-client", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("surfaces JSON error message on non-OK response", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
          status: 429,
          headers: { "Content-Type": "application/json" },
        }),
      ),
    );

    await expect(postJson("/api/analyze", { reviewId: "1" })).rejects.toThrow(
      "Rate limit exceeded",
    );
  });

  it("falls back to generic message when error body is not JSON", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response("<html>Bad Gateway</html>", {
          status: 502,
          headers: { "Content-Type": "text/html" },
        }),
      ),
    );

    await expect(fetchJson("/api/reviews")).rejects.toThrow(
      "Request failed with status 502.",
    );
  });

  it("aborts and throws timeout message when request exceeds timeoutMs", async () => {
    vi.useFakeTimers();

    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(
        (_url: string, init?: RequestInit) =>
          new Promise((_resolve, reject) => {
            init?.signal?.addEventListener("abort", () => {
              const err = new Error("Aborted");
              err.name = "AbortError";
              reject(err);
            });
          }),
      ),
    );

    const pending = postJson("/api/analyze", { reviewId: "1" }, 50);
    const assertion = expect(pending).rejects.toThrow(
      "Request timed out after 90 seconds. Please try again.",
    );
    await vi.advanceTimersByTimeAsync(60);
    await assertion;
  });
});
