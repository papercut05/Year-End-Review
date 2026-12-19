import { requireUser } from "@/lib/auth/current-user";
import { parseValidatedBody } from "@/lib/http";
import { saveSources } from "@/lib/repo/reviews";
import type { SourceItem } from "@/lib/types";
import { saveSourcesSchema, uuidSchema } from "@/lib/validation";

export async function PUT(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const auth = await requireUser();
  if (!auth.ok) return auth.response;

  const { id } = await context.params;
  if (!uuidSchema.safeParse(id).success) {
    return Response.json({ error: "Review not found." }, { status: 404 });
  }

  const parsed = await parseValidatedBody(request, saveSourcesSchema);
  if (!parsed.ok) return parsed.response;

  try {
    const sources: SourceItem[] = parsed.data.sources.map((s) => ({
      ...s,
      kind: s.kind ?? "paste",
      sizeBytes:
        s.sizeBytes ?? new TextEncoder().encode(s.content).length,
      addedAt: s.addedAt ?? new Date().toISOString(),
    }));

    const ok = await saveSources(auth.user.id, id, sources);
    if (!ok) {
      return Response.json({ error: "Review not found." }, { status: 404 });
    }
    return Response.json({ ok: true });
  } catch {
    return Response.json(
      { error: "Failed to save sources." },
      { status: 500 },
    );
  }
}
