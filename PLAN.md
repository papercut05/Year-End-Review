# PLAN.md (main build)

Status: `[ ]` todo · `[x]` done. Run one task at a time with `/do-task N`.
The warm-up scored 89.75 (Code 90, Security 95, Efficiency 70, Testing 80, Accessibility 90, Alignment 100).
**Goal:** fix efficiency (localStorage-only storage, an unbounded chat prompt, one oversized state component), add auth and a database, keep everything else working.
**Time box (3 h):** MUST = 1, 2, 3, 4, 5, 6, 7, 8, 9, 12, 14. NICE (only if time is left) = 10, 11, 13.
**Branching:** build on the `build` branch (Vercel gives it a preview URL). Merge to `main` only right before a submission: `main` is the live, submitted link.
**Rule for every task:** the full flow (sample → analyze → ask → challenge → plan → story) must still work afterwards. `npm run lint; npx tsc --noEmit; npx vitest run` must pass.

---

## Phase A: Efficiency fixes that don't need the DB (start now)

### 1. [x] Split the app state out of `YearInReviewApp.tsx`
Move all state and actions into a `useReducer` hook, `lib/state/useReviewState.ts` (reducer plus typed actions), and the persistence into `lib/store.ts` (async `loadState()`, `saveState()`, `clearState()`; localStorage for now). `YearInReviewApp.tsx` should only lay out the sections and pass props. Save changes with a 500 ms debounce, wrap `setItem` in try/catch, and show a visible warning on `QuotaExceededError`.
- **Acceptance:** `YearInReviewApp.tsx` is under 150 lines and has no `localStorage` calls anywhere outside `lib/store.ts`. A reducer unit test covers add/remove source, set insights, replace a challenged insight, and toggle private.
- **Test:** `npx vitest run; npx tsc --noEmit`

### 2. [x] Token-budgeted chat context
In `lib/context-budget.ts`, add `buildChatContext(history, budgetChars)`, which keeps the most recent messages that fit within a character budget (about 4 chars per token; default budget 6,000 chars). Truncate any single message over 1,500 chars. If older turns get dropped, include a short "Earlier conversation" summary: a running summary held in state and refreshed by the chat route once more than 6 turns have dropped out (a cheap Gemini call, max 120 words). Replace `.slice(-10)` in `lib/prompts.ts`.
- **Acceptance:** unit tests show the budget is never exceeded, the newest message always survives, and long messages get truncated.
- **Test:** `npx vitest run`

### 3. [x] Pre-aggregate CSV and ICS before Gemini sees them
In `lib/preprocess.ts`, turn CSVs into monthly summaries (total per month, top 3 categories per month, and the 5 largest rows with their original text, kept as evidence) and ICS files into monthly counts (events, recurring meetings, after-hours events) plus the event titles. Keep the raw text available for evidence quotes, but send only the compact summary in analyze, chat and plan prompts.
- **Acceptance:** the sample expenses and calendar produce at least 50% fewer prompt characters, the insights still cite the real rows, and the unit tests cover parsing of malformed CSV and ICS.
- **Test:** `npx vitest run`

### 4. [x] Skip repeat analysis with a cache
Hash the sources (SHA-256 of names, content and privacy flags). If the hash matches the last analysis, "Analyze" reuses the stored insights instead of calling Gemini ("Re-analyze" forces a new call). Add an AbortController with a 90 s timeout on client fetches, a visible step-by-step progress message during analysis, and a clear error message plus a Retry button.
- **Acceptance:** analyzing twice without changes makes only one network call; a failed call shows a message and a Retry button instead of nothing.
- **Test:** `npx vitest run`, then check manually in the browser.

---

## Phase B: Accounts and database (our own users table, like the construction app)

Same approach as the construction app (bcrypt + JWT), ported to Next.js: Supabase is used **only as Postgres**, through `DATABASE_URL` and the `postgres` npm package, on the server only. No Supabase Auth and no anon key in the browser.

### 5. [x] Schema  _(needs DATABASE_URL in .env.local; ask before running the migration)_
Write `db/migrations/001_init.sql` with these tables: `users` (id uuid pk, email citext unique, password_hash, name, created_at), `reviews` (id, user_id fk→users on delete cascade, title, year, sources_hash, created_at), `sources` (id, review_id fk, name, kind, content, is_private, created_at), `insights` (id, review_id fk, payload jsonb, is_private, position), `messages` (id, review_id fk, role, content, created_at), `chat_summaries` (review_id pk, summary, updated_at), `plans` (review_id pk, payload jsonb), `stories` (id, review_id fk, title, body, tone, share_slug unique null, created_at), `usage_events` (id, user_id, kind, created_at). Add indexes on every fk and on `usage_events(user_id, created_at)`. **Enable RLS on every table with no policies**, so the public anon key can read nothing; only the server's DB role can. Add `lib/db.ts` with a single pooled `postgres()` client (`prepare: false` for the Supabase pooler).
- **Acceptance:** the migration runs in the Supabase SQL editor; `lib/db.ts` connects (`select 1` in a dev-only health check).
- **Test:** `npx tsc --noEmit`, then run the migration.

### 6. [x] Auth: sign up, log in, log out, sessions
Add `lib/auth/password.ts` (bcryptjs, cost 12) and `lib/auth/session.ts` (`jose` HS256 JWT holding `sub` = user id, 7-day expiry, signed with `AUTH_SECRET`), stored in an **httpOnly, Secure, SameSite=Lax** cookie `yir_session`. Add routes `POST /api/auth/signup`, `/api/auth/login` and `/api/auth/logout` (zod: email; password 8–72 chars). Login gives the same generic error for a wrong email or password and is limited to 5 failed attempts per email per 15 min (via `usage_events`). Add `requireUser()` for routes, and `middleware.ts` that protects `/app` and the AI routes (except `/api/auth/*` and `/s/*`) and checks `Origin` on POSTs (CSRF). Pages: `/login`, `/signup` (accessible forms) and a landing page at `/`. The app moves to `/app`.
- **Acceptance:** sign up → land on `/app`; log out → `/app` redirects to `/login`; signed-out `POST /api/analyze` returns 401; a wrong password shows the generic error.
- **Test:** `npx vitest run` (unit tests for password hashing, JWT sign/verify/expiry, and validation)

### 7. [x] Move storage to the database
**Already done (reuse, don't rewrite):** `lib/db.ts` (`getDb()` → postgres.js `sql`), `lib/auth/current-user.ts` (`requireUser()` returns `{ok, user}` or a 401 response), schema in `db/migrations/001_init.sql` (already applied; do NOT run migrations), `proxy.ts` (already blocks signed-out requests).

Build:
1. `lib/repo/reviews.ts`: server-only data functions, **every query scoped by `user_id`** (join through `reviews` for child tables): `listReviews(userId)`, `createReview(userId, {title, year})`, `getReviewState(userId, reviewId)` → `ReviewPersistedState | null`, `saveSources`, `saveInsights(…, sourcesHash)`, `appendMessages`, `saveChatSummary(…, summary, summarizedCount)`, `savePlan`, `saveStory`, `deleteReview`. Map rows ↔ the existing `lib/types.ts` shapes. Write multi-row changes in `sql.begin()` transactions. Add a migration file `db/migrations/002_chat_summary_count.sql` adding `summarized_count int not null default 0` to `chat_summaries` (I'll run it).
2. Routes: `GET/POST /api/reviews`, `GET/DELETE /api/reviews/[id]`, `PUT /api/reviews/[id]/sources`, `PATCH /api/reviews/[id]/insights/[insightId]` (privacy toggle). Each calls `requireUser()` first and returns 404 for a review the user doesn't own. Validate bodies with zod.
3. AI routes (`analyze`, `chat`, `challenge`, `plan`, `story`): accept `{ reviewId, ... }`, call `requireUser()`, **load sources and insights from the DB** (no longer from the request body), and save their result (insights + hash, messages + summary, plan, story) before responding.
4. `lib/store.ts`: same async interface, now implemented with `fetch` to the routes above. Keep `QuotaExceeded` handling out (no longer needed); keep localStorage only for "last opened reviewId".
5. UI: `/app` shows "My reviews" (list, "New review" with title and year, open, delete with confirm). Opening one loads its state into `useReviewState`. Keep the sample-data button.
6. Server-side limits: 200 KB per source, 2 MB total per review, 20 sources max.
- **Acceptance:** data survives refresh and another browser; user B gets 404 for user A's review id; signed-out calls get 401; full flow works.
- **Test:** `npx tsc --noEmit; npx vitest run` (add repo-scoping unit tests with a mocked `sql`, or route tests with `getDb` mocked), then check manually with two accounts.

### 7b. [ ] Evaluator test account (after task 7; Claude does it)
Create a normal account (e.g. `judge@…`) via `/signup` and share its credentials in the submission form, as the organizers require. It gets **no pre-generated outputs**: only the "Load sample data" input, clearly labeled as sample input. Every insight, answer, plan and story must come from a live Gemini call during evaluation (rule: no mock or fake outputs).

### 8. [x] Per-user rate limiting on AI routes
20 Gemini calls per user per 10 minutes, counted in `usage_events`; return 429 with a friendly message and show it in the UI.
- **Acceptance:** the 21st call in the window returns 429.
- **Test:** `npx vitest run` (limiter unit test)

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

## Final batch (Antigravity, do in order: 15 → 16 → 17)

Rules for this batch: **pure improvements, no behavior changes** in 15–16. After EACH task run `npx tsc --noEmit; npx vitest run; npm run lint` and fix everything before starting the next one. Mark each task `[x]` here. **Do not commit or push**; Claude reviews and commits. If 17 is not finished and green by **13:40**, stop and leave it unfinished.

### 15. [ ] Split `lib/state/useReviewState.ts` (657 lines) into small modules
- `lib/state/reviewReducer.ts`: `ReviewAction`, `reviewReducer` (move it as-is; update the import in `lib/__tests__/reducer.test.ts`).
- `lib/api-client.ts`: `postJson` / `fetchJson` with the AbortController timeout and error parsing. This is the only place that calls `fetch` for `/api/*` from the client.
- Feature hooks, each under 150 lines, taking `{ state, dispatch, activeReviewId }`: `lib/state/useReviewsList.ts` (open, create, delete, ensureActiveReview), `lib/state/useSources.ts` (add, rename, remove, toggle private, sample data, debounced save), `lib/state/useAnalysis.ts` (analyze with hash cache, toggle insight privacy, challenge), `lib/state/useConversation.ts` (sendQuestion with summary tracking), `lib/state/useOutputs.ts` (generatePlan, generateStory).
- `useReviewState.ts` composes them and returns **exactly the same object shape**, so no component changes.
- Add `lib/__tests__/api-client.test.ts` (mock `fetch`): JSON error message surfaced, non-JSON error falls back to a generic message, timeout aborts.
- **Acceptance:** no file in `lib/state/` over 200 lines; all existing tests pass; the flow is unchanged in the browser.

### 16. [ ] Split `components/UploadSection.tsx` (411 lines)
Extract `components/upload/FileDropzone.tsx`, `components/upload/PasteSourceForm.tsx`, `components/upload/SourceList.tsx` (+ `SourceRow`). `UploadSection.tsx` only composes them (<120 lines). Keep every label, `aria-*` attribute and id exactly as they are.
- **Acceptance:** same UI and behavior; lint, tsc and tests are green.

### 17. [ ] Public share link for the story (only if 15–16 are done before ~13:15)
- Repo (`lib/repo/reviews.ts`): `publishStory(userId, reviewId)` sets `stories.share_slug` on the review's **latest** story to a random 22-character base64url string (`crypto.randomBytes(16)`), returning the slug; `unpublishStory(userId, reviewId)` sets it to null; `getPublishedStory(slug)` returns only `{title, subtitle, body, createdAt}` (never review or user data). The first two are scoped by `user_id` like the rest of the file.
- Routes: `POST /api/reviews/[id]/share` → `{ url }`; `DELETE /api/reviews/[id]/share`. Both use `requireUser()` and return 404 if not owned.
- Page `app/s/[slug]/page.tsx`: public, server-rendered, read-only story with semantic markup; `notFound()` for an unknown or unpublished slug; `export const metadata`-style title from the story. `proxy.ts` already leaves `/s/*` public. Validate the slug format (`^[A-Za-z0-9_-]{22}$`) before querying.
- StorySection: "Create share link" / "Copy link" / "Stop sharing" buttons with `aria-live` status. The story is already privacy-filtered at generation time; add one line of UI text saying so.
- Tests: route tests (401, 404 for not owned, 200 returns url) with mocked repo; slug validation test.
- **Acceptance:** the link opens in a private window while signed out; after "Stop sharing" it shows 404.

## Phase D: Polish and submission

### 12. [ ] Tests and quality pass
Add route tests (Gemini mocked) for all 5 API routes, including 400, 401 and 429 cases, plus a coverage report. Fix lint warnings.

### 13. [x] Accessibility pass
Skip link, focus states, `aria-live` for loading and errors, contrast check, reduced motion.

### 14. [ ] README, demo script, pitch
README (architecture diagram, privacy and security model, efficiency decisions), a 2-minute demo script, and the pitch points.
