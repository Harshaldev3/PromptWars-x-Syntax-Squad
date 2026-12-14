import { z } from "zod";

// ============================================================================
// Core Input & Metrics Contracts
// ============================================================================

export const VenueSettingSchema = z.enum(["Indoor", "Outdoor", "Hybrid"]);
export type VenueSetting = z.infer<typeof VenueSettingSchema>;

export const SupportedCurrencySchema = z.enum(["INR", "USD", "EUR"]);
export type SupportedCurrency = z.infer<typeof SupportedCurrencySchema>;

export const EventConstraintSchema = z.enum([
  "veg_dietary",
  "tight_budget",
  "av_heavy",
  "first_time_organizers",
]);
export type EventConstraint = z.infer<typeof EventConstraintSchema>;

export const EventInputSchema = z.object({
  eventType: z.string().trim().min(1, "Event type is required"),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "Date must be in YYYY-MM-DD format"),
  startTime: z
    .string()
    .regex(/^([01]\d|2[0-3]):([0-5]\d)$/, "Start time must be in HH:MM format")
    .default("10:00"),
  durationHours: z
    .number()
    .min(0.5, "Duration must be at least 0.5 hours")
    .max(24, "Duration cannot exceed 24 hours")
    .refine((val) => Math.round(val * 2) === val * 2, {
      message: "Duration must be in 0.5-hour increments",
    })
    .default(6),
  venueSetting: VenueSettingSchema.default("Indoor"),
  budget: z
    .number()
    .int("Budget must be a whole integer")
    .positive("Budget must be a positive integer"),
  currency: SupportedCurrencySchema.default("INR"),
  guests: z
    .number()
    .int("Guests must be a whole integer")
    .positive("Guests must be a positive integer"),
  constraints: z.array(EventConstraintSchema).default([]),
  context: z.string().trim().optional(),
});

export type EventInput = z.infer<typeof EventInputSchema>;

export const ComputedMetricsSchema = z.object({
  todayDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  daysUntilEvent: z.number().int(),
  budgetPerGuest: z.number(),
  eventScale: z.enum(["intimate", "medium", "large"]),
});

export type ComputedMetrics = z.infer<typeof ComputedMetricsSchema>;

// ============================================================================
// Agent 1: Mastermind Contracts
// ============================================================================

export const TaskAssignmentSchema = z.object({
  id: z.string().min(1),
  area: z.enum(["schedule", "budget", "checklist"]),
  objective: z.string().min(1),
  mandatoryRules: z.array(z.string()),
});

export const MastermindBriefSchema = z.object({
  eventSummary: z.string().min(1),
  hardConstraints: z.array(z.string()),
  budgetStrategy: z.string().min(1),
  taskAssignments: z.array(TaskAssignmentSchema).min(1),
});

export type MastermindBrief = z.infer<typeof MastermindBriefSchema>;

// ============================================================================
// Agent 2: Workhorse Plan Contracts
// ============================================================================

export const ScheduleItemSchema = z.object({
  id: z.string().min(1),
  startTime: z.string().min(1),
  endTime: z.string().min(1),
  title: z.string().min(1),
  owner: z.string().min(1),
  category: z.enum(["setup", "main", "break", "buffer", "teardown"]),
  notes: z.string(),
});

export type ScheduleItem = z.infer<typeof ScheduleItemSchema>;

export const BudgetItemSchema = z.object({
  id: z.string().min(1),
  category: z.string().min(1),
  item: z.string().min(1),
  estimatedCost: z.number(),
  basis: z.string().min(1),
  priority: z.enum(["must-have", "nice-to-have"]),
});

export type BudgetItem = z.infer<typeof BudgetItemSchema>;

export const ChecklistItemSchema = z.object({
  id: z.string().min(1),
  task: z.string().min(1),
  phase: z.enum(["weeks-before", "week-of", "day-before", "event-day"]),
  dueDate: z.string().min(1),
  owner: z.string().min(1),
  priority: z.enum(["critical", "high", "normal"]),
});

export type ChecklistItem = z.infer<typeof ChecklistItemSchema>;

export const EventPlanSchema = z.object({
  title: z.string().min(1),
  summary: z.string().min(1),
  schedule: z.array(ScheduleItemSchema),
  budget: z.array(BudgetItemSchema),
  checklist: z.array(ChecklistItemSchema),
  totalBudgetAllocated: z.number(),
});

export type EventPlan = z.infer<typeof EventPlanSchema>;

// ============================================================================
// Agent 3: Devil's Advocate & Deterministic Audit Contracts
// ============================================================================

export const AuditIssueSchema = z.object({
  id: z.string().min(1),
  severity: z.enum(["critical", "warning", "advisory"]),
  area: z.enum(["schedule", "budget", "checklist"]),
  source: z.enum(["deterministic", "devils-advocate"]),
  issue: z.string().min(1),
  fixInstruction: z.string().min(1),
});

export type AuditIssue = z.infer<typeof AuditIssueSchema>;

export const AuditReportSchema = z.object({
  passed: z.boolean(),
  score: z.number().min(0).max(100),
  verdict: z.string().min(1),
  issues: z.array(AuditIssueSchema),
});

export type AuditReport = z.infer<typeof AuditReportSchema>;

// ============================================================================
// Workhorse Revision, Before/After Diff & Crisis Contracts
// ============================================================================

export const IssueResolutionSchema = z.object({
  issueId: z.string().min(1),
  status: z.enum(["RESOLVED", "NEEDS REVIEW"]),
  actionTaken: z.string().min(1),
});

export type IssueResolution = z.infer<typeof IssueResolutionSchema>;

export const BeforeAfterDiffItemSchema = z.object({
  metric: z.string().min(1),
  draftValue: z.string().min(1),
  finalValue: z.string().min(1),
});

export type BeforeAfterDiffItem = z.infer<typeof BeforeAfterDiffItemSchema>;

export interface ConfidencePillar {
  key: "budget" | "schedule" | "checklist" | "audit";
  label: string;
  weight: number;
  score: number;
  detail: string;
}

export interface BudgetParitySummary {
  exactCapMatch: boolean;
  exactPercentParity: boolean;
  categoryShares: Array<{
    category: string;
    amount: number;
    sharePct: number;
  }>;
  lineShares: Record<string, number>;
}

export type EngineMode = "live-gemini" | "resilience-fallback";

export const WorkhorseRevisionOutputSchema = z.object({
  plan: EventPlanSchema,
  changesMade: z.array(z.string()),
  resolutions: z.array(IssueResolutionSchema).optional(),
  beforeAfterDiff: z.array(BeforeAfterDiffItemSchema).optional(),
});

export type WorkhorseRevisionOutput = z.infer<
  typeof WorkhorseRevisionOutputSchema
>;

export const CrisisPayloadSchema = z.object({
  crisisType: z.enum([
    "budget_cut",
    "guest_surge",
    "timeline_compress",
    "custom",
  ]),
  description: z.string().trim().min(1, "Crisis description is required"),
  updatedInput: EventInputSchema,
  currentPlan: EventPlanSchema,
});

export type CrisisPayload = z.infer<typeof CrisisPayloadSchema>;

export const PlanRequestSchema = z.discriminatedUnion("mode", [
  z.object({
    mode: z.literal("plan"),
    input: EventInputSchema,
    forceFallback: z.boolean().optional(),
  }),
  z.object({
    mode: z.literal("crisis"),
    crisis: CrisisPayloadSchema,
    forceFallback: z.boolean().optional(),
  }),
]);

export type PlanRequest = z.infer<typeof PlanRequestSchema>;

// ============================================================================
// SSE Stream Event Discriminated Union
// ============================================================================

export type StreamStage =
  | "mastermind"
  | "workhorse_draft"
  | "advocate_audit"
  | "workhorse_revision"
  | "verified"
  | "error";

export interface FinalAuditSummary {
  passed: boolean;
  remainingDeterministicIssues: AuditIssue[];
  finalScore: number;
  breakdown?: ConfidencePillar[];
}

export type StreamEvent =
  | {
      type: "status";
      stage: StreamStage;
      message: string;
      timestamp: number;
    }
  | {
      type: "metrics";
      data: ComputedMetrics;
    }
  | {
      type: "mastermind";
      stage: "mastermind";
      data: MastermindBrief;
    }
  | {
      type: "workhorse_draft";
      stage: "workhorse_draft";
      data: EventPlan;
    }
  | {
      type: "advocate_audit";
      stage: "advocate_audit";
      data: AuditReport;
    }
  | {
      type: "workhorse_revision";
      stage: "workhorse_revision";
      data: {
        plan: EventPlan;
        changesMade: string[];
        resolutions?: IssueResolution[];
        beforeAfterDiff: BeforeAfterDiffItem[];
        finalAudit: FinalAuditSummary;
      };
    }
  | {
      type: "verified";
      stage: "verified";
      engineMode: EngineMode;
      data: {
        plan: EventPlan;
        changesMade: string[];
        resolutions: IssueResolution[];
        beforeAfterDiff: BeforeAfterDiffItem[];
        finalAudit: FinalAuditSummary;
        budgetParity: BudgetParitySummary;
        engineMode: EngineMode;
      };
    }
  | {
      type: "error";
      stage: "error";
      message: string;
    };
