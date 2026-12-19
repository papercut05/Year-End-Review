import { requireUser } from "@/lib/auth/current-user";
import { publishStory, unpublishStory } from "@/lib/repo/reviews";
import { uuidSchema } from "@/lib/validation";

export async function POST(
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
    const slug = await publishStory(auth.user.id, id);
    if (!slug) {
      return Response.json(
        { error: "No story found for this review." },
        { status: 404 },
      );
    }
    return Response.json({ slug, url: `/s/${slug}` });
  } catch {
    return Response.json(
      { error: "Failed to create share link." },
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
    const ok = await unpublishStory(auth.user.id, id);
    if (!ok) {
      return Response.json({ error: "Review not found." }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "Failed to stop sharing." },
      { status: 500 },
    );
  }
}
