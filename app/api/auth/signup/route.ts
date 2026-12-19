import { SIGNUP_MAX_PER_HOUR, allowPerIpPerHour, clientIp } from "@/lib/auth/guest";
import { hashPassword } from "@/lib/auth/password";
import { authErrorResponse, signedInResponse } from "@/lib/auth/respond";
import { createUser } from "@/lib/auth/users";
import { signupSchema } from "@/lib/auth/validation";
import { parseValidatedBody } from "@/lib/http";

export async function POST(request: Request) {
  const parsed = await parseValidatedBody(request, signupSchema);
  if (!parsed.ok) {
    return parsed.response;
  }

  const { email, password, name } = parsed.data;
  try {
    if (!(await allowPerIpPerHour("signup", clientIp(request.headers), SIGNUP_MAX_PER_HOUR))) {
      return authErrorResponse("Too many sign-ups from this network. Please try again later.", 429);
    }
    const user = await createUser({
      email,
      passwordHash: await hashPassword(password),
      name: name || undefined,
    });
    if (!user) {
      return authErrorResponse("An account with this email already exists. Try logging in.", 409);
    }
    return signedInResponse(user, 201);
  } catch (error) {
    console.error("Signup failed", error);
    return authErrorResponse("Could not create your account. Please try again.", 500);
  }
}
