import type { z } from "zod";
import { formatZodError } from "./validation";

export async function parseValidatedBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<{ ok: true; data: T } | { ok: false; response: Response }> {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return {
      ok: false,
      response: Response.json(
        { error: "Request body must be valid JSON." },
        { status: 400 },
      ),
    };
  }

  const parsed = schema.safeParse(rawBody);
  if (!parsed.success) {
    return {
      ok: false,
      response: Response.json(
        { error: formatZodError(parsed.error) },
        { status: 400 },
      ),
    };
  }

  return { ok: true, data: parsed.data };
}
