import { beforeAll, describe, expect, it } from "vitest";
import { hashPassword, verifyPassword } from "@/lib/auth/password";
import { createSessionToken, verifySessionToken } from "@/lib/auth/session";
import { loginSchema, signupSchema } from "@/lib/auth/validation";

beforeAll(() => {
  process.env.AUTH_SECRET = "test-secret-that-is-definitely-longer-than-32-chars";
});

describe("password hashing", () => {
  it("verifies the right password and rejects a wrong one", async () => {
    const hash = await hashPassword("correct horse battery");
    expect(hash).not.toContain("correct horse");
    expect(await verifyPassword("correct horse battery", hash)).toBe(true);
    expect(await verifyPassword("wrong password", hash)).toBe(false);
  });

  it("returns false (without throwing) when the user does not exist", async () => {
    expect(await verifyPassword("anything", null)).toBe(false);
  });
});

describe("session tokens", () => {
  const user = { id: "8f2b7c1e-0000-4000-8000-000000000001", email: "a@example.com" };

  it("round-trips the user", async () => {
    const token = await createSessionToken(user);
    expect(await verifySessionToken(token)).toEqual(user);
  });

  it("rejects missing, tampered and expired tokens", async () => {
    expect(await verifySessionToken(undefined)).toBeNull();

    const token = await createSessionToken(user);
    const [header, payload, signature] = token.split(".");
    const tamperedSig = signature.slice(0, -2) + (signature.endsWith("AA") ? "BB" : "AA");
    expect(await verifySessionToken(`${header}.${payload}.${tamperedSig}`)).toBeNull();

    const expired = await createSessionToken(user, -60);
    expect(await verifySessionToken(expired)).toBeNull();
  });

  it("rejects tokens signed with a different secret", async () => {
    const token = await createSessionToken(user);
    process.env.AUTH_SECRET = "a-completely-different-secret-of-enough-length";
    expect(await verifySessionToken(token)).toBeNull();
    process.env.AUTH_SECRET = "test-secret-that-is-definitely-longer-than-32-chars";
  });
});

describe("auth validation", () => {
  it("normalises email to lower case", () => {
    const parsed = signupSchema.parse({ email: "  Mixed@Example.COM ", password: "longenough" });
    expect(parsed.email).toBe("mixed@example.com");
  });

  it("rejects short and over-long passwords and bad emails", () => {
    expect(signupSchema.safeParse({ email: "a@b.co", password: "short" }).success).toBe(false);
    expect(signupSchema.safeParse({ email: "a@b.co", password: "x".repeat(73) }).success).toBe(false);
    expect(loginSchema.safeParse({ email: "not-an-email", password: "x" }).success).toBe(false);
  });
});
