# TrioPlan — Adversarial Multi-Agent Event Studio

> **Built for PromptWars x Syntax Squad** — Three AI agents (**Aarav**, **Maya**, and **Vikram**) plus a deterministic TypeScript validator plan, stress-test, reject, and verify your event schedule, budget split, and checklist in real time.

**Live Demo:** [https://YOUR-VERCEL-URL.vercel.app](https://YOUR-VERCEL-URL.vercel.app)

![Next.js](https://img.shields.io/badge/Next.js-16_App_Router-000000?style=flat-square&logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Google Gemini](https://img.shields.io/badge/Google_Gemini-%40google%2Fgenai-4285F4?style=flat-square&logo=google&logoColor=white)
![Zod](https://img.shields.io/badge/Validation-Zod_4-3E67B1?style=flat-square)

---

## The Problem & Why TrioPlan Wins

Single-prompt AI event planners hand organizers unverified guesses that fail in real production:

- **Broken Budget Math:** Line items silently exceed the budget cap, miss contingency buffers, or print stale totals.
- **Schedule Collisions:** Parallel or overlapping time slots make the run-of-show impossible to execute on event day.
- **Unrealistic Dates & Stale Context:** Tasks get scheduled in the past or after the event, and leftover notes pollute new event types.
- **Zero Accountability:** Users cannot tell what the model guessed vs. what was actually checked.

**TrioPlan wins by replacing one-shot generation with a 5-stage adversarial verification loop:**

- Every draft passes through a **pure TypeScript Deterministic Audit Engine** (`src/lib/validator.ts`) before and after LLM revision.
- **Vikram (Devil's Advocate)** combines code-detected violations with real-world operational risk tickets (`ISS-01`, `ISS-02`, ...), rejecting flawed drafts back to **Maya (Workhorse)** for targeted fixes.
- **Final Audit Sign-Off** enforces a transparent **4-Pillar Weighted Confidence Score** and flips to **`Needs Human Approval`** if any critical check remains unresolved.

---

## Multi-Agent Architecture & Tech Stack

**Core Stack:** Next.js 16 (App Router, `runtime = "nodejs"` SSE streaming), TypeScript, Tailwind CSS v4, `@google/genai` (`gemini-3.5-flash-lite` primary with `ThinkingLevel.MINIMAL`, automatic `gemini-3.8-flash` fallback with `ThinkingLevel.LOW` on 429/503/unavailable errors), Zod schema validation with automatic 1-retry correction, and Lucide icons.

```mermaid
flowchart LR
    U["Event Brief Input"] --> M["01 · Aarav (Mastermind)<br/>Strategy & Hard Constraints"]
    M --> W1["02 · Maya (Workhorse)<br/>Initial Draft Plan"]
    W1 --> DET["03a · Deterministic Validator<br/>Budget Math, Overlaps & Dates"]
    DET --> DA["03b · Vikram (Devil's Advocate)<br/>Assigns ISS-01..N & Rejects Draft"]
    DA -- "Rejection Tickets (ISS-xx)" --> W2["04 · Maya (Revision Mode)<br/>1-to-1 Issue Resolution"]
    W2 --> FIX["05 · Final Audit Sign-Off<br/>Auto-Repair + 4-Pillar Score"]
    FIX -->|"0 Critical Errors"| PASS["Verified Plan Ready"]
    FIX -->|"Critical Failure Remains"| GATE["Needs Human Approval Gate"]
```

### How the 5-Stage Pipeline Works

1. **`01 · Aarav (Mastermind / Event Director)`** — Analyzes lead time (`daysUntilEvent`), per-guest economics (`budgetPerGuest`), and `eventScale` (`intimate` | `medium` | `large`) to lock `hardConstraints`, `budgetStrategy`, and area briefs while enforcing the **Primary Identity Rule**.
2. **`02 · Maya (Workhorse / Lead Producer)`** — Translates Aarav's brief into 6–10 non-overlapping 24-hour `HH:MM` schedule slots, 6–9 positive-cost budget items (including a 5%+ reserve), and 8–12 phased checklist tasks inside `[todayDate, eventDate]`.
3. **`03 · Deterministic Code Validator + Vikram (Devil's Advocate / Risk Hawk)`** — `runDeterministicAudit` checks exact sums, non-positive costs, 5% contingency reserve, schedule time overlaps, checklist calendar bounds, and section minimums. Vikram preserves every deterministic ticket, uncovers 2–4 real-world operational flaws (catering realism, power/AV backup, crowd congestion, lead times), normalizes IDs (`ISS-01`, `ISS-02`, ...), and bounces the draft back to Maya.
4. **`04 · Maya (Verified Revision)`** — Resolves every `critical` and `warning` ticket, returning `changesMade[]` and explicit `resolutions[]` mapped 1-to-1 to each `ISS-xx` ID (`RESOLVED` or `NEEDS REVIEW`).
5. **`05 · Final Audit Sign-Off`** — Runs `enforceZeroOverlapsAndMath` and re-runs `runDeterministicAudit`, then computes the **4-Pillar Weighted Confidence Score**:
   - **Budget Math & Reserve (30%)**
   - **Schedule Feasibility (25%)**
   - **Task Completeness (25%)**
   - **Risk & Audit Clearance (20%)**
   - If any critical deterministic check remains unresolved, the score is capped below `75` and the status shifts to **`Needs Human Approval`**.

---

## Core Features Built

- **Live SSE Crew Room:** Real-time Server-Sent Events (`/api/plan` with 5s keepalive heartbeats) streaming conversational handoffs, rejection tickets, and final verification sign-off.
- **Interactive Schedule Flowchart:** Connected step-by-step run-of-show flowchart with clickable nodes for full operational notes, duration pills, category color bars, and a `Flowchart | List` toggle.
- **Live Chaos Simulator (4 Shocks + Diff):** Stress-test any finished plan with **`-20% Budget Cut`**, **`+50 Surprise Guests`**, **`3 Days Earlier`**, or **`Compound Crisis (-20% Budget + 50 Guests)`**, complete with a collapsible **Original vs. Revised Impact Diff** and one-click **Revert to Original Plan**.
- **Master Action Checklist:** Dedicated full-width checklist grouped by event phase (`Weeks Before`, `Week Of`, `Day Before`, `Event Day`), linked to matching budget line items, persisted in `localStorage`, with inline **"+ Add Custom Task"** support.
- **Client-Ready Exports & Transparency:** Clean printable A4 **PDF Dossier**, **CSV**, and **Markdown** exports, an in-app **Prompt Blueprint** modal (`src/components/PromptInspectorModal.tsx`), and explicit *"AI-Estimated Allocations · Verify against local vendor quotes"* badges plus unallocated budget delta tracking.

---

## Key Prompts Used

### Structured Build Methodology

TrioPlan was built through a 5-step iterative prompt engineering sequence:

1. **Architecture & Data Contracts:** Defined strict TypeScript + Zod contracts (`EventInput`, `MastermindBrief`, `EventPlan`, `AuditReport`, `StreamEvent`) before writing any UI.
2. **SSE Orchestration & Latency Tuning:** Built the 4-call streaming `/api/plan` state machine using `gemini-3.5-flash-lite` (`ThinkingLevel.MINIMAL`) with automatic `gemini-3.8-flash` (`ThinkingLevel.LOW`) fallback and 1-retry JSON self-correction.
3. **Deterministic Audit Engine:** Offloaded all arithmetic, time-overlap, and ISO-date boundary checks into pure TypeScript (`src/lib/validator.ts`) so LLMs never grade their own math.
4. **Interactive Studio UI & Flowchart:** Built the Living Neon Aurora workspace, clickable Schedule Flowchart, dedicated Action Checklist, and clean A4 PDF dossier.
5. **Adversarial Hardening:** Added `ISS-xx` ID mapping, 4-pillar deterministic confidence scoring, human-approval gating, compound crisis diffs, and the Primary Identity Rule.

### Core Role & Constraint Snippets (`src/lib/prompts.ts`)

- **Primary Identity Rule (Shared by Aarav & Maya):**
  > `eventType is the PRIMARY identity of this event. Every schedule block, budget category, and checklist item MUST authentically belong to eventType (e.g., for a wedding: rituals, venue/mandap, guest welcome, feast, photography/decor; for a birthday: cake, games, decor, snacks). If optional context contains leftover or contradictory notes from another event type, prioritize eventType and ignore contradictory elements rather than replacing the core event.`

- **Aarav (`buildMastermindPrompt`):**
  > `You are Mastermind, a seasoned Event Director and executive producer. Analyze lead time (daysUntilEvent) and per-guest economics (budgetPerGuest) for guest scale. Define hardConstraints (staying <= budget cap, >= 5% contingency, zero overlapping schedule slots, realistic checklist dates) and explicit taskAssignments for schedule, budget, and checklist.`

- **Maya (`buildWorkhorseDraftPrompt` & `buildWorkhorseRevisionPrompt`):**
  > `Draft: Produce 6 to 10 schedule items in 24-hour HH:MM format with ZERO overlaps, 6 to 9 positive-cost budget items with >= 5% Contingency/Reserve totaling <= budget cap, and 8 to 12 checklist tasks within [todayDate, eventDate].`  
  > `Revision: Resolve EVERY critical and warning ticket raised by the deterministic validator and Devil's Advocate, and populate "resolutions" mapping EVERY issue id (e.g. "ISS-01", "ISS-02") to { issueId, status: "RESOLVED" | "NEEDS REVIEW", actionTaken }.`

- **Vikram (`buildDevilsAdvocatePrompt`):**
  > `You are Devil's Advocate, a ruthless Event Risk Auditor and production veteran. Preserve EVERY deterministic issue supplied to you (source: "deterministic") and uncover 2 to 4 genuine real-world operational flaws (under-budgeted catering per guest, congested check-in windows, missing power/Wi-Fi backup, permits, or unrealistic lead times). Set passed = false whenever any critical issue or serious operational risk exists.`

See [PROMPTS.md](./PROMPTS.md) for the complete system prompts and prompt engineering log.

---

## Local Setup & Deployment

```bash
# 1. Clone the repository
git clone https://github.com/YOUR-USERNAME/YOUR-REPO.git
cd YOUR-REPO

# 2. Install dependencies
npm install

# 3. Configure your Gemini API key
cp .env.example .env.local
# Edit .env.local and set: GEMINI_API_KEY=your_actual_gemini_api_key

# 4. Start the development server
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

Available scripts from `package.json`:

- `npm run dev` — Start local Next.js development server
- `npm run build` — Build production bundle
- `npm start` — Run production server
- `npm run lint` — Run ESLint checks

**Deploying to Vercel:** Import the repository in Vercel, add `GEMINI_API_KEY` under **Project Settings → Environment Variables**, and deploy (`src/app/api/plan/route.ts` exports `runtime = "nodejs"` and `maxDuration = 60`).

---

## Post-Hackathon Roadmap

- **Vendor CRM & Quotation OCR:** Upload real vendor PDFs/invoices to replace AI-estimated costs with contracted quotes and track deposits.
- **Persistent Database & Multi-User Roles:** Move plans from `localStorage` to a database with role-based permissions for organizers, volunteers, and finance leads.
- **Economy / Balanced / Premium Multi-Plan Generation:** Generate three side-by-side budget and scope tiers from a single event brief.
- **Mobile Event-Day Command Mode:** Live run-of-show countdown timer with owner check-ins and instant delay cascading during the event.
#   P r o m p t W a r s - x - S y n t a x - S q u a d  
 