import type {
  AuditIssue,
  AuditReport,
  BeforeAfterDiffItem,
  BudgetParitySummary,
  ComputedMetrics,
  EventConstraint,
  EventInput,
  EventPlan,
  FinalAuditSummary,
  IssueResolution,
  MastermindBrief,
  SupportedCurrency,
  VenueSetting,
} from "./types";
import {
  buildFallbackAuditReport,
  buildFallbackDraftPlan,
  buildFallbackMastermindBrief,
  buildFallbackRevisedPlan,
} from "./fallbackPlanner";
import {
  computeMetrics,
  computeWeightedConfidenceScore,
  recalculatePlanTotal,
  runDeterministicAudit,
  verifyExactBudgetParity,
} from "./validator";

export type ShockKind =
  | "budget_cut"
  | "guest_surge"
  | "switch_outdoor"
  | "av_failure";

export interface JudgePreset {
  id: string;
  serial: string;
  label: string;
  categoryKind: "fest" | "workshop" | "birthday" | "conference";
  story: string;
  difficultyStamp: string;
  stampTone: "tight" | "balanced" | "sprint";
  eventType: string;
  daysAhead: number;
  startTime: string;
  durationHours: number;
  venueSetting: VenueSetting;
  budget: number;
  currency: SupportedCurrency;
  guests: number;
  constraints: EventConstraint[];
  context: string;
}

export const JUDGE_PRESETS: JudgePreset[] = [
  {
    id: "tech-fest",
    serial: "KIT-01",
    label: "College Tech Fest",
    categoryKind: "fest",
    story:
      "300 students across auditorium & courtyard for a 9-hour hackathon—stretch every rupee for AV, lunch break, and stage ops.",
    difficultyStamp: "TIGHT · ₹133/GUEST",
    stampTone: "tight",
    eventType: "College Tech Fest",
    daysAhead: 14,
    startTime: "09:00",
    durationHours: 9,
    venueSetting: "Hybrid",
    budget: 40000,
    currency: "INR",
    guests: 300,
    constraints: ["tight_budget", "av_heavy"],
    context:
      "Campus auditorium + courtyard demos, 1-day hackathon & tech talks",
  },
  {
    id: "ai-workshop",
    serial: "KIT-02",
    label: "AI Hands-On Workshop",
    categoryKind: "workshop",
    story:
      "60 builders bringing laptops into a college lab—requires extension boards, Wi-Fi failover, lunch break, and clear runbook.",
    difficultyStamp: "MODERATE · ₹250/GUEST",
    stampTone: "balanced",
    eventType: "AI Hands-On Workshop",
    daysAhead: 10,
    startTime: "10:00",
    durationHours: 5,
    venueSetting: "Indoor",
    budget: 15000,
    currency: "INR",
    guests: 60,
    constraints: ["av_heavy", "first_time_organizers"],
    context:
      "College computer lab, heavy laptop power & projector setup, working lunch",
  },
  {
    id: "birthday",
    serial: "KIT-03",
    label: "Tight-Budget Birthday",
    categoryKind: "birthday",
    story:
      "40 guests on an outdoor home terrace in 5 days flat—strict veg dinner, fairy lights, weather backup, and zero overrun.",
    difficultyStamp: "OUTDOOR · 5D · ₹200/GUEST",
    stampTone: "sprint",
    eventType: "Tight-Budget Birthday",
    daysAhead: 5,
    startTime: "18:00",
    durationHours: 4.5,
    venueSetting: "Outdoor",
    budget: 8000,
    currency: "INR",
    guests: 40,
    constraints: ["veg_dietary", "tight_budget"],
    context: "Home terrace evening celebration with acoustic playlist & veg dinner",
  },
];

export const VENUE_OPTIONS: Array<{
  value: VenueSetting;
  label: string;
  note: string;
}> = [
  { value: "Indoor", label: "Indoor", note: "5% reserve floor" },
  { value: "Outdoor", label: "Outdoor", note: "10% reserve + weather backup" },
  { value: "Hybrid", label: "Hybrid", note: "Indoor + courtyard flow" },
];

export const CONSTRAINT_CHIPS: Array<{
  id: EventConstraint;
  label: string;
}> = [
  { id: "veg_dietary", label: "Veg / Dietary" },
  { id: "tight_budget", label: "Tight Budget" },
  { id: "av_heavy", label: "AV Heavy" },
  { id: "first_time_organizers", label: "First-Time Organizers" },
];

export const CURRENCY_OPTIONS: Array<{
  value: SupportedCurrency;
  label: string;
}> = [
  { value: "INR", label: "INR (₹)" },
  { value: "USD", label: "USD ($)" },
  { value: "EUR", label: "EUR (€)" },
];

export function addDaysISO(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

export function getClientTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function inferEventCategory(
  eventType: string
): "fest" | "workshop" | "birthday" | "conference" {
  const lower = eventType.toLowerCase();
  if (/birthday|anniversary|party|wedding|celebration|terrace/.test(lower)) {
    return "birthday";
  }
  if (/workshop|lab|bootcamp|training|clinic|seminar/.test(lower)) {
    return "workshop";
  }
  if (/fest|festival|carnival|hackathon|fair|gala/.test(lower)) {
    return "fest";
  }
  return "conference";
}

export interface SampleKitBundle {
  input: EventInput;
  metrics: ComputedMetrics;
  brief: MastermindBrief;
  draft: EventPlan;
  auditReport: AuditReport;
  plan: EventPlan;
  changesMade: string[];
  resolutions: IssueResolution[];
  beforeAfterDiff: BeforeAfterDiffItem[];
  finalAudit: FinalAuditSummary;
  budgetParity: BudgetParitySummary;
}

/**
 * Builds a deterministic, mathematically verified sample Event Kit so every
 * sub-route is richly populated and immediately inspectable on first visit.
 */
export function buildSampleKit(
  referenceTodayIso: string = "2026-12-14"
): SampleKitBundle {
  const preset = JUDGE_PRESETS[0];
  const eventDate = addDaysISO(referenceTodayIso, preset.daysAhead);
  const input: EventInput = {
    eventType: preset.eventType,
    date: eventDate,
    startTime: preset.startTime,
    durationHours: preset.durationHours,
    venueSetting: preset.venueSetting,
    budget: preset.budget,
    currency: preset.currency,
    guests: preset.guests,
    constraints: [...preset.constraints],
    context: preset.context,
  };

  const [ry, rm, rd] = referenceTodayIso.split("-").map(Number);
  const refNow = new Date(ry, rm - 1, rd, 12, 0, 0);
  const metrics = computeMetrics(input, refNow);

  const brief = buildFallbackMastermindBrief(input, metrics);
  const draft = recalculatePlanTotal(buildFallbackDraftPlan(input, metrics));
  const deterministicIssues: AuditIssue[] = runDeterministicAudit(
    input,
    draft,
    metrics.todayDate
  );
  const auditReport = buildFallbackAuditReport(
    input,
    metrics,
    draft,
    deterministicIssues
  );
  const revised = buildFallbackRevisedPlan(input, metrics, draft, auditReport);
  const remainingDeterministicIssues = runDeterministicAudit(
    input,
    revised.plan,
    metrics.todayDate
  );
  const resolvedCount = revised.resolutions.filter(
    (r) => r.status === "RESOLVED"
  ).length;
  const { score, passed, breakdown } = computeWeightedConfidenceScore(
    input,
    revised.plan,
    remainingDeterministicIssues,
    auditReport.issues.length,
    resolvedCount
  );
  const budgetParity = verifyExactBudgetParity(input, revised.plan.budget);

  return {
    input,
    metrics,
    brief,
    draft,
    auditReport,
    plan: revised.plan,
    changesMade: revised.changesMade,
    resolutions: revised.resolutions,
    beforeAfterDiff: revised.beforeAfterDiff,
    finalAudit: {
      passed,
      remainingDeterministicIssues,
      finalScore: score,
      breakdown,
    },
    budgetParity,
  };
}
