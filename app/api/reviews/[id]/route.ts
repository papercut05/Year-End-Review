import { requireUser } from "@/lib/auth/current-user";
import { deleteReview, getReviewState } from "@/lib/repo/reviews";
import { uuidSchema } from "@/lib/validation";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  try {
    const state = await getReviewState(auth.user.id, id);
    if (!state) {
      return Response.json({ error: "Review not found." }, { status: 404 });
    }
    return Response.json({ state });
  } catch {
    return Response.json(
      { error: "Failed to load review." },
      { status: 500 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  try {
    const deleted = await deleteReview(auth.user.id, id);
    if (!deleted) {
      return Response.json({ error: "Review not found." }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "Failed to delete review." },
      { status: 500 },
    );
  }
}
