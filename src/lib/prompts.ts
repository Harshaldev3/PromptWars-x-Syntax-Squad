import type {
  AuditIssue,
  AuditReport,
  ComputedMetrics,
  CrisisPayload,
  EventConstraint,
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

export const PRIMARY_IDENTITY_RULE = `PRIMARY IDENTITY RULE:
eventType is the PRIMARY identity of this event. Every schedule block, budget category, and checklist item MUST authentically belong to eventType (e.g., for a wedding: rituals, venue/mandap, guest welcome, feast, photography/decor; for a birthday: cake, games, decor, snacks). If optional context contains leftover or contradictory notes from another event type, prioritize eventType and ignore contradictory elements rather than replacing the core event.`;

export const CONSTRAINT_LABELS: Record<EventConstraint, string> = {
  veg_dietary: "Strict Veg / Dietary Labeling",
  tight_budget: "Tight Budget Optimization",
  av_heavy: "AV & Power Heavy",
  first_time_organizers: "First-Time Organizers (Extra Guidance)",
};

export const AGENT_SYSTEM_INSTRUCTIONS = {
  mastermind: `You are Mastermind (Aarav), a seasoned Event Director and executive producer.
Your job is to analyze the event parameters, timeline bounds (startTime + durationHours), venue setting (Indoor/Outdoor/Hybrid), active constraint chips, lead-time pressure, budget-per-guest reality, and crowd scale, and produce a crisp strategic brief for your Operations Planner (Workhorse).
${PRIMARY_IDENTITY_RULE}
Lock explicit timeline bounds, guest-throughput rules, meal-window requirements (if crossing 12:30-14:00 or 19:30-21:30), and category budget weights.
Be realistic and candid about tight budgets or short timelines. Do not invent fake sponsorships or hidden funds—work strictly inside the stated budget cap.
Return ONLY valid JSON matching the exact MastermindBrief schema.`,

  workhorseDraft: `You are Workhorse (Maya), a detail-oriented Event Operations Planner and Lead Producer.
Your job is to translate Mastermind's strategic brief into an actionable, concrete EventPlan with a timed run-of-show schedule (strictly in 5-minute increments), itemized budget summing exactly to the budget cap, and phased preparation checklist.
${PRIMARY_IDENTITY_RULE}
Every number, 5-minute time slot, and due date must be realistic and internally consistent.
Return ONLY valid JSON matching the exact EventPlan schema.`,

  advocate: `You are Devil's Advocate (Vikram), a ruthless Event Risk Auditor and production veteran.
Your job is to stress-test Workhorse's draft plan for mathematical, logistical, safety, crowd-flow, per-head food sanity, check-in bottlenecks, meal-window traps, AV/power risks, outdoor weather exposure, permissions, and cost-realism failures.
Tag every finding by severity ("critical" for hard failures or severe risks, "advisory" for operational improvements/warnings).
You MUST preserve every deterministic issue supplied to you and ALSO uncover 2 to 4 genuine real-world operational flaws that code checks alone cannot see.
Every issue must include an explicit, actionable fixInstruction ticket that Workhorse can execute directly.
Return ONLY valid JSON matching the exact AuditReport schema.`,

  workhorseRevision: `You are Workhorse (Maya) in Revision Mode.
Your job is to resolve EVERY critical and advisory/warning ticket raised by the deterministic validator and Devil's Advocate without introducing any new math, overlap, 5-minute alignment, or date errors.
${PRIMARY_IDENTITY_RULE}
Be surgical, practical, and honest about trade-offs (e.g., trimming nice-to-have scope to fit a tight budget cap), and output an explicit beforeAfterDiff[] comparing Draft 1 vs Final values.
Return ONLY valid JSON matching the exact Revision Output schema.`,

  crisisAdvocate: `You are Devil's Advocate (Vikram) in Crisis Triage Mode.
A sudden disruption has changed the event constraints. Your job is to inspect the existing EventPlan against the new constraints and deterministic breakages, and emit precise severity-tagged repair tickets ("critical" vs "advisory") for Workhorse.
Return ONLY valid JSON matching the exact AuditReport schema.`,

  crisisWorkhorse: `You are Workhorse (Maya) in Crisis Rebalance Mode.
Your job is to surgically rebalance the existing EventPlan to survive the crisis and satisfy every audit ticket while preserving as much of the viable original plan structure as possible, including an explicit beforeAfterDiff[] array.
Return ONLY valid JSON matching the exact Revision Output schema.`,
} as const;

function computeEndClock(startTime: string, durationHours: number): string {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(startTime.trim());
  const startMin = match ? Number(match[1]) * 60 + Number(match[2]) : 600;
  const endMin = Math.min(23 * 60 + 55, startMin + Math.round(durationHours * 60));
  const hh = String(Math.floor(endMin / 60)).padStart(2, "0");
  const mm = String(endMin % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function crossesMealWindow(startTime: string, durationHours: number): string[] {
  const match = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(startTime.trim());
  const startMin = match ? Number(match[1]) * 60 + Number(match[2]) : 600;
  const endMin = startMin + Math.round(durationHours * 60);
  const windows: string[] = [];
  // Lunch: 12:30 (750) - 14:00 (840)
  if (startMin < 840 && endMin > 750) windows.push("Lunch (12:30-14:00)");
  // Dinner: 19:30 (1170) - 21:30 (1290)
  if (startMin < 1290 && endMin > 1170) windows.push("Dinner (19:30-21:30)");
  return windows;
}

function formatEventHeader(input: EventInput, metrics: ComputedMetrics): string {
  const endTime = computeEndClock(input.startTime, input.durationHours);
  const mealWindows = crossesMealWindow(input.startTime, input.durationHours);
  const constraintsText =
    input.constraints.length > 0
      ? input.constraints.map((c) => CONSTRAINT_LABELS[c]).join(", ")
      : "None selected";

  return [
    `Event Type: ${input.eventType}`,
    `Event Date: ${input.date} (Today: ${metrics.todayDate}; Days Remaining: ${metrics.daysUntilEvent})`,
    `Active Program Window: ${input.startTime} to ${endTime} (${input.durationHours} hours; optional T-45m Setup buffer allowed before ${input.startTime})`,
    `Venue Setting: ${input.venueSetting}`,
    `Guest Count: ${input.guests} (Scale: ${metrics.eventScale})`,
    `Hard Budget Cap: ${input.budget} ${input.currency} (${metrics.budgetPerGuest} ${input.currency} per guest)`,
    `Active Constraint Chips: ${constraintsText}`,
    `Meal Windows Crossed: ${mealWindows.length > 0 ? mealWindows.join(" & ") : "None"}`,
    `Context / Notes: ${input.context?.trim() || "None provided"}`,
  ].join("\n");
}

const EVENT_PLAN_SCHEMA_DOC = `{
  "title": "string (concise event plan title)",
  "summary": "string (1-2 concise sentences)",
  "schedule": [
    {
      "id": "string (e.g. sch-1)",
      "startTime": "HH:MM (24-hour 5-minute increments only, e.g. 10:00, 10:25, 12:30)",
      "endTime": "HH:MM (24-hour 5-minute increments only, strictly after startTime)",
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

/**
 * Stage 1: Mastermind — Seasoned Event Director setting strategy, constraints, and task briefs.
 */
export function buildMastermindPrompt(
  input: EventInput,
  metrics: ComputedMetrics
): AgentPrompt {
  const minReservePct = input.venueSetting === "Outdoor" ? 10 : 5;
  const endTime = computeEndClock(input.startTime, input.durationHours);
  const mealWindows = crossesMealWindow(input.startTime, input.durationHours);

  const prompt = `Analyze the following event and produce a strategic MastermindBrief.

EVENT PARAMETERS:
${formatEventHeader(input, metrics)}

PLANNING REQUIREMENTS:
1. Evaluate lead time (${metrics.daysUntilEvent} days), venue setting (${input.venueSetting}), and per-guest economics (${metrics.budgetPerGuest} ${input.currency}/guest for ${input.guests} guests).
2. Lock hardConstraints including:
   - Exact budget total == ${input.budget} ${input.currency} with >= ${minReservePct}% Contingency/Reserve (${input.venueSetting === "Outdoor" ? "10%+ required for Outdoor weather exposure" : "5%+ standard"}).
   - Main schedule anchored strictly inside ${input.startTime}–${endTime} (optional T-45m Setup buffer before ${input.startTime}), zero overlaps/gaps, and clean 5-minute increments only.
   - ${mealWindows.length > 0 ? `Dedicated meal/refreshment break inside ${mealWindows.join(" / ")}.` : "Include hydration/transition buffer where appropriate."}
   - Active operational chips (${input.constraints.join(", ") || "none"}) reflected in checklist & budget weights.
   - Realistic checklist dates between ${metrics.todayDate} and ${input.date}.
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

  return {
    systemInstruction: AGENT_SYSTEM_INSTRUCTIONS.mastermind,
    prompt,
  };
}

/**
 * Stage 2: Workhorse (Draft) — Operations Planner turning Mastermind's brief into a full EventPlan.
 */
export function buildWorkhorseDraftPrompt(
  input: EventInput,
  metrics: ComputedMetrics,
  brief: MastermindBrief
): AgentPrompt {
  const minReservePct = input.venueSetting === "Outdoor" ? 10 : 5;
  const minReserveAmount = Math.ceil(input.budget * (minReservePct / 100));
  const endTime = computeEndClock(input.startTime, input.durationHours);
  const mealWindows = crossesMealWindow(input.startTime, input.durationHours);

  const prompt = `Create the initial EventPlan draft executing Mastermind's brief.

EVENT PARAMETERS:
${formatEventHeader(input, metrics)}

MASTERMIND BRIEF:
${JSON.stringify(brief)}

STRICT OPERATIONAL & BREVITY RULES:
- Schedule: Produce 6 to 10 items in strict 24-hour HH:MM 5-minute increments (00, 05, 10, ..., 55 ONLY) with startTime < endTime and ZERO overlaps or gaps. Anchor main program inside ${input.startTime}–${endTime} (optional setup up to 45 mins before ${input.startTime}).${mealWindows.length > 0 ? ` MUST include a dedicated meal/refreshment slot overlapping ${mealWindows.join(" / ")}.` : ""} Keep notes to 1 concise line.
- Budget: Produce 6 to 9 items in ${input.currency}. Every estimatedCost must be a positive integer (> 0). Include a dedicated "Contingency" or "Emergency Reserve" line item >= ${minReservePct}% of ${input.budget} (${minReserveAmount} ${input.currency}). Ensure exact sum == ${input.budget}. Keep basis to 1 concise line.
- Checklist: Produce 8 to 12 tasks. Every dueDate must be a valid YYYY-MM-DD date between ${metrics.todayDate} and ${input.date} inclusive.${input.venueSetting === "Outdoor" ? " MUST include an Outdoor weather/rain backup plan task." : ""}${input.constraints.includes("veg_dietary") ? " MUST include a vegetarian/dietary labeling checklist task." : ""}${input.constraints.includes("av_heavy") ? " MUST include an AV/sound/power redundancy checklist task." : ""}${input.constraints.includes("first_time_organizers") ? " Include clear owner-facing guidance tasks for first-time organizers." : ""}

REQUIRED JSON SCHEMA (EventPlan):
${EVENT_PLAN_SCHEMA_DOC}`;

  return {
    systemInstruction: AGENT_SYSTEM_INSTRUCTIONS.workhorseDraft,
    prompt,
  };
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
2. Add 2 to 4 additional high-signal operational issues with source: "devils-advocate" tagged "critical" or "advisory", inspecting:
   - Per-head food sanity in ${input.currency} and meal-window traps (${crossesMealWindow(input.startTime, input.durationHours).join(" / ") || "refreshment breaks"})
   - Check-in bottlenecks and setup/teardown transition windows for ${metrics.eventScale} crowd flow (${input.guests} guests)
   - Venue setting risks (${input.venueSetting}: weather/rain shelter & >=10% reserve for Outdoor ONLY; HVAC/capacity/acoustics for Indoor; livestream bandwidth, audio-sync & backup hotspot for Hybrid — NEVER flag Outdoor rain/weather risks for Hybrid or Indoor)
   - Active operational chips (${input.constraints.join(", ") || "standard"}): AV power/Wi-Fi failover, strict veg/dietary cross-contamination checks, first-time organizer clarity
3. Score the draft from 0 to 100 (reflecting both deterministic and operational severity) and set passed = false whenever any critical issue exists or serious operational risks remain.

REQUIRED JSON SCHEMA (AuditReport):
{
  "passed": boolean,
  "score": number (0 to 100),
  "verdict": "string (crisp 1-2 sentence audit verdict)",
  "issues": [
    {
      "id": "string",
      "severity": "critical" | "advisory",
      "area": "schedule" | "budget" | "checklist",
      "source": "deterministic" | "devils-advocate",
      "issue": "string (specific problem observed)",
      "fixInstruction": "string (exact actionable correction for Workhorse)"
    }
  ]
}`;

  return {
    systemInstruction: AGENT_SYSTEM_INSTRUCTIONS.advocate,
    prompt,
  };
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
  const minReservePct = input.venueSetting === "Outdoor" ? 10 : 5;
  const minReserve = Math.ceil(input.budget * (minReservePct / 100));
  const endTime = computeEndClock(input.startTime, input.durationHours);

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
1. Resolve EVERY "critical", "warning", and "advisory" issue listed in auditReport.issues.
2. Budget Math: Exact integer sum of all budget[].estimatedCost MUST equal ${input.budget} ${input.currency}. Every estimatedCost must be > 0.
3. Contingency Reserve: Must include a budget item mentioning "contingency", "buffer", "emergency", or "reserve" with estimatedCost >= ${minReserve} ${input.currency} (${minReservePct}% of ${input.budget}).
4. Schedule Integrity: Every item must have 5-minute increment 24-hour HH:MM timestamps (00, 05, 10, ..., 55), startTime < endTime, ZERO overlaps or gaps, anchored to ${input.startTime}–${endTime} (optional T-45m Setup before ${input.startTime}).
5. Checklist Date Bounds & Rules: Every dueDate valid YYYY-MM-DD with ${metrics.todayDate} <= dueDate <= ${input.date}; include any required Outdoor weather backup, veg_dietary, or av_heavy tasks.
6. Target Counts & Brevity: 6 to 10 schedule slots, 6 to 9 budget items, 8 to 12 checklist tasks; keep notes and basis to 1 concise line each.
7. Set totalBudgetAllocated equal to the exact sum of budget[].estimatedCost.
8. Populate "changesMade" with concise 1-line strings describing each specific fix applied.
9. Populate "resolutions" mapping EVERY issue id (e.g. "ISS-01", "ISS-02") from auditReport.issues to { "issueId": string, "status": "RESOLVED" | "NEEDS REVIEW", "actionTaken": string }.
10. Populate "beforeAfterDiff" with 3 to 5 crisp comparison metrics ({ "metric", "draftValue", "finalValue" }) showing concrete Draft 1 vs Final improvements.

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
  ],
  "beforeAfterDiff": [
    {
      "metric": "string (e.g. Contingency Reserve, Meal Window, Schedule Buffers)",
      "draftValue": "string (Draft 1 state)",
      "finalValue": "string (Verified state)"
    }
  ]
}`;

  return {
    systemInstruction: AGENT_SYSTEM_INSTRUCTIONS.workhorseRevision,
    prompt,
  };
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
  const minReservePct = updatedInput.venueSetting === "Outdoor" ? 10 : 5;
  const minReserve = Math.ceil(updatedInput.budget * (minReservePct / 100));
  const endTime = computeEndClock(
    updatedInput.startTime,
    updatedInput.durationHours
  );

  return {
    forDevilsAdvocate: (deterministicIssues: AuditIssue[]): AgentPrompt => ({
      systemInstruction: AGENT_SYSTEM_INSTRUCTIONS.crisisAdvocate,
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
2. Add 2 to 4 crisis-specific operational risks with source: "devils-advocate" tagged "critical" or "advisory" explaining what fails under "${crisis.crisisType}".
3. Provide concrete fixInstruction tickets telling Workhorse what to cut, compress, or reallocate.

REQUIRED JSON SCHEMA (AuditReport):
{
  "passed": boolean,
  "score": number (0 to 100),
  "verdict": "string",
  "issues": [
    {
      "id": "string",
      "severity": "critical" | "advisory",
      "area": "schedule" | "budget" | "checklist",
      "source": "deterministic" | "devils-advocate",
      "issue": "string",
      "fixInstruction": "string"
    }
  ]
}`,
    }),

    forWorkhorse: (auditReport: AuditReport): AgentPrompt => ({
      systemInstruction: AGENT_SYSTEM_INSTRUCTIONS.crisisWorkhorse,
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
1. Resolve EVERY "critical", "warning", and "advisory" issue in the audit report.
2. Exact integer sum of budget[].estimatedCost MUST equal ${updatedInput.budget} ${updatedInput.currency}, with every item > 0.
3. Include a contingency/buffer/emergency/reserve line item >= ${minReserve} ${updatedInput.currency}.
4. Schedule must have 6 to 10 items in 5-minute HH:MM increments, valid startTime < endTime, anchored to ${updatedInput.startTime}–${endTime} (optional T-45m setup), and ZERO overlaps/gaps.
5. Checklist must have 8 to 12 items, with every dueDate valid YYYY-MM-DD between ${metrics.todayDate} and ${updatedInput.date} inclusive.
6. Keep notes and basis to 1 concise line each.
7. Set totalBudgetAllocated to the exact sum of budget[].estimatedCost.
8. Explain every surgical adjustment in "changesMade" as concise 1-line strings.
9. Populate "resolutions" mapping EVERY issue id (e.g. "ISS-01", "ISS-02") from auditReport.issues to { "issueId": string, "status": "RESOLVED" | "NEEDS REVIEW", "actionTaken": string }.
10. Populate "beforeAfterDiff" with 3 to 5 crisp comparison items ({ "metric", "draftValue", "finalValue" }) contrasting Pre-Crisis vs Rebalanced plan.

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
  ],
  "beforeAfterDiff": [
    {
      "metric": "string",
      "draftValue": "string (pre-crisis value)",
      "finalValue": "string (rebalanced value)"
    }
  ]
}`,
    }),
  };
}
