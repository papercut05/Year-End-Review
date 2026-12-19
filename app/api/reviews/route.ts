import { requireUser } from "@/lib/auth/current-user";
import { parseValidatedBody } from "@/lib/http";
import { createReview, listReviews } from "@/lib/repo/reviews";
import { createReviewSchema } from "@/lib/validation";

export async function GET() {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  try {
    const reviews = await listReviews(auth.user.id);
    return Response.json({ reviews });
  } catch {
    return Response.json(
      { error: "Failed to load reviews." },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const parsed = await parseValidatedBody(request, createReviewSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const review = await createReview(auth.user.id, parsed.data);
    return Response.json({ review }, { status: 201 });
  } catch {
    return Response.json(
      { error: "Failed to create review." },
      { status: 500 },
    );
  }
}
