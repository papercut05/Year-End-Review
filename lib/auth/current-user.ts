import { cookies } from "next/headers";
import { SESSION_COOKIE, verifySessionToken, type SessionUser } from "./session";

/** The signed-in user for the current request (server components and route handlers). */
export async function getCurrentUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  return verifySessionToken(cookieStore.get(SESSION_COOKIE)?.value);
}

/**
 * For route handlers: returns the user, or a ready 401 response.
 * proxy.ts already blocks signed-out requests; this is defence in depth.
 */
export async function requireUser(): Promise<
  { ok: true; user: SessionUser } | { ok: false; response: Response }
> {
  const user = await getCurrentUser();
  if (!user) {
    return {
      ok: false,
      response: Response.json({ error: "Please sign in." }, { status: 401 }),
    };
  }
  return { ok: true, user };
}
