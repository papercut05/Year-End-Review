<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project: Year-in-Review Analyst (hackathon main build)

A GenAI assistant that turns a person's year (journal notes, CSV and ICS exports, logs) into insights backed by evidence, Q&A, challengeable conclusions, a year-ahead plan, and a shareable story that leaves out private items. The task list is in `PLAN.md`.

**Stack:** Next.js (App Router, TypeScript, Tailwind), with route handlers as the backend; Gemini via `@google/genai` (`lib/gemini.ts`); Supabase (Auth + Postgres with RLS); Vercel; Vitest.

**Layout:** `app/` (pages and `app/api/*/route.ts`), `components/` (UI), `lib/` (gemini, prompts, privacy, validation, store, state), `lib/__tests__/`, `supabase/migrations/`.

**Commands:** `npm run dev` · `npm run lint` · `npx tsc --noEmit` · `npx vitest run`

**Env (names only):** `GEMINI_API_KEY`, `GEMINI_MODEL`, `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server only, avoid unless needed)

**Judging:** High = code quality and problem alignment; Medium = security and efficiency; Low (tiebreakers) = testing and accessibility.

**Rules:**
- Do only the task given. No unrelated refactors.
- Read only the files you need.
- Ask before installs, migrations or anything destructive.
- Gemini is called only on the server. Validate every request body with zod. Enforce privacy in code, not just in prompts.
- Keep the whole flow working after every task (sample → analyze → ask → challenge → plan → story).
- When done, list the files you changed and how to test them. Keep it short.
