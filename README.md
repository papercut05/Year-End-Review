# Year-in-Review Analyst

A Next.js (App Router, TypeScript, Tailwind CSS) application that turns your raw year-end records—journals, calendar exports, expense CSVs, and project retros—into evidence-backed insights, grounded Q&A, challengeable conclusions, a year-ahead plan, and a privacy-filtered shareable story.

## Setup

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Configure environment variables**

   Copy `.env.example` to `.env.local` and set your Gemini API key and model:

   ```bash
   cp .env.example .env.local
   ```

   - `GEMINI_API_KEY`: Server-side Google Gemini API key (never exposed to the client).
   - `GEMINI_MODEL`: Gemini model ID (e.g., `gemini-3.8-flash`).

3. **Run the development server**

   ```bash
   npm run dev
   ```

   Open [http://localhost:3000](http://localhost:3000). You can click **Load sample data** to try the entire workflow with a 12-month journal, an expenses CSV, and a calendar `.ics` export.

4. **Run tests, typecheck, and production build**

   ```bash
   npm test
   npm run typecheck
   npm run build
   ```

## Deploying to Vercel

1. Push this repository to GitHub/GitLab/Bitbucket and import it in Vercel.
2. Add `GEMINI_API_KEY` and `GEMINI_MODEL` in Vercel **Project Settings → Environment Variables**.
3. Deploy. No external database or separate backend is required.

## Architecture Overview

- **Browser-only state (`localStorage`)**: Uploaded sources, generated insights, chat history, year-ahead plan, and story are persisted locally in the browser under `year-in-review-analyst:v1`.
- **Next.js Route Handlers (`app/api/*`)**:
  - `POST /api/analyze`: Validates sources with Zod and calls Gemini with `responseSchema` to return structured `insights[]` (`pattern | turning_point | blind_spot`) with direct `evidence[]` quotes and `confidence` (`high | medium | low`).
  - `POST /api/chat`: Answers user questions using only the uploaded sources and current insights, returning cited quotes and admitting when data is insufficient.
  - `POST /api/challenge`: Re-evaluates a challenged insight against the raw sources and the user's objection, either revising the insight or upholding it with a rationale.
  - `POST /api/plan`: Converts the final insights into 3–5 realistic goals with linked insight reasons, Q1–Q4 milestones, and a small first step.
  - `POST /api/story`: Runs the server-side privacy filter first, then generates a shareable narrative with highlights.
- **Core Library (`lib/`)**:
  - `lib/gemini.ts`: Server-only `@google/genai` client wrapper and structured JSON validation.
  - `lib/prompts.ts`: Grounded system instructions, prompt builders, and `responseSchema` definitions.
  - `lib/validation.ts`: Zod schemas, upload extension/size checks (200 KB per file, 50k chars per source, 250k chars total), and error formatting.
  - `lib/privacy.ts`: Server-side filtering for `POST /api/story`.
  - `lib/sample-data.ts`: Realistic 12-month journal, expenses CSV, and `.ics` calendar demo dataset.

## How Privacy Works

1. **No database**: Your records stay in your browser's `localStorage` and are only sent to Next.js Route Handlers when you trigger an action.
2. **Server-side key isolation**: `GEMINI_API_KEY` is read exclusively in `lib/gemini.ts` on the server and is never bundled into client code.
3. **Hard server-side filtering for Shareable Story (`lib/privacy.ts`)**:
   - Before `POST /api/story` calls Gemini, `filterPublicDataForStory()` removes:
     - Every source marked `isPrivate: true`.
     - Every insight marked `isPrivate: true`.
     - Any `evidence` item whose `sourceName` matches a private source.
     - Any insight whose entire evidence base came from private sources.
   - This ensures private content is stripped in TypeScript on the server—never relying solely on a prompt instruction.
