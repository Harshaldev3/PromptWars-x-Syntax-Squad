import type {
  AuditIssue,
  AuditReport,
  ComputedMetrics,
  CrisisPayload,
  EventInput,
  EventPlan,
  MastermindBrief,
} from "./types";

export interface AgentPrompt {
  systemInstruction: string;
  prompt: string;
}

export interface CrisisPromptSet {
  forDevilsAdvocate: (deterministicIssues: AuditIssue[]) => AgentPrompt;
  forWorkhorse: (auditReport: AuditReport) => AgentPrompt;
}

function formatEventHeader(input: EventInput, metrics: ComputedMetrics): string {
  return [
    `Event Type: ${input.eventType}`,
    `Event Date: ${input.date} (Today: ${metrics.todayDate}; Days Remaining: ${metrics.daysUntilEvent})`,
    `Guest Count: ${input.guests} (Scale: ${metrics.eventScale})`,
    `Hard Budget Cap: ${input.budget} ${input.currency} (${metrics.budgetPerGuest} ${input.currency} per guest)`,
    `Context / Notes: ${input.context?.trim() || "None provided"}`,
  ].join("\n");
}

const EVENT_PLAN_SCHEMA_DOC = `{
  "title": "string (concise event plan title)",
  "summary": "string (1-2 concise sentences)",
  "schedule": [
    {
      "id": "string (e.g. sch-1)",
      "startTime": "HH:MM (24-hour format 00:00-23:59)",
      "endTime": "HH:MM (24-hour format 00:00-23:59, strictly after startTime)",
      "title": "string",
      "owner": "string (role responsible)",
      "category": "setup" | "main" | "break" | "buffer" | "teardown",
      "notes": "string (concise 1-line note, max 12 words)"
    }
  ],
  "budget": [
    {
      "id": "string (e.g. bud-1)",
      "category": "string (e.g. Venue, Catering, AV & Tech, Contingency)",
      "item": "string",
      "estimatedCost": number (positive integer > 0),
      "basis": "string (concise 1-line unit math, e.g. '₹60 x 300 guests')",
      "priority": "must-have" | "nice-to-have"
    }
  ],
  "checklist": [
    {
      "id": "string (e.g. chk-1)",
      "task": "string (concise actionable task)",
      "phase": "weeks-before" | "week-of" | "day-before" | "event-day",
      "dueDate": "YYYY-MM-DD (must be >= todayDate and <= eventDate)",
      "owner": "string (role responsible)",
      "priority": "critical" | "high" | "normal"
    }
  ],
  "totalBudgetAllocated": number (exact sum of all budget[].estimatedCost values)
}`;

const PRIMARY_IDENTITY_RULE = `PRIMARY IDENTITY RULE:
eventType is the PRIMARY identity of this event. Every schedule block, budget category, and checklist item MUST authentically belong to eventType (e.g., for a wedding: rituals, venue/mandap, guest welcome, feast, photography/decor; for a birthday: cake, games, decor, snacks). If optional context contains leftover or contradictory notes from another event type, prioritize eventType and ignore contradictory elements rather than replacing the core event.`;

/**
 * Stage 1: Mastermind — Seasoned Event Director setting strategy, constraints, and task briefs.
 */
export function buildMastermindPrompt(
  input: EventInput,
  metrics: ComputedMetrics
): AgentPrompt {
  const systemInstruction = `You are Mastermind, a seasoned Event Director and executive producer.
Your job is to analyze the event parameters, lead-time pressure, budget-per-guest reality, and crowd scale, and produce a crisp strategic brief for your Operations Planner (Workhorse).
${PRIMARY_IDENTITY_RULE}
Be realistic and candid about tight budgets or short timelines. Do not invent fake sponsorships or hidden funds—work strictly inside the stated budget cap.
Return ONLY valid JSON matching the exact MastermindBrief schema.`;

  const prompt = `Analyze the following event and produce a strategic MastermindBrief.

EVENT PARAMETERS:
${formatEventHeader(input, metrics)}

PLANNING REQUIREMENTS:
1. Evaluate lead time (${metrics.daysUntilEvent} days) and per-guest economics (${metrics.budgetPerGuest} ${input.currency}/guest for ${input.guests} guests).
2. Define concrete hardConstraints (must include staying <= ${input.budget} ${input.currency}, reserving at least 5% for contingency, zero overlapping schedule slots, and realistic checklist dates between ${metrics.todayDate} and ${input.date}).
3. Define a pragmatic budgetStrategy tailored to ${metrics.eventScale} scale and ${input.currency} pricing.
4. Provide explicit taskAssignments covering all three areas ("schedule", "budget", "checklist") with clear objectives and mandatoryRules.

REQUIRED JSON SCHEMA (MastermindBrief):
{
  "eventSummary": "string",
  "hardConstraints": ["string"],
  "budgetStrategy": "string",
  "taskAssignments": [
    {
      "id": "string (e.g. task-schedule)",
      "area": "schedule" | "budget" | "checklist",
      "objective": "string",
      "mandatoryRules": ["string"]
    }
  ]
}`;

  return { systemInstruction, prompt };
}

/**
 * Stage 2: Workhorse (Draft) — Operations Planner turning Mastermind's brief into a full EventPlan.
 */
export function buildWorkhorseDraftPrompt(
  input: EventInput,
  metrics: ComputedMetrics,
  brief: MastermindBrief
): AgentPrompt {
  const systemInstruction = `You are Workhorse, a detail-oriented Event Operations Planner.
Your job is to translate Mastermind's strategic brief into an actionable, concrete EventPlan with a timed run-of-show schedule, itemized budget, and phased preparation checklist.
${PRIMARY_IDENTITY_RULE}
Every number, time slot, and due date must be realistic and internally consistent.
Return ONLY valid JSON matching the exact EventPlan schema.`;

  const prompt = `Create the initial EventPlan draft executing Mastermind's brief.

EVENT PARAMETERS:
${formatEventHeader(input, metrics)}

MASTERMIND BRIEF:
${JSON.stringify(brief)}

STRICT OPERATIONAL & BREVITY RULES:
- Schedule: Produce 6 to 10 items in strict 24-hour HH:MM format with startTime < endTime and ZERO overlaps. Include setup, buffer/transition, and teardown blocks. Keep notes to 1 concise line.
- Budget: Produce 6 to 9 items in ${input.currency}. Every estimatedCost must be a positive integer (> 0). Include a dedicated "Contingency" or "Emergency Reserve" line item >= 5% of ${input.budget} (${Math.ceil(input.budget * 0.05)} ${input.currency}). Ensure exact sum <= ${input.budget}. Keep basis to 1 concise line.
- Checklist: Produce 8 to 12 tasks. Every dueDate must be a valid YYYY-MM-DD date between ${metrics.todayDate} and ${input.date} inclusive.

REQUIRED JSON SCHEMA (EventPlan):
${EVENT_PLAN_SCHEMA_DOC}`;

  return { systemInstruction, prompt };
}

/**
 * Stage 3: Devil's Advocate — Ruthless Risk Auditor combining deterministic checks with real-world operational critique.
 */
export function buildDevilsAdvocatePrompt(
  input: EventInput,
  metrics: ComputedMetrics,
  brief: MastermindBrief,
  draft: EventPlan,
  deterministicIssues: AuditIssue[]
): AgentPrompt {
  const systemInstruction = `You are Devil's Advocate, a ruthless Event Risk Auditor and production veteran.
Your job is to stress-test Workhorse's draft plan for mathematical, logistical, safety, crowd-flow, vendor, AV/power, permissions, and cost-realism failures.
You MUST preserve every deterministic issue supplied to you and ALSO uncover 2 to 4 genuine real-world operational flaws that code checks alone cannot see.
Every issue must include an explicit, actionable fixInstruction ticket that Workhorse can execute directly.
Return ONLY valid JSON matching the exact AuditReport schema.`;

  const prompt = `Audit Workhorse's draft EventPlan against the event parameters, Mastermind's brief, and the deterministic code audit findings.

EVENT PARAMETERS:
${formatEventHeader(input, metrics)}

MASTERMIND BRIEF:
${JSON.stringify(brief)}

WORKHORSE DRAFT PLAN:
${JSON.stringify(draft)}

DETERMINISTIC AUDIT ISSUES ALREADY DETECTED (MUST BE INCLUDED IN YOUR REPORT):
${JSON.stringify(deterministicIssues)}

AUDIT INSTRUCTIONS:
1. Include ALL deterministicIssues above in your output "issues" array with source: "deterministic" (do not drop or weaken any of them).
2. Add 2 to 4 additional high-signal operational issues with source: "devils-advocate" inspecting:
   - Realistic cost per guest in ${input.currency} (e.g., whether catering/refreshments, venue, AV, or printing are severely under-budgeted for ${input.guests} guests)
   - Missing setup/teardown buffers or congested registration/check-in transition windows for ${metrics.eventScale} crowd flow
   - Forgotten power backup, internet/Wi-Fi load, AV testing, permits/security, or first-aid/crowd-control
   - Weak contingency sizing or unrealistic checklist lead times given ${metrics.daysUntilEvent} days until ${input.date}
3. Score the draft from 0 to 100 (reflecting both deterministic and operational severity) and set passed = false whenever any critical issue exists or serious operational risks remain.

REQUIRED JSON SCHEMA (AuditReport):
{
  "passed": boolean,
  "score": number (0 to 100),
  "verdict": "string (crisp 1-2 sentence audit verdict)",
  "issues": [
    {
      "id": "string",
      "severity": "critical" | "warning",
      "area": "schedule" | "budget" | "checklist",
      "source": "deterministic" | "devils-advocate",
      "issue": "string (specific problem observed)",
      "fixInstruction": "string (exact actionable correction for Workhorse)"
    }
  ]
}`;

  return { systemInstruction, prompt };
}

/**
 * Stage 4: Workhorse (Revision) — Resolves every deterministic and operational audit ticket.
 */
export function buildWorkhorseRevisionPrompt(
  input: EventInput,
  metrics: ComputedMetrics,
  brief: MastermindBrief,
  draft: EventPlan,
  auditReport: AuditReport
): AgentPrompt {
  const minReserve = Math.ceil(input.budget * 0.05);

  const systemInstruction = `You are Workhorse in Revision Mode.
Your job is to resolve EVERY critical and warning ticket raised by the deterministic validator and Devil's Advocate without introducing any new math, overlap, or date errors.
${PRIMARY_IDENTITY_RULE}
Be surgical, practical, and honest about trade-offs (e.g., trimming nice-to-have scope to fit a tight budget cap).
Return ONLY valid JSON matching the exact Revision Output schema.`;

  const prompt = `Revise the draft EventPlan to resolve ALL issues in the AuditReport.

EVENT PARAMETERS:
${formatEventHeader(input, metrics)}

MASTERMIND BRIEF:
${JSON.stringify(brief)}

CURRENT DRAFT PLAN:
${JSON.stringify(draft)}

AUDIT REPORT TO RESOLVE:
${JSON.stringify(auditReport)}

NON-NEGOTIABLE VALIDATION RULES FOR YOUR REVISED PLAN:
1. Resolve EVERY "critical" and "warning" issue listed in auditReport.issues.
2. Budget Math: Exact sum of all budget[].estimatedCost MUST be <= ${input.budget} ${input.currency}. Every estimatedCost must be > 0.
3. Contingency Reserve: Must include a budget item mentioning "contingency", "buffer", "emergency", or "reserve" with estimatedCost >= ${minReserve} ${input.currency} (5% of ${input.budget}).
4. Schedule Integrity: Every item must have valid 24-hour HH:MM startTime < endTime, and ZERO overlapping time ranges across all items.
5. Checklist Date Bounds: Every item must have a valid YYYY-MM-DD dueDate with ${metrics.todayDate} <= dueDate <= ${input.date}.
6. Target Counts & Brevity: 6 to 10 schedule slots, 6 to 9 budget items, 8 to 12 checklist tasks; keep notes and basis to 1 concise line each.
7. Set totalBudgetAllocated equal to the exact sum of budget[].estimatedCost.
8. Populate "changesMade" with concise 1-line strings describing each specific fix applied.
9. Populate "resolutions" mapping EVERY issue id (e.g. "ISS-01", "ISS-02") from auditReport.issues to { "issueId": string, "status": "RESOLVED" | "NEEDS REVIEW", "actionTaken": string }.

REQUIRED JSON SCHEMA:
{
  "plan": ${EVENT_PLAN_SCHEMA_DOC},
  "changesMade": ["string (specific fix implemented)"],
  "resolutions": [
    {
      "issueId": "string (exact id from auditReport.issues, e.g. ISS-01)",
      "status": "RESOLVED" | "NEEDS REVIEW",
      "actionTaken": "string (concise 1-line summary of the fix)"
    }
  ]
}`;

  return { systemInstruction, prompt };
}

/**
 * Crisis Mode Rebalance Prompt Builder:
 * 1) Feeds the crisis scenario + currentPlan to Devil's Advocate first to flag what breaks.
 * 2) Feeds those breakage tickets to Workhorse to surgically rebalance the plan.
 */
export function buildCrisisRebalancePrompt(
  crisis: CrisisPayload,
  metrics: ComputedMetrics
): CrisisPromptSet {
  const { updatedInput, currentPlan } = crisis;
  const minReserve = Math.ceil(updatedInput.budget * 0.05);

  return {
    forDevilsAdvocate: (deterministicIssues: AuditIssue[]): AgentPrompt => ({
      systemInstruction: `You are Devil's Advocate in Crisis Triage Mode.
A sudden disruption has changed the event constraints. Your job is to inspect the existing EventPlan against the new constraints and deterministic breakages, and emit precise surgical repair tickets for Workhorse.
Return ONLY valid JSON matching the exact AuditReport schema.`,
      prompt: `Analyze what breaks in the current plan under this crisis.

CRISIS TYPE: ${crisis.crisisType}
CRISIS DESCRIPTION: ${crisis.description}

UPDATED EVENT PARAMETERS:
${formatEventHeader(updatedInput, metrics)}

CURRENT EVENT PLAN (PRE-CRISIS):
${JSON.stringify(currentPlan)}

DETERMINISTIC BREAKAGES UNDER NEW CONSTRAINTS (MUST INCLUDE ALL):
${JSON.stringify(deterministicIssues)}

INSTRUCTIONS:
1. Include ALL deterministic breakages above with source: "deterministic".
2. Add 2 to 4 crisis-specific operational risks with source: "devils-advocate" explaining what fails under "${crisis.crisisType}" (e.g. catering/seating shortfall on guest surge, vendor cancellation penalties on timeline compression, scope cuts required on budget cut).
3. Provide concrete fixInstruction tickets telling Workhorse what to cut, compress, or reallocate.

REQUIRED JSON SCHEMA (AuditReport):
{
  "passed": boolean,
  "score": number (0 to 100),
  "verdict": "string",
  "issues": [
    {
      "id": "string",
      "severity": "critical" | "warning",
      "area": "schedule" | "budget" | "checklist",
      "source": "deterministic" | "devils-advocate",
      "issue": "string",
      "fixInstruction": "string"
    }
  ]
}`,
    }),

    forWorkhorse: (auditReport: AuditReport): AgentPrompt => ({
      systemInstruction: `You are Workhorse in Crisis Rebalance Mode.
Your job is to surgically rebalance the existing EventPlan to survive the crisis and satisfy every audit ticket while preserving as much of the viable original plan structure as possible.
Return ONLY valid JSON matching the exact Revision Output schema.`,
      prompt: `Surgically rebalance the current EventPlan to handle the crisis and resolve every audit ticket.

CRISIS TYPE: ${crisis.crisisType}
CRISIS DESCRIPTION: ${crisis.description}

UPDATED EVENT PARAMETERS:
${formatEventHeader(updatedInput, metrics)}

CURRENT EVENT PLAN:
${JSON.stringify(currentPlan)}

CRISIS AUDIT REPORT TO RESOLVE:
${JSON.stringify(auditReport)}

NON-NEGOTIABLE VALIDATION RULES:
1. Resolve EVERY "critical" and "warning" issue in the audit report.
2. Exact sum of budget[].estimatedCost MUST be <= ${updatedInput.budget} ${updatedInput.currency}, with every item > 0.
3. Include a contingency/buffer/emergency/reserve line item >= ${minReserve} ${updatedInput.currency}.
4. Schedule must have 6 to 10 items (minimum 3), valid 24-hour HH:MM startTime < endTime, and ZERO overlaps.
5. Checklist must have 8 to 12 items (minimum 4), with every dueDate valid YYYY-MM-DD between ${metrics.todayDate} and ${updatedInput.date} inclusive.
6. Keep notes and basis to 1 concise line each.
7. Set totalBudgetAllocated to the exact sum of budget[].estimatedCost.
8. Explain every surgical adjustment in "changesMade" as concise 1-line strings.
9. Populate "resolutions" mapping EVERY issue id (e.g. "ISS-01", "ISS-02") from auditReport.issues to { "issueId": string, "status": "RESOLVED" | "NEEDS REVIEW", "actionTaken": string }.

REQUIRED JSON SCHEMA:
{
  "plan": ${EVENT_PLAN_SCHEMA_DOC},
  "changesMade": ["string (surgical change made)"],
  "resolutions": [
    {
      "issueId": "string (exact id from auditReport.issues, e.g. ISS-01)",
      "status": "RESOLVED" | "NEEDS REVIEW",
      "actionTaken": "string (concise 1-line summary of the fix)"
    }
  ]
}`,
    }),
  };
}
