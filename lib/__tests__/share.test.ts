import { beforeEach, describe, expect, it, vi } from "vitest";
import { isValidShareSlug } from "@/lib/validation";

const VALID_REVIEW_ID = "11111111-1111-4111-8111-111111111111";
const VALID_SLUG = "AbCdEfGhIjKlMnOpQrStUv";

describe("isValidShareSlug", () => {
  it("accepts 22-character base64url slugs and rejects invalid formats", () => {
    expect(isValidShareSlug(VALID_SLUG)).toBe(true);
    expect(isValidShareSlug("aB3_-9xYz0123456789AbC")).toBe(true);

    expect(isValidShareSlug("too-short")).toBe(false);
    expect(isValidShareSlug("way-too-long-123456789012345")).toBe(false);
    expect(isValidShareSlug("invalid+chars/12345678")).toBe(false);
    expect(isValidShareSlug("")).toBe(false);
  });
});

describe("/api/reviews/[id]/share", () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it("returns 401 when signed out on POST and DELETE", async () => {
    vi.doMock("@/lib/auth/current-user", () => ({
      requireUser: vi.fn().mockResolvedValue({
        ok: false,
        response: Response.json({ error: "Please sign in." }, { status: 401 }),
      }),
    }));
    vi.doMock("@/lib/repo/reviews", () => ({
      publishStory: vi.fn(),
      unpublishStory: vi.fn(),
    }));

    const route = await import("@/app/api/reviews/[id]/share/route");
    const postRes = await route.POST(
      new Request("http://localhost/api/reviews/1/share", { method: "POST" }),
      { params: Promise.resolve({ id: VALID_REVIEW_ID }) },
    );
    expect(postRes.status).toBe(401);

    const delRes = await route.DELETE(
      new Request("http://localhost/api/reviews/1/share", { method: "DELETE" }),
      { params: Promise.resolve({ id: VALID_REVIEW_ID }) },
    );
    expect(delRes.status).toBe(401);
  });

  it("returns 404 when review is not owned or has no story", async () => {
    vi.doMock("@/lib/auth/current-user", () => ({
      requireUser: vi.fn().mockResolvedValue({
        ok: true,
        user: { id: "user-b", email: "b@example.com", name: null },
      }),
    }));
    vi.doMock("@/lib/repo/reviews", () => ({
      publishStory: vi.fn().mockResolvedValue(null),
      unpublishStory: vi.fn().mockResolvedValue(false),
    }));

    const route = await import("@/app/api/reviews/[id]/share/route");
    const postRes = await route.POST(
      new Request("http://localhost/api/reviews/1/share", { method: "POST" }),
      { params: Promise.resolve({ id: VALID_REVIEW_ID }) },
    );
    expect(postRes.status).toBe(404);

    const delRes = await route.DELETE(
      new Request("http://localhost/api/reviews/1/share", { method: "DELETE" }),
      { params: Promise.resolve({ id: VALID_REVIEW_ID }) },
    );
    expect(delRes.status).toBe(404);
  });

  it("returns 200 with { url, slug } on POST and { ok: true } on DELETE", async () => {
    vi.doMock("@/lib/auth/current-user", () => ({
      requireUser: vi.fn().mockResolvedValue({
        ok: true,
        user: { id: "user-a", email: "a@example.com", name: null },
      }),
    }));
    vi.doMock("@/lib/repo/reviews", () => ({
      publishStory: vi.fn().mockResolvedValue(VALID_SLUG),
      unpublishStory: vi.fn().mockResolvedValue(true),
    }));

    const route = await import("@/app/api/reviews/[id]/share/route");
    const postRes = await route.POST(
      new Request("http://localhost/api/reviews/1/share", { method: "POST" }),
      { params: Promise.resolve({ id: VALID_REVIEW_ID }) },
    );
    expect(postRes.status).toBe(200);
    const postBody = (await postRes.json()) as { slug: string; url: string };
    expect(postBody).toEqual({
      slug: VALID_SLUG,
      url: `/s/${VALID_SLUG}`,
    });

    const delRes = await route.DELETE(
      new Request("http://localhost/api/reviews/1/share", { method: "DELETE" }),
      { params: Promise.resolve({ id: VALID_REVIEW_ID }) },
    );
    expect(delRes.status).toBe(200);
    expect(await delRes.json()).toEqual({ ok: true });
  });
});
