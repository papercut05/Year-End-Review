import { describe, expect, it } from "vitest";
import { hashSources } from "@/lib/sources-hash";
import type { SourceItem } from "@/lib/types";

const base: SourceItem[] = [
  {
    id: "s1",
    name: "Journal.md",
    content: "January was calm.",
    isPrivate: false,
    kind: "file",
    sizeBytes: 17,
    addedAt: "2026-12-19T00:00:00.000Z",
  },
];

describe("hashSources", () => {
  it("produces a deterministic SHA-256 hex digest", async () => {
    const h1 = await hashSources(base);
    const h2 = await hashSources([
      { ...base[0], addedAt: "2026-12-20T00:00:00.000Z" },
    ]);
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
  });

  it("changes hash when name, content, or privacy flag changes", async () => {
    const hBase = await hashSources(base);
    const hName = await hashSources([{ ...base[0], name: "Renamed.md" }]);
    const hContent = await hashSources([
      { ...base[0], content: "January was busy." },
    ]);
    const hPrivate = await hashSources([{ ...base[0], isPrivate: true }]);

    expect(hName).not.toBe(hBase);
    expect(hContent).not.toBe(hBase);
    expect(hPrivate).not.toBe(hBase);
  });
});
