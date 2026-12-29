# BriefReady — Turn Unclear Client Messages Into Verified Project Briefs

**Team:** TwinTech  
**Core Rule:** **NO QUOTE, NO CONFIRMATION.**

BriefReady is a full-stack Next.js SaaS application that turns messy client emails and chat messages into structured, quote-verified, actionable project briefs for freelancers, web developers, small software teams, and project managers.

A requirement is **never** marked `CONFIRMED` unless its exact supporting quotation exists verbatim inside the client's message (or new client reply) and passes deterministic programmatic verification.

---

## Features

- **Landing Page (`/`)** — Product overview, hero showcase using the Bakery example, four-status explanation, feature grid, three-step workflow, and freelancer/team benefits.
- **Dashboard (`/dashboard`)** — Live metrics (Total briefs, Ready-to-start, Requiring attention) computed strictly from saved `localStorage` projects, recent brief cards, empty state, and delete confirmation dialogs.
- **New Brief Intake (`/brief/new`)** — Project metadata, category selector, large textarea with character count, one-click Bakery example message, clear input button, live Gemini API status indicator, and honest missing-key fallback offering the clearly labeled sample Bakery demo.
- **Server-Side AI Analysis (`POST /api/analyze`)** — Uses the official `@google/genai` SDK with strict JSON schema output + Zod validation + deterministic quote verification pipeline.
- **Deterministic Verification Engine (`src/lib/verification/quote-verifier.ts`)** — Checks every candidate `CONFIRMED` quote verbatim against the authorized source message(s). Fabricated, paraphrased, empty, or mismatched quotes are automatically downgraded to `ASSUMED`.
- **Interactive Brief Workspace (`/brief/[id]`)**:
  - Honest readiness score & blockers (never marks a project ready when missing/conflicting items remain).
  - Status tabs: All, Confirmed, Assumed, Missing, Conflicting.
  - **Click-to-Highlight Quotes**: clicking any `CONFIRMED` requirement scrolls and highlights the exact matching quote inside the client source message.
  - **9-Area Missing Information Checklist**: editable statuses (`Specified`, `Needs clarification`, `Not specified`) and notes that dynamically recalculate readiness.
  - **Vague Phrases & Contradictions**: AI + deterministic rule-based vague-word scanning (`premium`, `modern`, `attractive`, `user-friendly`, `fast`, `professional`, etc.) plus open/resolved contradiction tracking.
  - **Prioritized Client Questions**: High-priority first, add/edit/delete, answered toggle, copy single question, copy all questions formatted as a polite email draft.
  - **Manual Editing**: edit project title, add/edit/delete requirements (manual additions default to `ASSUMED`, and manual `CONFIRMED` transitions are blocked unless the quote verifies verbatim).
  - **Client Reply Update (`POST /api/update-brief`)**: preserves the original message verbatim, reconciles new replies, blocks confirming existing assumptions using quotes from the *original* message alone, detects new contradictions, updates conversation history, and renders a full change diff summary.
  - **Real PDF Export (`jsPDF`)**: generates and downloads a clean, paginated PDF brief with branding, readiness status, requirement cards & quotes, assumptions, missing/conflicting items, prioritized questions, change history, and preserved source messages.
- **Built-in Demo Mode (No API Key Required)** — Pre-prepared Bakery brief (`dataSource: "demo"`) runs through the exact same quote verifier and is always clearly labeled separately from live AI output.

---

## Architecture

```text
src/
  app/
    page.tsx                 # Landing page
    dashboard/page.tsx       # Saved briefs dashboard
    brief/new/page.tsx       # New brief intake & AI analysis trigger
    brief/[id]/page.tsx      # Full workspace & results page
    api/
      status/route.ts        # GET server config status (never exposes key)
      analyze/route.ts       # POST Gemini extraction + Zod + quote verifier
      update-brief/route.ts  # POST reply reconciliation + strict reply-only verifier
  components/
    ui/                      # shadcn/ui primitives (Radix + Tailwind v4)
    layout/                  # Logo, header, footer
    shared/                  # Status badges & interactive quote-highlight viewer
    dashboard/               # Live dashboard client
    brief/                   # New brief form, workspace, checklist, vague/conflicts, reply update
    requirements/            # Requirement card & verification-enforced editor modal
    questions/               # Prioritized questions editor & clipboard tools
  lib/
    ai/                      # Gemini client, prompts, and Bakery demo dataset
    validation/              # Zod request & AI-output schemas
    verification/            # Deterministic quote verifier, pipeline, reply updater, readiness
    storage/                 # Safe localStorage persistence with Zod validation
    pdf/                     # jsPDF export builder & text sanitizer
    utils.ts                 # Helpers
    __tests__/               # Vitest unit & integration test suite
  types/
    brief.ts                 # Strict TypeScript domain models
```

---

## Local Setup & Commands

### Prerequisites
- Node.js **20+** (tested on Node 22.19)
- npm **10+**

### Installation

```bash
npm install
```

### Environment Variables

Copy `.env.example` to `.env.local`:

```bash
cp .env.example .env.local
```

Configure:

```env
GEMINI_API_KEY=your_gemini_api_key_here
# Optional model override (default: gemini-3.5-flash-lite)
GEMINI_MODEL=gemini-3.5-flash-lite
```

Get a free API key from **Google AI Studio**: https://aistudio.google.com/apikey  
Never commit `.env.local` or expose `GEMINI_API_KEY` in client-side code.

### Development

```bash
npm run dev
```

Open http://localhost:3000.

### Typecheck, Tests & Production Build

```bash
npm run typecheck
npm test
npm run build
npm start
```

---

## Publishing to GitHub

```bash
git init
git add .
git commit -m "Initial commit: BriefReady by TwinTech"
git branch -M main
git remote add origin https://github.com/<your-username>/briefready.git
git push -u origin main
```

Confirm `.env.local` is ignored by Git (`.gitignore` excludes all `.env*` files except `.env.example`).

---

## Deploying to Vercel

1. Push the repository to GitHub.
2. Open https://vercel.com/new and import the `briefready` repository.
3. Keep the default **Next.js** framework preset (`npm run build`).
4. Under **Environment Variables**, add:
   - `GEMINI_API_KEY` — your Google Gemini API key (Production, Preview, and Development).
   - `GEMINI_MODEL` (optional) — `gemini-3.5-flash-lite` (supported alternatives: `gemini-3.1-flash-lite`, `gemini-3-flash-preview`).
5. Click **Deploy**.
6. After deployment, test `/`, `/dashboard`, `/brief/new` (both Demo mode and live Gemini analysis), `/brief/[id]` quote highlighting, and PDF download.

---

## Known Limitations

- **Client-side storage:** Projects are persisted in browser `localStorage` (no backend database or authentication in this hackathon version), so briefs are scoped to the current browser/device.
- **Live AI requires `GEMINI_API_KEY`:** Without the environment variable configured, `/api/analyze` and `/api/update-brief` intentionally return a `503` `MISSING_API_KEY` error instead of faking AI results. The built-in Bakery sample brief works fully without a key.
- **PDF typography:** Built-in Helvetica font is used in `jsPDF`, so certain symbols (e.g., `₹`, smart quotes, em-dashes) are normalized cleanly (`INR `, ASCII quotes/dashes) for cross-viewer compatibility.
