"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

type Mode = "login" | "signup";

const COPY: Record<Mode, { title: string; submit: string; busy: string; switchText: string; switchHref: string; switchLabel: string }> = {
  login: {
    title: "Log in",
    submit: "Log in",
    busy: "Logging in...",
    switchText: "New here?",
    switchHref: "/signup",
    switchLabel: "Create an account",
  },
  signup: {
    title: "Create your account",
    submit: "Create account",
    busy: "Creating account...",
    switchText: "Already have an account?",
    switchHref: "/login",
    switchLabel: "Log in",
  },
};

/** Only allow redirects to paths inside this app (prevents open redirects). */
function safeNextPath(next: string | undefined): string {
  return next && next.startsWith("/app") ? next : "/app";
}

export function AuthForm({ mode, next }: { mode: Mode; next?: string }) {
  const copy = COPY[mode];
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSubmitting(true);

    const form = new FormData(event.currentTarget);
    const body = {
      email: String(form.get("email") ?? ""),
      password: String(form.get("password") ?? ""),
      ...(mode === "signup" ? { name: String(form.get("name") ?? "") } : {}),
    };

    try {
      const response = await fetch(`/api/auth/${mode}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      if (!response.ok) {
        const data = (await response.json().catch(() => null)) as { error?: string } | null;
        setError(data?.error ?? "Something went wrong. Please try again.");
        setSubmitting(false);
        return;
      }
      window.location.assign(safeNextPath(next));
    } catch {
      setError("Network error. Check your connection and try again.");
      setSubmitting(false);
    }
  }

  return (
    <main id="main-content" tabIndex={-1} className="mx-auto flex min-h-screen max-w-md flex-col justify-center px-6 py-12 outline-none">
      <Link href="/" className="mb-8 text-sm font-semibold text-accent-800 hover:underline">
        ← Year-in-Review Analyst
      </Link>
      <h1 className="text-3xl font-medium tracking-tight text-stone-900">{copy.title}</h1>

      <form onSubmit={handleSubmit} className="mt-8 space-y-5" noValidate={false}>
        {mode === "signup" && (
          <div>
            <label htmlFor="name" className="block text-sm font-medium text-stone-800">
              Name <span className="font-normal text-stone-600">(optional)</span>
            </label>
            <input
              id="name"
              name="name"
              type="text"
              autoComplete="name"
              maxLength={80}
              className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-500"
            />
          </div>
        )}
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-stone-800">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            maxLength={254}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "auth-error" : undefined}
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-500"
          />
        </div>
        <div>
          <label htmlFor="password" className="block text-sm font-medium text-stone-800">
            Password
          </label>
          <input
            id="password"
            name="password"
            type="password"
            required
            minLength={mode === "signup" ? 8 : 1}
            maxLength={72}
            autoComplete={mode === "signup" ? "new-password" : "current-password"}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              [mode === "signup" ? "password-hint" : "", error ? "auth-error" : ""]
                .filter(Boolean)
                .join(" ") || undefined
            }
            className="mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-stone-900 focus:border-accent-600 focus:outline-none focus:ring-2 focus:ring-accent-500"
          />
          {mode === "signup" && (
            <p id="password-hint" className="mt-1 text-xs text-stone-600">
              At least 8 characters.
            </p>
          )}
        </div>

        <div aria-live="assertive" role="status">
          {error && (
            <p
              id="auth-error"
              className="rounded-lg border border-red-300 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {error}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={submitting}
          className="w-full rounded-lg bg-stone-900 px-4 py-2.5 font-semibold text-white hover:bg-stone-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-accent-500 focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {submitting ? copy.busy : copy.submit}
        </button>
      </form>

      <p className="mt-6 text-sm text-stone-700">
        {copy.switchText}{" "}
        <Link href={copy.switchHref} className="font-semibold text-accent-800 underline">
          {copy.switchLabel}
        </Link>
      </p>
      <p className="mt-2 text-sm text-stone-700">
        Just exploring?{" "}
        <a href="/try" className="font-semibold text-accent-800 underline">
          Continue without an account
        </a>
      </p>
    </main>
  );
}
