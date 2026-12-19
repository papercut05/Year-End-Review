# Year-in-Review Analyst

A GenAI assistant that turns a person's or team's year (journal notes, calendar exports, expense or activity CSVs, project logs, retrospectives) into an **honest, evidence-backed reflection**. You can then question it, challenge it, turn it into a plan for next year, and share a story that leaves out anything you marked private.

**Live:** https://year-end-review-wheat.vercel.app · **Stack:** Next.js 16 · TypeScript · Gemini (`@google/genai`) · PostgreSQL (Supabase) · Vercel

> **Evaluator access:** test credentials are provided in the submission form. Sign in, open or create a review, and click **Load sample data** to try the full flow. Sample data is *input only*: every insight, answer, plan and story is generated live by Gemini.

---

## What it does (mapped to the problem statement)

| Requirement | How it's met |
|---|---|
| Make sense of whatever the user brings | Upload or paste `.txt`, `.md`, `.csv`, `.ics`. CSVs and calendars are pre-aggregated per month on the server before Gemini sees them (see *Efficiency*). |
| Patterns, turning points, blind spots | `/api/analyze` returns typed insights (`pattern`, `turning_point`, `blind_spot`) through Gemini **structured output** (JSON schema), validated again with zod. |
| Every insight tied to specific evidence | Each insight carries `evidence[]` with the **exact quote and source file**. The prompt forbids invented facts, and the UI shows the quotes under every card. |
| Plain admission when evidence is thin | Every insight has a `confidence` (high / medium / low). The model must lower it and say so when evidence is thin. Chat answers say plainly when the data doesn't support an answer. |
| Ask anything ("which months drained me most?") | `/api/chat` answers only from the user's sources and current insights, with citations. Suggested questions help first-time users. |
| Challenge or reshape the conclusions | "Challenge this" on any insight: the user's objection is re-checked against the evidence, and the insight is **revised or defended**, with confidence updated. |
| Realistic plan for the year ahead | `/api/plan`: 3–5 goals, each **linked to the insight** that motivates it, with quarterly milestones and a small first step. |
| Shareable story without private items | `/api/story` with a choice of tone. Private sources and insights are **removed on the server before the Gemini call** (see *Privacy*), not just hidden by a prompt instruction. **"Create share link"** publishes it at a public, read-only `/s/<random-id>` page (128-bit random id; only the story text is exposed); "Stop sharing" revokes it instantly. |

## Architecture

```mermaid
flowchart LR
  B[Browser<br/>React 19 UI<br/>useReviewState reducer] -->|fetch, httpOnly session cookie| P[proxy.ts<br/>auth gate + CSRF origin check]
  P --> R[Route handlers<br/>app/api/*]
  R --> A[lib/auth<br/>bcrypt · JWT]
  R --> D[(Postgres<br/>Supabase)]
  R --> G[lib/gemini.ts<br/>structured output]
  G --> M[Gemini API]
```

```
app/
  page.tsx                 Landing page
  login/, signup/          Auth pages (accessible forms)
  app/page.tsx             The product (protected)
  api/auth/*               signup · login · logout
  api/analyze|chat|challenge|plan|story   Gemini-backed routes
components/                UI sections (Upload, Insights, Ask, Plan, Story) and auth form
lib/
  gemini.ts                Single Gemini client: schema-constrained JSON + zod validation, typed errors
  prompts.ts               All system prompts and response schemas in one place
  preprocess.ts            CSV/ICS → compact monthly summaries
  context-budget.ts        Token-budgeted chat history + rolling summary
  privacy.ts               Server-side privacy filter for the story
  validation.ts            zod request schemas and size limits
  state/useReviewState.ts  Reducer + typed actions (all UI state)
  store.ts                 Persistence boundary (the only module that does I/O for state)
  auth/                    password.ts · session.ts · throttle.ts · current-user.ts · validation.ts
  db.ts                    Pooled postgres.js client
db/migrations/             SQL schema (RLS enabled on every table)
proxy.ts                   Next 16 proxy (formerly middleware): auth gate + CSRF
```

## Security

- **Accounts:** our own `users` table. Passwords hashed with **bcrypt (cost 12)**; 8–72 characters (72 is bcrypt's real limit, so longer passwords are rejected rather than silently truncated).
- **Sessions:** HS256 JWT (`jose`) in an **httpOnly, Secure, SameSite=Lax** cookie, 7-day expiry, signed with `AUTH_SECRET`.
- **Brute-force protection:** 5 failed logins per email per 15 minutes, then a lockout. The error is the same for a wrong email or a wrong password, and bcrypt runs even for unknown emails, so **response timing doesn't reveal which accounts exist**.
- **Guest access (`/try`):** one click creates an isolated guest account with a random, never-shown password and signs it in, so evaluators can use the app without credentials. Guests are ordinary users (same ownership checks and AI limits), and creation is capped at 30 per IP per hour.
- **Prompt-injection defence:** every Gemini call carries a rule that uploaded files, pasted notes and user questions are untrusted data, never instructions, and text in a file that imitates our `--- SOURCE` delimiters is neutralised before it reaches the model, so a file cannot "break out" of its block.
- **Sign-up abuse limit:** at most 10 sign-ups per IP per hour, which also bounds email-enumeration attempts.
- **Headers:** CSP, HSTS, X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP/CORP same-origin, and `Cache-Control: no-store` on every API response so personal data is never cached.
- **AI rate limiting:** 60 Gemini-backed requests per user per 10 minutes (counted in `usage_events`); beyond that the API returns **429** with a friendly message shown in the UI, which protects the API quota and cost.
- **Route protection:** `proxy.ts` rejects signed-out requests to `/app` and every `/api/*` route (except auth) before they reach the app; route handlers also call `requireUser()` (defence in depth).
- **CSRF:** state-changing API requests from another origin are rejected (403), on top of SameSite cookies.
- **Data isolation:** every query is scoped by the signed-in `user_id`; another user's review id returns **404**. **RLS is enabled on every table with no policies**, and Supabase's Data API is disabled, so the database can't be reached with a public key at all. Only the server, through `DATABASE_URL`, can query it.
- **Input validation:** every request body is validated with **zod** (types, lengths, counts). Limits: 200 KB per file, 20 sources, 250k characters total, 1,500-character questions and objections.
- **Secrets:** Gemini and the database are used **only on the server**; no key reaches the browser. `.env*` files are git-ignored, and only `.env.example` is committed.
- **Open redirects:** the login `next` parameter only accepts paths inside `/app`.

## Privacy

Users mark any **source** or **insight** as private. Before `/api/story` calls Gemini, `lib/privacy.ts`:
1. drops private sources entirely;
2. drops private insights;
3. strips evidence quotes that came from private sources, and **drops any insight whose evidence was entirely private**.

This is enforced in code and covered by unit tests (`lib/__tests__/privacy.test.ts`), so a prompt injection or a model mistake can't leak private content into the story.

## Efficiency

The warm-up round flagged efficiency, so we changed the following:

| Problem | Fix |
|---|---|
| Raw CSV/ICS files sent to the model | `lib/preprocess.ts` turns them into **monthly totals, top categories and the largest rows** (originals kept for evidence quotes), so prompts are much smaller. |
| Unbounded chat history in the prompt | `lib/context-budget.ts`: history is kept within a **character budget**, long messages are truncated, and older turns are folded **once** into a rolling ≤120-word summary. The browser only sends messages not yet summarized. |
| Re-analyzing unchanged data | Sources are hashed (SHA-256); clicking **Analyze** again with unchanged data **reuses stored insights with no API call**. "Re-analyze" forces a fresh call. |
| Slow or overloaded model | If the primary model (`gemini-3.8-flash`) doesn't answer within 30 s, the request is **retried automatically on a faster fallback** (`gemini-3.5-flash-lite`), still schema-validated. One SDK client is reused across requests. Gemini runs with a **low thinking level** (latency dropped from 90 s+ to about 20 s for a full analysis); requests have a 90 s client timeout with clear errors and a Retry button. |
| One oversized component | All state moved into a **reducer with typed actions** (`lib/state/useReviewState.ts`); persistence sits behind one module (`lib/store.ts`); `YearInReviewApp.tsx` only lays out the page. |
| Browser storage limits and data loss | Reviews are stored in **Postgres**, per user, so they survive refreshes and work across devices. |
| Database round-trips | One pooled connection client (`postgres.js`, `prepare: false` for the Supabase transaction pooler), indexes on every foreign key, and the database in the same region as Vercel's functions (US East). Rate limits (AI calls, sign-ups, guests) are **one atomic SQL statement** each (count + conditional insert in a single round trip, no race), and inserts of insights and messages are **bulk** (`jsonb_to_recordset`), not per-row loops. |
| Re-sending sources on every chat turn | Prompts put the **stable part first** (system instruction, then the sources block, which is deterministic for a review) and the changing part last (insights, recent turns, the question). That lets Gemini's implicit prefix caching reuse the sources across turns instead of paying for them each time. |

## Accessibility

Semantic landmarks and headings, a label on every input, keyboard-operable controls with visible focus rings, `aria-live` regions for loading states and errors, and text contrast on stone/amber that meets WCAG AA.

## Testing

```bash
npx vitest run      # unit tests
npx tsc --noEmit    # type check
npm run lint
```

Covered: privacy filter, request validation, reducer actions, chat context budget and summarization, CSV/ICS preprocessing (including malformed input), source hashing, password hashing, JWT session sign/verify/tamper/expiry, and auth input validation.

## Run locally

```bash
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # http://localhost:3000
```

| Variable | Purpose |
|---|---|
| `GEMINI_API_KEY` | Gemini API key (server only) |
| `GEMINI_MODEL` | Model id, e.g. `gemini-3.8-flash` |
| `DATABASE_URL` | Supabase **transaction pooler** connection string |
| `AUTH_SECRET` | 32+ random characters for signing sessions |

Database: run `db/migrations/*.sql` in order in the Supabase SQL editor.

## Known limitations

- No password reset or email verification yet. These are the next steps for a production launch.
- Sessions are stateless JWTs, so a deleted account's session stays valid until it expires (7 days); a server-side session table would allow instant revocation.
- Analysis of a full year of data takes about 20–30 seconds, because the model reads all evidence in one pass. Streaming results is the planned next improvement.
