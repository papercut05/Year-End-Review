import { isGuestEmail } from "@/lib/auth/guest";
import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { YearInReviewApp } from "@/components/YearInReviewApp";
import { getCurrentUser } from "@/lib/auth/current-user";

export const metadata: Metadata = { title: "Your year · Year-in-Review Analyst" };

async function AuthenticatedApp() {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/login?next=/app");
  }

  return (
    <>
      <div className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-end gap-4 px-4 py-2 text-sm">
          <span className="text-stone-700">
            {isGuestEmail(user.email) ? (
              <span className="font-semibold text-stone-900">Guest session</span>
            ) : (
              <>
                Signed in as <span className="font-semibold text-stone-900">{user.email}</span>
              </>
            )}
          </span>
          <form action="/api/auth/logout" method="post">
            <button
              type="submit"
              className="rounded-md border border-stone-300 px-3 py-1 font-medium text-stone-800 hover:bg-stone-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500"
            >
              Log out
            </button>
          </form>
        </div>
      </div>
      <YearInReviewApp />
    </>
  );
}

export default function AppPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl p-8 text-sm text-stone-600">
          Loading your workspace...
        </div>
      }
    >
      <AuthenticatedApp />
    </Suspense>
  );
}
