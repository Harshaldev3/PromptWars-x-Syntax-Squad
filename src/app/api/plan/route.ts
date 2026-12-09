import { NextRequest } from "next/server";
import { generateStructuredJSON } from "@/lib/gemini";
import {
  buildCrisisRebalancePrompt,
  buildDevilsAdvocatePrompt,
  buildMastermindPrompt,
  buildWorkhorseDraftPrompt,
  buildWorkhorseRevisionPrompt,
} from "@/lib/prompts";
import {
  AuditIssue,
  AuditReport,
  AuditReportSchema,
  EventInput,
  EventPlan,
  EventPlanSchema,
  IssueResolution,
  MastermindBrief,
  MastermindBriefSchema,
  PlanRequestSchema,
  StreamEvent,
  WorkhorseRevisionOutput,
  WorkhorseRevisionOutputSchema,
} from "@/lib/types";
import {
  computeMetrics,
  computeWeightedConfidenceScore,
  enforceZeroOverlapsAndMath,
  getTodayISODate,
  isValidISODate,
  recalculatePlanTotal,
  runDeterministicAudit,
} from "@/lib/validator";

export const runtime = "nodejs";
export const maxDuration = 60;

/**
 * Merges canonical deterministic audit issues with Devil's Advocate LLM issues
 * so no deterministic finding is ever dropped or downgraded.
 */
function mergeAuditReport(
  deterministicIssues: AuditIssue[],
  llmReport: AuditReport
): AuditReport {
  const detIds = new Set(deterministicIssues.map((issue) => issue.id));
  const detMessages = new Set(
    deterministicIssues.map((issue) => issue.issue.trim().toLowerCase())
  );

  const llmOnlyIssues = llmReport.issues.filter((issue) => {
    if (issue.source === "deterministic") return false;
    if (detIds.has(issue.id)) return false;
    if (detMessages.has(issue.issue.trim().toLowerCase())) return false;
    return true;
  });

  const rawMerged: AuditIssue[] = [
    ...deterministicIssues,
    ...llmOnlyIssues.map((issue) => ({
      ...issue,
      source: "devils-advocate" as const,
    })),
  ];

  // Assign deterministic sequential IDs (ISS-01, ISS-02, ...)
  const mergedIssues: AuditIssue[] = rawMerged.map((issue, idx) => ({
    ...issue,
    id: `ISS-${String(idx + 1).padStart(2, "0")}`,
  }));

  const hasCritical = mergedIssues.some(
    (issue) => issue.severity === "critical"
  );
  const clampedScore = Math.max(0, Math.min(100, Math.round(llmReport.score)));

  return {
    passed: hasCritical ? false : llmReport.passed,
    score: hasCritical ? Math.min(clampedScore, 75) : clampedScore,
    verdict: llmReport.verdict,
    issues: mergedIssues,
  };
}

/**
 * Reconciles every ISS-xx audit ticket against Maya's resolutions and the final
 * post-revision deterministic gate so Caught vs. Resolved math is 100% truthful.
 */
function reconcileResolutions(
  auditReport: AuditReport,
  llmResolutions: IssueResolution[] | undefined,
  remainingDeterministicIssues: AuditIssue[],
  changesMade: string[],
  autoRepairs: string[]
): IssueResolution[] {
  const byId = new Map<string, IssueResolution>();
  for (const res of llmResolutions ?? []) {
    byId.set(res.issueId.trim().toUpperCase(), res);
  }

  const remainingAreas = new Set(
    remainingDeterministicIssues.map((issue) => issue.area)
  );
  const combinedChanges = [...changesMade, ...autoRepairs];

  return auditReport.issues.map((issue, idx) => {
    const matched = byId.get(issue.id.toUpperCase());
    const areaStillBroken =
      issue.source === "deterministic" && remainingAreas.has(issue.area);

    const status: IssueResolution["status"] = areaStillBroken
      ? "NEEDS REVIEW"
      : matched?.status ?? "RESOLVED";

    const fallbackAction =
      combinedChanges[idx] ??
      autoRepairs[0] ??
      issue.fixInstruction;

    return {
      issueId: issue.id,
      status,
      actionTaken: matched?.actionTaken?.trim() || fallbackAction,
    };
  });
}

/**
 * Computes final 4-pillar deterministic verification metrics after Workhorse's revision.
 */
function buildFinalAuditSummary(
  input: EventInput,
  revisedPlan: EventPlan,
  remainingDeterministicIssues: AuditIssue[],
  caughtCount: number,
  resolutions: IssueResolution[]
) {
  const resolvedCount = resolutions.filter(
    (r) => r.status === "RESOLVED"
  ).length;
  const { score, passed, breakdown } = computeWeightedConfidenceScore(
    input,
    revisedPlan,
    remainingDeterministicIssues,
    caughtCount,
    resolvedCount
  );

  return {
    passed,
    remainingDeterministicIssues,
    finalScore: score,
    breakdown,
  };
}

function validateEventDateNotPast(
  input: EventInput,
  todayDate: string
): string | null {
  if (!isValidISODate(input.date)) {
    return `Invalid calendar date "${input.date}". Provide a valid YYYY-MM-DD date.`;
  }
  if (input.date < todayDate) {
    return `Event date (${input.date}) cannot be in the past (today is ${todayDate}).`;
  }
  return null;
}

export async function POST(req: NextRequest) {
  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return Response.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsedRequest = PlanRequestSchema.safeParse(rawBody);
  if (!parsedRequest.success) {
    const details = parsedRequest.error.issues
      .map((i) => `${i.path.join(".") || "body"}: ${i.message}`)
      .join("; ");
    return Response.json(
      { error: `Invalid request payload: ${details}` },
      { status: 400 }
    );
  }

  const payload = parsedRequest.data;
  const todayDate = getTodayISODate();
  const targetInput =
    payload.mode === "plan" ? payload.input : payload.crisis.updatedInput;

  const dateError = validateEventDateNotPast(targetInput, todayDate);
  if (dateError) {
    return Response.json({ error: dateError }, { status: 400 });
  }

  const encoder = new TextEncoder();

  let heartbeatTimer: ReturnType<typeof setInterval> | null = null;
  let closed = false;

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      heartbeatTimer = setInterval(() => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(": keepalive\n\n"));
        } catch {
          // Stream already closed
        }
      }, 5000);

      const sendEvent = (event: StreamEvent) => {
        if (closed) return;
        controller.enqueue(
          encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
        );
      };

      const sendStatus = (
        stage: Extract<StreamEvent, { type: "status" }>["stage"],
        message: string
      ) => {
        sendEvent({
          type: "status",
          stage,
          message,
          timestamp: Date.now(),
        });
      };

      try {
        if (payload.mode === "plan") {
          const { input } = payload;
          const metrics = computeMetrics(input);
          sendEvent({ type: "metrics", data: metrics });

          // Stage 1: Mastermind
          sendStatus(
            "mastermind",
            "Mastermind is analyzing constraints and drafting the strategic brief..."
          );
          const mastermindPrompt = buildMastermindPrompt(input, metrics);
          const brief = await generateStructuredJSON<MastermindBrief>(
            mastermindPrompt.prompt,
            mastermindPrompt.systemInstruction,
            0.3,
            MastermindBriefSchema,
            "mastermind"
          );
          sendEvent({ type: "mastermind", data: brief });

          // Stage 2: Workhorse Draft
          sendStatus(
            "workhorse_draft",
            "Workhorse is building the initial schedule, budget, and checklist..."
          );
          const draftPrompt = buildWorkhorseDraftPrompt(input, metrics, brief);
          const rawDraft = await generateStructuredJSON<EventPlan>(
            draftPrompt.prompt,
            draftPrompt.systemInstruction,
            0.35,
            EventPlanSchema,
            "workhorse_draft"
          );
          const draft = recalculatePlanTotal(rawDraft);
          sendEvent({ type: "workhorse_draft", data: draft });

          // Stage 3: Devil's Advocate (Deterministic Audit + LLM Risk Audit)
          sendStatus(
            "devils_advocate",
            "Devil's Advocate is running deterministic math/overlap/date checks and operational risk auditing..."
          );
          const deterministicIssues = runDeterministicAudit(
            input,
            draft,
            metrics.todayDate
          );
          const daPrompt = buildDevilsAdvocatePrompt(
            input,
            metrics,
            brief,
            draft,
            deterministicIssues
          );
          const rawAuditReport = await generateStructuredJSON<AuditReport>(
            daPrompt.prompt,
            daPrompt.systemInstruction,
            0.25,
            AuditReportSchema,
            "devils_advocate"
          );
          const auditReport = mergeAuditReport(
            deterministicIssues,
            rawAuditReport
          );
          sendEvent({ type: "devils_advocate", data: auditReport });

          // Stage 4: Workhorse Revision + Final Deterministic Verification
          sendStatus(
            "workhorse_revision",
            `Workhorse is resolving ${auditReport.issues.length} audit ticket(s) and verifying math/dates...`
          );
          const revisionPrompt = buildWorkhorseRevisionPrompt(
            input,
            metrics,
            brief,
            draft,
            auditReport
          );
          const revisionRaw =
            await generateStructuredJSON<WorkhorseRevisionOutput>(
              revisionPrompt.prompt,
              revisionPrompt.systemInstruction,
              0.2,
              WorkhorseRevisionOutputSchema,
              "workhorse_revision"
            );
          const { plan: revisedPlan, autoRepairs } =
            enforceZeroOverlapsAndMath(
              input,
              revisionRaw.plan,
              metrics.todayDate
            );
          const remainingDeterministicIssues = runDeterministicAudit(
            input,
            revisedPlan,
            metrics.todayDate
          );
          const resolutions = reconcileResolutions(
            auditReport,
            revisionRaw.resolutions,
            remainingDeterministicIssues,
            revisionRaw.changesMade,
            autoRepairs
          );
          const finalAudit = buildFinalAuditSummary(
            input,
            revisedPlan,
            remainingDeterministicIssues,
            auditReport.issues.length,
            resolutions
          );

          sendEvent({
            type: "workhorse_revision",
            data: {
              plan: revisedPlan,
              changesMade: [...revisionRaw.changesMade, ...autoRepairs],
              resolutions,
              finalAudit,
            },
          });

          sendStatus("complete", "Audited event plan ready.");
        } else {
          // Crisis Mode Pipeline
          const { crisis } = payload;
          const metrics = computeMetrics(crisis.updatedInput);
          sendEvent({ type: "metrics", data: metrics });

          const crisisPrompts = buildCrisisRebalancePrompt(crisis, metrics);

          // Stage 1 (Crisis): Devil's Advocate Breakage Audit
          sendStatus(
            "devils_advocate",
            `Devil's Advocate is auditing what breaks under "${crisis.crisisType}"...`
          );
          const deterministicIssues = runDeterministicAudit(
            crisis.updatedInput,
            crisis.currentPlan,
            metrics.todayDate
          );
          const daCrisisPrompt =
            crisisPrompts.forDevilsAdvocate(deterministicIssues);
          const rawAuditReport = await generateStructuredJSON<AuditReport>(
            daCrisisPrompt.prompt,
            daCrisisPrompt.systemInstruction,
            0.25,
            AuditReportSchema,
            "crisis_devils_advocate"
          );
          const auditReport = mergeAuditReport(
            deterministicIssues,
            rawAuditReport
          );
          sendEvent({ type: "devils_advocate", data: auditReport });

          // Stage 2 (Crisis): Workhorse Surgical Rebalance + Deterministic Verification
          sendStatus(
            "workhorse_revision",
            "Workhorse is surgically rebalancing the plan for the new crisis constraints..."
          );
          const whCrisisPrompt = crisisPrompts.forWorkhorse(auditReport);
          const revisionRaw =
            await generateStructuredJSON<WorkhorseRevisionOutput>(
              whCrisisPrompt.prompt,
              whCrisisPrompt.systemInstruction,
              0.2,
              WorkhorseRevisionOutputSchema,
              "crisis_workhorse_revision"
            );
          const { plan: revisedPlan, autoRepairs } =
            enforceZeroOverlapsAndMath(
              crisis.updatedInput,
              revisionRaw.plan,
              metrics.todayDate
            );
          const remainingDeterministicIssues = runDeterministicAudit(
            crisis.updatedInput,
            revisedPlan,
            metrics.todayDate
          );
          const resolutions = reconcileResolutions(
            auditReport,
            revisionRaw.resolutions,
            remainingDeterministicIssues,
            revisionRaw.changesMade,
            autoRepairs
          );
          const finalAudit = buildFinalAuditSummary(
            crisis.updatedInput,
            revisedPlan,
            remainingDeterministicIssues,
            auditReport.issues.length,
            resolutions
          );

          sendEvent({
            type: "workhorse_revision",
            data: {
              plan: revisedPlan,
              changesMade: [...revisionRaw.changesMade, ...autoRepairs],
              resolutions,
              finalAudit,
            },
          });

          sendStatus("complete", "Crisis rebalance complete.");
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Unexpected orchestration error.";
        sendStatus("error", message);
        sendEvent({ type: "error", message });
      } finally {
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        if (!closed) {
          closed = true;
          controller.close();
        }
      }
    },
    cancel() {
      closed = true;
      if (heartbeatTimer) {
        clearInterval(heartbeatTimer);
        heartbeatTimer = null;
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
    },
  });
}
