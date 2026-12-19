import { randomBytes, randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { hashPassword } from "./password";
import { createUser } from "./users";
import type { SessionUser } from "./session";

/** Guest accounts live on their own domain so they are easy to spot and clean up. */
export const GUEST_EMAIL_DOMAIN = "guest.yearinreview.app";
export const GUEST_MAX_PER_HOUR = 30;

export function isGuestEmail(email: string): boolean {
  return email.endsWith(`@${GUEST_EMAIL_DOMAIN}`);
}

/** First hop of x-forwarded-for (set by Vercel), or a shared bucket when absent. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip") || "unknown";
}

/**
 * Records one guest creation for this IP and reports whether it is within the hourly cap.
 * Stops a script from minting unlimited accounts (each with its own AI quota).
 */
export async function allowGuestCreation(ip: string): Promise<boolean> {
  const sql = getDb();
  const subject = `guest:${ip}`;
  const [row] = await sql<{ count: number }[]>`
    select count(*)::int as count from usage_events
    where subject = ${subject} and kind = 'guest_create'
      and created_at > now() - interval '1 hour'
  `;
  if ((row?.count ?? 0) >= GUEST_MAX_PER_HOUR) {
    return false;
  }
  await sql`insert into usage_events (subject, kind) values (${subject}, 'guest_create')`;
  return true;
}

/**
 * Creates an isolated guest account. Its password is random and never shown,
 * so the account can only be used through the session cookie issued now.
 */
export async function createGuestUser(): Promise<SessionUser> {
  const email = `guest-${randomUUID()}@${GUEST_EMAIL_DOMAIN}`;
  const passwordHash = await hashPassword(randomBytes(32).toString("base64url"));
  const user = await createUser({ email, passwordHash, name: "Guest" });
  if (!user) {
    throw new Error("Could not create a guest account.");
  }
  return user;
}
