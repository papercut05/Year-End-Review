import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, verifySessionToken } from "@/lib/auth/session";

const AUTH_PAGES = new Set(["/login", "/signup"]);
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

/** CSRF guard: a state-changing request must come from this site's own origin. */
function isCrossOrigin(request: NextRequest): boolean {
  const origin = request.headers.get("origin");
  if (!origin) {
    return false; // non-browser clients; SameSite=Lax cookies still apply
  }
  try {
    return new URL(origin).host !== request.nextUrl.host;
  } catch {
    return true;
  }
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (isApi && UNSAFE_METHODS.has(request.method) && isCrossOrigin(request)) {
    return NextResponse.json({ error: "Cross-origin request blocked." }, { status: 403 });
  }

  const user = await verifySessionToken(request.cookies.get(SESSION_COOKIE)?.value);

  // Signed-in users don't need the login or signup pages.
  if (AUTH_PAGES.has(pathname)) {
    return user ? NextResponse.redirect(new URL("/app", request.url)) : NextResponse.next();
  }

  // Auth endpoints are public (they create the session).
  if (pathname.startsWith("/api/auth/")) {
    return NextResponse.next();
  }

  if (!user) {
    if (isApi) {
      return NextResponse.json({ error: "Please sign in." }, { status: 401 });
    }
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("next", pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/app/:path*", "/api/:path*", "/login", "/signup"],
};
