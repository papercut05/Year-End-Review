import { verifyPassword } from "@/lib/auth/password";
import { authErrorResponse, signedInResponse } from "@/lib/auth/respond";
import {
  LOGIN_WINDOW_MINUTES,
  clearLoginFailures,
  isLoginLocked,
  recordLoginFailure,
} from "@/lib/auth/throttle";
import { findUserByEmail } from "@/lib/auth/users";
import { loginSchema } from "@/lib/auth/validation";
import { parseValidatedBody } from "@/lib/http";

const INVALID_CREDENTIALS = "Incorrect email or password.";

export async function POST(request: Request) {
  const parsed = await parseValidatedBody(request, loginSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { email, password } = parsed.data;
  try {
    if (await isLoginLocked(email)) {
      return authErrorResponse(
        `Too many failed attempts. Try again in ${LOGIN_WINDOW_MINUTES} minutes.`,
        429,
      );
    }

    const user = await findUserByEmail(email);
    // Always run bcrypt, even for unknown emails, so timing doesn't reveal which emails exist.
    const valid = await verifyPassword(password, user?.password_hash);
    if (!user || !valid) {
      await recordLoginFailure(email);
      return authErrorResponse(INVALID_CREDENTIALS, 401);
    }

    await clearLoginFailures(email);
    return signedInResponse({ id: user.id, email: user.email });
  } catch (error) {
    console.error("Login failed", error);
    return authErrorResponse("Could not sign you in. Please try again.", 500);
  }
}
