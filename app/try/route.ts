import { NextResponse, type NextRequest } from "next/server";
import { getCurrentUser } from "@/lib/auth/current-user";
import { allowGuestCreation, clientIp, createGuestUser } from "@/lib/auth/guest";
import { userExists } from "@/lib/auth/users";
import { SESSION_COOKIE, createSessionToken, sessionCookieOptions } from "@/lib/auth/session";

/**
 * GET /try: one-click entry without an account (for evaluators and first-time visitors).
 * Creates a private guest workspace, signs it in, and lands on the app.
 * Each guest is a normal user row, so all ownership checks and AI rate limits still apply.
 */
export async function GET(request: NextRequest) {
  const appUrl = new URL("/app", request.url);

  // Reuse a live session, but not one whose account no longer exists (stateless JWT).
  const current = await getCurrentUser();
  if (current && (await userExists(current.id))) {
    return NextResponse.redirect(appUrl, 303);
  }

  if (!(await allowGuestCreation(clientIp(request.headers)))) {
    return NextResponse.json(
      { error: "Too many guest sessions from this network. Please try again later or sign up." },
      { status: 429 },
    );
  }

  const guest = await createGuestUser();
  const response = NextResponse.redirect(appUrl, 303);
  response.cookies.set(SESSION_COOKIE, await createSessionToken(guest), sessionCookieOptions());
  return response;
}
