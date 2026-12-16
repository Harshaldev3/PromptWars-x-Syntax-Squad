# TrioPlan — Multi-Agent Editorial Event Studio

> **Built for PromptWars by Team Syntax Squad** — Don't trust one AI with your event. Put three in a room. **Aarav** (Event Director), **Maya** (Lead Producer), and **Vikram** (Risk Hawk) collaborate live over Server-Sent Events alongside a deterministic TypeScript validator to plan, audit, patch, and verify your complete event kit.

**Live App:** [https://promptwarsxsyntaxsquad-nine.vercel.app](https://promptwarsxsyntaxsquad-nine.vercel.app) · **Demo Video:** [Watch the 1:40 Walkthrough on YouTube](https://youtu.be/YOUR-YOUTUBE-VIDEO-ID) · **Agent Docs:** [AGENTS.md](./AGENTS.md) · **Prompt Log:** [PROMPTS.md](./PROMPTS.md)

![Next.js](https://img.shields.io/badge/Next.js-16_App_Router-1E241E?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5_Strict-264638?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-3A5F4D?style=flat-square&logo=tailwindcss&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google_Gemini-%40google%2Fgenai-B4563F?style=flat-square&logo=google&logoColor=white)
![Zod](https://img.shields.io/badge/Validation-Zod_4-AE8228?style=flat-square)

[![Watch TrioPlan Demo](https://img.youtube.com/vi/YOUR-YOUTUBE-VIDEO-ID/maxresdefault.jpg)](https://youtu.be/YOUR-YOUTUBE-VIDEO-ID)

---

## Why TrioPlan Exists

Single-prompt AI event planners hand organizers pretty tables that collapse on event day:

- **Broken Budget Math:** Line items silently exceed the budget cap, skip contingency reserves, or display percentages that add up to 101%.
- **Impossible Schedules:** Overlapping slots, awkward unrounded timestamps (`11:57 AM`), and missing meal or check-in buffers.
- **Blind Spot Risks:** Free-text prompts ignore real venue constraints—missing rain plans for outdoor events, livestream backups for hybrid events, or dietary labeling for vegetarian crowds.
- **Zero Accountability:** No visibility into what the model guessed versus what was actually verified.

**TrioPlan solves this with a 5-stage adversarial verification pipeline:**

1. **Structured Constraints First:** Hard inputs (Start Time, Duration, Guest Count, Currency, Indoor/Outdoor/Hybrid Venue, and Constraint Chips) replace vague guesswork.
2. **Adversarial Review Loop:** **Vikram (Devil's Advocate)** inspects **Maya's (Workhorse)** Draft 1 alongside a pure TypeScript deterministic auditor (`src/lib/validator.ts`), issuing severity-tagged risk tickets (`CRITICAL` / `ADVISORY`) that Maya must patch 1-to-1.
3. **Deterministic Math Guarantee:** The validator snaps every slot to clean 5-minute intervals, eliminates overlaps, reconciles category totals to the exact rupee/dollar/euro cap, and guarantees percentages sum to **exactly 100%** using the largest-remainder method.
4. **Zero-Crash Demo Resilience:** If the Gemini API rate-limits or times out mid-session, TrioPlan seamlessly switches to a deterministic local fallback engine streaming identical SSE stages while transparently labeling the active mode (`Live Gemini AI` vs. `Fallback Engine`).

---

## Product Tour (5-Page Editorial Event Kit)

Instead of dumping every table onto one cluttered dashboard, TrioPlan is structured like a physical event-production kit across 5 focused routes with a **collapsible workspace sidebar**:

| Route | Workspace | Purpose |
| :--- | :--- | :--- |
| **`/`** | **Overview** | Editorial hero, executive KPI summary, 4-stage crew status strip, and one-click scenario presets. |
| **`/brief`** | **Event Brief & Conditions** | Vintage admission-ticket registration form, live right-hand Admission Stub (`Cost/Guest`, prep window, constraints), and the **Crisis Stress-Test Bar**. |
| **`/war-room`** | **AI Debate & Planning Log** | Live SSE streaming debate between Aarav, Maya, and Vikram with paced playback, **Replay Debate**, and the **Before vs. After Diff Ledger**. |
| **`/checklist`** | **Printed Task Slips** | Phase-filterable task slips (`Before Event`, `Setup`, `During Event`), owner roles, live completion progress, and inline custom task creation. |
| **`/report`** | **Final Event Kit & Audit** | Print-ready dossier uniting the 5-minute ticket timeline, 100%-reconciled budget ledger, Vikram's inspection sheet, and Markdown / PDF exports. |

### Screenshots

| Editorial Overview (`/`) | Admission Ticket Brief (`/brief`) |
| :---: | :---: |
| ![TrioPlan Overview](./docs/screenshots/01-overview.png) | ![Event Brief & Admission Stub](./docs/screenshots/02-brief-ticket.png) |

| Live War Room Debate & Diff Ledger (`/war-room`) | Final Event Kit & Audit Report (`/report`) |
| :---: | :---: |
| ![War Room Debate](./docs/screenshots/03-war-room.png) | ![Final Event Kit & Audit](./docs/screenshots/04-report-kit.png) |

---

## Multi-Agent Architecture

```mermaid
flowchart LR
    U["Event Brief & Hard Constraints<br/>(/brief)"] --> A["01 · Aarav (Mastermind)<br/>Timeline Bounds & Budget Rules"]
    A --> M1["02 · Maya (Workhorse)<br/>Builds Draft 1"]
    M1 --> DET["03a · Deterministic Auditor<br/>Math, 5-Min Snap & Venue Rules"]
    DET --> V["03b · Vikram (Risk Hawk)<br/>Flags CRITICAL & ADVISORY Tickets"]
    V -- "Audit Tickets (ISS-xx)" --> M2["04 · Maya (Revision Pass)<br/>Patches Flaws + Before/After Diff"]
    M2 --> SIGN["05 · Final Validator Sign-Off<br/>100% Budget Parity & Zero Overlaps"]
    SIGN -->|"Verified"| KIT["Final Event Kit<br/>(/checklist & /report)"]
    SIGN -. "API 429 / Timeout" .-> FB["Resilience Fallback Engine<br/>(Identical SSE Stream)"]
    FB --> SIGN
```

### Meet the Crew

- **01 · Aarav — Event Director (Mastermind):** Analyzes lead time (`daysUntilEvent`), per-guest economics (`budgetPerGuest`), and venue setting to lock hard timeline bounds, check-in scaling, meal-window mandates, and budget weights.
- **02 · Maya — Lead Producer (Workhorse):** Generates Draft 1 (schedule, budget ledger, phased checklist), then executes targeted revisions after Vikram's critique—logging every fix in the **Before vs. After Diff Ledger**.
- **03 · Vikram — Risk Hawk (Devil's Advocate):** Combines deterministic code audits with operational risk checks (catering per-head sanity, entry bottlenecks, outdoor rain/wind exposure, hybrid livestream bandwidth/audio failover, and AV single-point failures).

---

## Key Features

- **Real-Time SSE War Room (`/api/plan`):** Streams each agent stage live with active-speaker indicators, readable stage pacing, a **Skip Animation** toggle, and a **Replay Debate** button for instant walkthroughs without extra API calls.
- **One-Click Crisis Stress-Tester:** Mutate any active brief with **`-20% Budget Cut`**, **`+50% Guest Surge`**, **`Switch to Outdoor`**, or **`AV / Power Failure`** and watch the crew rebalance schedules, reserves, and audit tickets live.
- **Deterministic Post-Processing (`src/lib/validator.ts`):**
  - Clean 5-minute snapped timestamps with dedicated Setup/Buffer slots.
  - Exact integer budget cap matching + 100% largest-remainder percentage shares.
  - Hard venue & constraint enforcement (Outdoor weather reserve, Hybrid livestream redundancy, Veg/Allergen labeling, AV dry-run checks).
- **Ephemeral Session State + Refresh Protection:** All planning state lives in shared in-memory React context across all 5 routes—keeping sessions clean and private on tab close, with a native browser `beforeunload` confirmation popup preventing accidental refreshes.
- **Client-Ready Exports & Prompt Transparency:** One-click **Copy Markdown**, **Download `.md`**, clean `@media print` **PDF Dossier** (with page-break protection), and an in-app **Prompt Blueprint Modal** showing the exact system prompts driving each agent.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, `runtime = "nodejs"` SSE streaming) & React
- **Language & Validation:** TypeScript (`strict: true`) & Zod 4
- **AI Engine:** `@google/genai` (`gemini-3.5-flash-lite` primary with automatic `gemini-3.8-flash` fallback + deterministic local resilience fallback)
- **Styling & Typography:** Tailwind CSS v4, Editorial Parchment design system (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`), Lucide Icons, self-hosted portraits (`public/avatars/`)

---

## Prompt Engineering Highlights

TrioPlan was developed through structured schema-first prompting rather than ad-hoc one-shot generations:

1. **Primary Identity Rule:** Forces Aarav and Maya to anchor every schedule block, budget category, and checklist item to `eventType`, ignoring stale or contradictory free-text notes.
2. **Code-First Verification:** LLMs never grade their own arithmetic—`src/lib/validator.ts` audits sums, overlaps, timestamps, and venue/chip rules deterministically and feeds violations directly into Vikram's audit context.
3. **1-to-1 Issue Resolution:** Maya's revision pass must explicitly map every `ISS-xx` ticket raised by Vikram to a concrete patch and Before/After diff entry.

Full system prompts and iteration logs are documented in **[PROMPTS.md](./PROMPTS.md)** and **[AGENTS.md](./AGENTS.md)**.

---

## Local Setup & Deployment

```bash
# 1. Clone the repository
git clone [https://github.com/YOUR-USERNAME/YOUR-REPO.git](https://github.com/YOUR-USERNAME/YOUR-REPO.git)
cd YOUR-REPO

# 2. Install dependencies
npm install

# 3. Configure environment variables
cp .env.example .env.local
# Add your Google AI Studio key inside .env.local:
# GEMINI_API_KEY=your_actual_gemini_api_key

# 4. Run the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Scripts

- `npm run dev` — Start local development server
- `npm run build` — Run TypeScript checks and build production bundle
- `npm start` — Run production server
- `npm run lint` — Run ESLint

### Deploying to Vercel

1. Import this repository into Vercel.
2. Add `GEMINI_API_KEY` under **Project Settings → Environment Variables**.
3. Deploy (the SSE route `/api/plan` exports `runtime = "nodejs"`).

---

## Project Structure

```text
├── public/avatars/              # Self-hosted editorial portraits (Aarav, Maya, Vikram)
├── docs/screenshots/            # Product screenshots for documentation
├── src/
│   ├── app/
│   │   ├── api/plan/route.ts    # Streaming SSE multi-agent orchestration endpoint
│   │   ├── brief/page.tsx       # Event Brief, Admission Stub & Crisis Bar
│   │   ├── war-room/page.tsx    # Live 4-stage AI debate & Diff Ledger
│   │   ├── checklist/page.tsx   # Interactive Printed Task Slips
│   │   ├── report/page.tsx      # Final Event Kit, Budget Ledger & Print PDF
│   │   └── page.tsx             # Editorial Overview & KPI Dashboard
│   ├── context/                 # Ephemeral multi-page EventKitContext + beforeunload guard
│   ├── components/              # AppShell (collapsible sidebar), AgentAvatar, modals, tabs
│   └── lib/                     # gemini.ts, prompts.ts, validator.ts, fallbackPlanner.ts, export.ts
├── AGENTS.md                    # Detailed agent roles & pipeline specification
├── PROMPTS.md                   # Complete system prompts & prompt engineering log
└── .env.example                 # Safe environment variable template
```

---

## Roadmap

- **Vendor Quote OCR:** Upload vendor PDFs/invoices to replace AI estimates with contracted quotes and deposit tracking.
- **Multi-Tier Plan Comparison:** Generate Economy, Balanced, and Premium event kits side by side from one brief.
- **Optional Cloud Sync & Team Roles:** Opt-in database storage with shared live links for organizers, finance leads, and event-day volunteers.
