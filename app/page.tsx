import Link from "next/link";
import { Suspense } from "react";
import { getCurrentUser } from "@/lib/auth/current-user";

const FEATURES = [
  {
    title: "Evidence for every insight",
    body: "Patterns, turning points and blind spots, each quoting the exact line from your notes, calendar or spending, with an honest confidence level.",
  },
  {
    title: "Ask and push back",
    body: "Ask “which months drained me most, and why?”, then challenge any conclusion and watch it get re-checked against your data.",
  },
  {
    title: "A plan and a story",
    body: "Turn the findings into a realistic plan for next year and a shareable story. Anything you mark private is removed on the server first.",
  },
];

async function LandingActions() {
  const user = await getCurrentUser();

  return (
    <div className="mt-8 flex flex-wrap gap-3">
      {user ? (
        <Link
          href="/app"
          className="rounded-lg bg-stone-900 px-5 py-3 font-semibold text-white hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2"
        >
          Open your year
        </Link>
      ) : (
        <>
          {/* Plain <a>, not <Link>: /try creates a guest session and must not be prefetched. */}
          <a
            href="/try"
            className="rounded-lg bg-stone-900 px-5 py-3 font-semibold text-white hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2"
          >
            Try it now, no sign-up
          </a>
          <Link
            href="/signup"
            className="rounded-lg border border-stone-300 bg-white px-5 py-3 font-semibold text-stone-900 hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2"
          >
            Create an account
          </Link>
          <Link
            href="/login"
            className="rounded-lg border border-stone-300 bg-white px-5 py-3 font-semibold text-stone-900 hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2"
          >
            Log in
          </Link>
        </>
      )}
    </div>
  );
}

export default function LandingPage() {
  return (
    <main id="main-content" tabIndex={-1} className="mx-auto max-w-5xl px-6 py-16 outline-none">
      <p className="font-display text-lg text-stone-900">Year-in-Review Analyst</p>
      <h1 className="mt-20 max-w-3xl text-4xl font-medium tracking-tight text-stone-900 sm:text-5xl">
        Turn a year of notes, calendars and spending into an honest reflection.
      </h1>
      <p className="mt-5 max-w-2xl text-lg text-stone-700">
        Bring journal entries, calendar exports, expense CSVs or project logs. Gemini finds what
        actually happened, shows its evidence, and says so plainly when the evidence is thin.
      </p>

      <Suspense
        fallback={
          <div className="mt-8 h-12 w-56 animate-pulse rounded-lg bg-stone-200" />
        }
      >
        <LandingActions />
      </Suspense>

      <section aria-labelledby="features-heading" className="mt-16">
        <h2 id="features-heading" className="sr-only">
          Features
        </h2>
        <ul className="grid gap-6 sm:grid-cols-3">
          {FEATURES.map((feature) => (
            <li key={feature.title} className="rounded-md border border-stone-200 bg-white p-6">
              <h3 className="font-semibold text-stone-900">{feature.title}</h3>
              <p className="mt-2 text-sm text-stone-700">{feature.body}</p>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}
