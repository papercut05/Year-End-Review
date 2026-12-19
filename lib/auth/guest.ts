import { randomBytes, randomUUID } from "node:crypto";
import { getDb } from "@/lib/db";
import { hashPassword } from "./password";
import { createUser } from "./users";
import type { SessionUser } from "./session";

/** Guest accounts live on their own domain so they are easy to spot and clean up. */
export const GUEST_EMAIL_DOMAIN = "guest.yearinreview.app";
export const GUEST_MAX_PER_HOUR = 30;
export const SIGNUP_MAX_PER_HOUR = 10;

export function isGuestEmail(email: string): boolean {
  return email.endsWith(`@${GUEST_EMAIL_DOMAIN}`);
}

/** First hop of x-forwarded-for (set by Vercel), or a shared bucket when absent. */
export function clientIp(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip") || "unknown";
}

/**
 * Counts one event of `kind` for this IP and reports whether it is within the hourly cap.
 * Used for guest creation and signups, so a script cannot mint unlimited accounts
 * (each of which would get its own AI quota) or probe which emails are registered.
 */
export async function allowPerIpPerHour(kind: string, ip: string, max: number): Promise<boolean> {
  const sql = getDb();
  const subject = `ip:${ip}`;
  // One atomic round trip: insert only while the hourly count is under the cap.
  const [row] = await sql<{ inserted: number }[]>`
    with recent as (
      select count(*)::int as count from usage_events
      where subject = ${subject} and kind = ${kind}
        and created_at > now() - interval '1 hour'
    ), ins as (
      insert into usage_events (subject, kind)
      select ${subject}, ${kind} from recent where recent.count < ${max}
      returning 1
    )
    select count(*)::int as inserted from ins
  `;
  return (row?.inserted ?? 0) > 0;
}

export function allowGuestCreation(ip: string): Promise<boolean> {
  return allowPerIpPerHour("guest_create", ip, GUEST_MAX_PER_HOUR);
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
