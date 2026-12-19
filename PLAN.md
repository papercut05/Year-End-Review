# PLAN.md (main build)

Status: `[ ]` todo · `[x]` done. Run one task at a time with `/do-task N`.
The warm-up scored 89.75 (Code 90, Security 95, Efficiency 70, Testing 80, Accessibility 90, Alignment 100).
**Goal:** fix efficiency (localStorage-only storage, an unbounded chat prompt, one oversized state component), add auth and a database, keep everything else working.
**Rule for every task:** the full flow (sample → analyze → ask → challenge → plan → story) must still work afterwards. `npm run lint; npx tsc --noEmit; npx vitest run` must pass.

---

## Phase A: Efficiency fixes that don't need the DB (start now)

### 1. [ ] Split the app state out of `YearInReviewApp.tsx`
Move all state and actions into a `useReducer` hook, `lib/state/useReviewState.ts` (reducer plus typed actions), and the persistence into `lib/store.ts` (async `loadState()`, `saveState()`, `clearState()`; localStorage for now). `YearInReviewApp.tsx` should only lay out the sections and pass props. Save changes with a 500 ms debounce, wrap `setItem` in try/catch, and show a visible warning on `QuotaExceededError`.
- **Acceptance:** `YearInReviewApp.tsx` is under 150 lines and has no `localStorage` calls anywhere outside `lib/store.ts`. A reducer unit test covers add/remove source, set insights, replace a challenged insight, and toggle private.
- **Test:** `npx vitest run; npx tsc --noEmit`

### 2. [ ] Token-budgeted chat context
In `lib/context-budget.ts`, add `buildChatContext(history, budgetChars)`, which keeps the most recent messages that fit within a character budget (about 4 chars per token; default budget 6,000 chars). Truncate any single message over 1,500 chars. If older turns get dropped, include a short "Earlier conversation" summary: a running summary held in state and refreshed by the chat route once more than 6 turns have dropped out (a cheap Gemini call, max 120 words). Replace `.slice(-10)` in `lib/prompts.ts`.
- **Acceptance:** unit tests show the budget is never exceeded, the newest message always survives, and long messages get truncated.
- **Test:** `npx vitest run`

### 3. [ ] Pre-aggregate CSV and ICS before Gemini sees them
In `lib/preprocess.ts`, turn CSVs into monthly summaries (total per month, top 3 categories per month, and the 5 largest rows with their original text, kept as evidence) and ICS files into monthly counts (events, recurring meetings, after-hours events) plus the event titles. Keep the raw text available for evidence quotes, but send only the compact summary in analyze, chat and plan prompts.
- **Acceptance:** the sample expenses and calendar produce at least 50% fewer prompt characters, the insights still cite the real rows, and the unit tests cover parsing of malformed CSV and ICS.
- **Test:** `npx vitest run`

### 4. [ ] Skip repeat analysis with a cache
Hash the sources (SHA-256 of names, content and privacy flags). If the hash matches the last analysis, "Analyze" reuses the stored insights instead of calling Gemini ("Re-analyze" forces a new call). Add an AbortController with a 90 s timeout on client fetches, a visible step-by-step progress message during analysis, and a clear error message plus a Retry button.
- **Acceptance:** analyzing twice without changes makes only one network call; a failed call shows a message and a Retry button instead of nothing.
- **Test:** `npx vitest run`, then check manually in the browser.

---

## Phase B: Auth and database (Supabase)

### 5. [ ] Supabase project, schema and RLS  _(needs: a Supabase project, URL and keys in .env.local)_
Write `supabase/migrations/001_init.sql` with these tables: `reviews` (id, user_id, title, year, sources_hash, created_at), `sources` (review_id, name, kind, content, is_private), `insights` (review_id, payload jsonb, is_private, position), `messages` (review_id, role, content, created_at), `plans` (review_id, payload jsonb), `stories` (review_id, title, body, tone, share_slug unique null, created_at), `chat_summaries`. Enable RLS on every table: the owner can do everything, via `reviews.user_id = auth.uid()`. Add indexes on `review_id`. **Ask before running the migration.**
- **Acceptance:** the SQL runs cleanly in the Supabase SQL editor; another user's rows can't be read (check with two accounts).
- **Test:** run the migration, then try a cross-user select manually.

### 6. [ ] Auth (`@supabase/ssr`)
Add email + password and magic-link sign-in at `/login`, with sign-up, sign-out, and middleware that protects `/app` and `/api/*` (except `/s/*`). Add a server helper `requireUser()` used by every API route (return 401 if signed out). The landing page `/` explains the product and links to sign in. Add Google OAuth only if there's time.
- **Acceptance:** signed-out calls to `/api/analyze` return 401; you can sign up, sign in and sign out in the browser.
- **Test:** `npx vitest run` (route test with a mocked user), then a manual sign-in.

### 7. [ ] Move storage to the database
Replace the localStorage implementation in `lib/store.ts` with server actions or route handlers that read and write Supabase, plus a "My reviews" list (create, open, delete). API routes load sources and insights **from the DB by `reviewId`** instead of receiving them from the client, which keeps request payloads small. Remove localStorage except for UI preferences. Uploads go through server-side size and type validation (keep the 200 KB/file limit and a 2 MB per-review total).
- **Acceptance:** data survives a refresh and a new device; one user can't access another user's `reviewId` (404).
- **Test:** `npx vitest run`, then check manually across two browsers.

### 8. [ ] Per-user rate limiting
Limit Gemini routes to 20 calls per user per 10 minutes, counted in a `usage_events` table (or a DB function). Return 429 with a friendly message and show it in the UI.
- **Acceptance:** the 21st call within the window returns 429.
- **Test:** `npx vitest run` (unit test the limiter with a fake clock)

---

## Phase C: Features that win the demo

### 9. [ ] Public share link for the story
Add a "Publish story" button that creates a `share_slug`. `/s/[slug]` is a public, server-rendered, read-only page that shows only the story (privacy-filtered when it was generated), plus Unpublish. Add OG meta tags.
- **Acceptance:** the link opens in a private window while signed out; after Unpublish it returns 404.

### 10. [ ] Energy timeline
Have the analyze step also return `months[]` as `{month, energy: -2..2, reason, evidenceRef}`. Show a 12-month bar strip (accessible: a table fallback and aria labels); clicking a month filters the insights and fills in the question "What happened in <month>?".
- **Acceptance:** the timeline renders for the sample data and is keyboard operable.

### 11. [ ] Streaming chat answers
Stream `/api/chat` with `generateContentStream` so the answer appears token by token.
- **Acceptance:** first text appears in under 3 s on sample data.

---

## Phase D: Polish and submission

### 12. [ ] Tests and quality pass
Add route tests (Gemini mocked) for all 5 API routes, including 400, 401 and 429 cases, plus a coverage report. Fix lint warnings.

### 13. [ ] Accessibility pass
Skip link, focus states, `aria-live` for loading and errors, contrast check, reduced motion.

### 14. [ ] README, demo script, pitch
README (architecture diagram, privacy and security model, efficiency decisions), a 2-minute demo script, and the pitch points.
