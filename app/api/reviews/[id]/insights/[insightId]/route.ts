import { requireUser } from "@/lib/auth/current-user";
import { parseValidatedBody } from "@/lib/http";
import { toggleInsightPrivacy } from "@/lib/repo/reviews";
import { toggleInsightPrivacySchema, uuidSchema } from "@/lib/validation";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; insightId: string }> },
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id, insightId } = await context.params;
  if (!uuidSchema.safeParse(id).success || !insightId.trim()) {
    return Response.json({ error: "Insight not found." }, { status: 404 });
  }

  const parsed = await parseValidatedBody(request, toggleInsightPrivacySchema);
  if (!parsed.ok) return parsed.response;

  try {
    const updated = await toggleInsightPrivacy(
      auth.user.id,
      id,
      insightId,
      parsed.data.isPrivate,
    );
    if (!updated) {
      return Response.json({ error: "Insight not found." }, { status: 404 });
    }
    return Response.json({ insight: updated });
  } catch {
    return Response.json(
      { error: "Failed to update insight." },
      { status: 500 },
    );
  }
}
