import { NextResponse } from "next/server";
import {
  SESSION_COOKIE,
  createSessionToken,
  sessionCookieOptions,
  type SessionUser,
} from "./session";

/** JSON response that also sets the session cookie for the given user. */
export async function signedInResponse(
  user: SessionUser,
  status = 200,
): Promise<NextResponse> {
  const response = NextResponse.json({ user: { email: user.email } }, { status });
  response.cookies.set(SESSION_COOKIE, await createSessionToken(user), sessionCookieOptions());
  return response;
}

export function authErrorResponse(message: string, status: number): NextResponse {
  return NextResponse.json({ error: message }, { status });
}
