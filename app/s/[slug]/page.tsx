import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getPublishedStory } from "@/lib/repo/reviews";
import { isValidShareSlug } from "@/lib/validation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  if (!isValidShareSlug(slug)) {
    return { title: "Story not found · Year-in-Review Analyst" };
  }

  const story = await getPublishedStory(slug);
  if (!story) {
    return { title: "Story not found · Year-in-Review Analyst" };
  }

  return {
    title: `${story.title} · Year-in-Review Analyst`,
    description: story.subtitle || "A shared year-in-review story.",
    openGraph: {
      title: story.title,
      description: story.subtitle || "A shared year-in-review story.",
      type: "article",
    },
  };
}

async function SharedStoryContent({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!isValidShareSlug(slug)) {
    notFound();
  }

  const story = await getPublishedStory(slug);
  if (!story) {
    notFound();
  }

  const publishedDate = new Date(story.createdAt).toLocaleDateString("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
  });

  return (
    <article className="rounded-2xl border border-stone-200 bg-white p-8 shadow-xs">
      <header className="border-b border-stone-100 pb-6">
        <p className="text-xs font-semibold tracking-wider text-amber-800 uppercase">
          Year-in-Review Story · Published {publishedDate}
        </p>
        <h1 className="mt-2 text-3xl font-bold tracking-tight text-stone-900">
          {story.title}
        </h1>
        {story.subtitle && (
          <p className="mt-2 text-base font-medium text-stone-600">
            {story.subtitle}
          </p>
        )}
      </header>

      <div className="mt-6 space-y-4 text-base leading-relaxed whitespace-pre-wrap text-stone-800">
        {story.body}
      </div>

      {story.highlights.length > 0 && (
        <section
          aria-labelledby="shared-highlights-heading"
          className="mt-8 border-t border-stone-100 pt-6"
        >
          <h2
            id="shared-highlights-heading"
            className="text-xs font-semibold tracking-wider text-stone-600 uppercase"
          >
            Key Highlights
          </h2>
          <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm text-stone-800">
            {story.highlights.map((item, idx) => (
              <li key={idx}>{item}</li>
            ))}
          </ul>
        </section>
      )}
    </article>
  );
}

export default function SharedStoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className="mx-auto max-w-3xl px-4 py-12 outline-none sm:px-6"
    >
      <Suspense
        fallback={
          <div className="h-64 animate-pulse rounded-2xl border border-stone-200 bg-stone-100">
            <span className="sr-only">Loading shared story...</span>
          </div>
        }
      >
        <SharedStoryContent params={params} />
      </Suspense>

      <footer className="mt-8 text-center text-xs text-stone-600">
        Created with{" "}
        <Link href="/" className="font-semibold text-amber-900 hover:underline">
          Year-in-Review Analyst
        </Link>
        . Private sources and private insights were excluded before this story
        was written.
      </footer>
    </main>
  );
}
