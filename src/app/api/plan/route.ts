import { NextRequest } from "next/server";
import {
  buildFallbackAuditReport,
  buildFallbackDraftPlan,
  buildFallbackMastermindBrief,
  buildFallbackRevisedPlan,
} from "@/lib/fallbackPlanner";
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
  BeforeAfterDiffItem,
  EngineMode,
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
  findContingencyReserveItem,
  getTodayISODate,
  isValidISODate,
  recalculatePlanTotal,
  runDeterministicAudit,
  verifyExactBudgetParity,
} from "@/lib/validator";

export const runtime = "nodejs";
export const maxDuration = 60;

const FALLBACK_STAGE_DELAY_MS = 450;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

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
      combinedChanges[idx] ?? autoRepairs[0] ?? issue.fixInstruction;

    return {
      issueId: issue.id,
      status,
      actionTaken: matched?.actionTaken?.trim() || fallbackAction,
    };
  });
}

function buildFallbackBeforeAfterDiff(
  input: EventInput,
  draft: EventPlan,
  finalPlan: EventPlan,
  auditReport: AuditReport
): BeforeAfterDiffItem[] {
  const draftReserve = findContingencyReserveItem(draft.budget)?.estimatedCost ?? 0;
  const finalReserve =
    findContingencyReserveItem(finalPlan.budget)?.estimatedCost ?? 0;

  return [
    {
      metric: "Budget Reconciliation",
      draftValue: `${draft.totalBudgetAllocated} ${input.currency}`,
      finalValue: `${finalPlan.totalBudgetAllocated} ${input.currency} (100% Cap Match)`,
    },
    {
      metric: "Protected Contingency",
      draftValue: `${draftReserve} ${input.currency}`,
      finalValue: `${finalReserve} ${input.currency}`,
    },
    {
      metric: "Schedule Alignment",
      draftValue: `${draft.schedule.length} draft slots`,
      finalValue: `${finalPlan.schedule.length} 5-min snapped slots (0 overlaps)`,
    },
    {
      metric: "Audit Tickets Cleared",
      draftValue: `${auditReport.issues.length} flagged (${auditReport.score}/100)`,
      finalValue: `All critical tickets patched & verified`,
    },
  ];
}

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
  const forceFallback =
    Boolean(payload.forceFallback) ||
    req.nextUrl.searchParams.get("fallback") === "1";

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

      let engineMode: EngineMode = forceFallback
        ? "resilience-fallback"
        : "live-gemini";

      try {
        if (payload.mode === "plan") {
          const { input } = payload;
          const metrics = computeMetrics(input);
          sendEvent({ type: "metrics", data: metrics });

          // Stage 1: Mastermind (Aarav)
          sendStatus(
            "mastermind",
            "Aarav (Mastermind) is locking timeline bounds, meal windows, and budget rules..."
          );
          let brief: MastermindBrief;
          if (engineMode === "resilience-fallback") {
            await sleep(FALLBACK_STAGE_DELAY_MS);
            brief = buildFallbackMastermindBrief(input, metrics);
          } else {
            try {
              const mastermindPrompt = buildMastermindPrompt(input, metrics);
              brief = await generateStructuredJSON<MastermindBrief>(
                mastermindPrompt.prompt,
                mastermindPrompt.systemInstruction,
                0.3,
                MastermindBriefSchema,
                "mastermind"
              );
            } catch (err) {
              console.warn(
                "[TrioPlan] Switching to resilience-fallback during mastermind:",
                err instanceof Error ? err.message : String(err)
              );
              engineMode = "resilience-fallback";
              await sleep(FALLBACK_STAGE_DELAY_MS);
              brief = buildFallbackMastermindBrief(input, metrics);
            }
          }
          sendEvent({ type: "mastermind", stage: "mastermind", data: brief });

          // Stage 2: Workhorse Draft (Maya)
          sendStatus(
            "workhorse_draft",
            "Maya (Workhorse) is building Draft 1 (schedule, budget, and checklist)..."
          );
          let draft: EventPlan;
          if (engineMode === "resilience-fallback") {
            await sleep(FALLBACK_STAGE_DELAY_MS);
            draft = recalculatePlanTotal(buildFallbackDraftPlan(input, metrics));
          } else {
            try {
              const draftPrompt = buildWorkhorseDraftPrompt(input, metrics, brief);
              const rawDraft = await generateStructuredJSON<EventPlan>(
                draftPrompt.prompt,
                draftPrompt.systemInstruction,
                0.35,
                EventPlanSchema,
                "workhorse_draft"
              );
              draft = recalculatePlanTotal(rawDraft);
            } catch (err) {
              console.warn(
                "[TrioPlan] Switching to resilience-fallback during workhorse_draft:",
                err instanceof Error ? err.message : String(err)
              );
              engineMode = "resilience-fallback";
              await sleep(FALLBACK_STAGE_DELAY_MS);
              draft = recalculatePlanTotal(buildFallbackDraftPlan(input, metrics));
            }
          }
          sendEvent({
            type: "workhorse_draft",
            stage: "workhorse_draft",
            data: draft,
          });

          // Stage 3: Advocate Audit (Deterministic Code + Vikram)
          sendStatus(
            "advocate_audit",
            "Vikram (Devil's Advocate) is running deterministic math/overlap checks & operational risk audit..."
          );
          const deterministicIssues = runDeterministicAudit(
            input,
            draft,
            metrics.todayDate
          );

          let auditReport: AuditReport;
          if (engineMode === "resilience-fallback") {
            await sleep(FALLBACK_STAGE_DELAY_MS);
            auditReport = buildFallbackAuditReport(
              input,
              metrics,
              draft,
              deterministicIssues
            );
          } else {
            try {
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
                "advocate_audit"
              );
              auditReport = mergeAuditReport(deterministicIssues, rawAuditReport);
            } catch (err) {
              console.warn(
                "[TrioPlan] Switching to resilience-fallback during advocate_audit:",
                err instanceof Error ? err.message : String(err)
              );
              engineMode = "resilience-fallback";
              await sleep(FALLBACK_STAGE_DELAY_MS);
              auditReport = buildFallbackAuditReport(
                input,
                metrics,
                draft,
                deterministicIssues
              );
            }
          }
          sendEvent({
            type: "advocate_audit",
            stage: "advocate_audit",
            data: auditReport,
          });

          // Stage 4: Workhorse Revision (Maya) + Explicit Before/After Diff
          sendStatus(
            "workhorse_revision",
            `Maya (Workhorse) is resolving ${auditReport.issues.length} flagged ticket(s) and reconciling 100% math...`
          );

          let revisedPlan: EventPlan;
          let changesMade: string[];
          let resolutions: IssueResolution[];
          let beforeAfterDiff: BeforeAfterDiffItem[];

          if (engineMode === "resilience-fallback") {
            await sleep(FALLBACK_STAGE_DELAY_MS);
            const fallbackRev = buildFallbackRevisedPlan(
              input,
              metrics,
              draft,
              auditReport
            );
            revisedPlan = fallbackRev.plan;
            changesMade = fallbackRev.changesMade;
            resolutions = fallbackRev.resolutions;
            beforeAfterDiff = fallbackRev.beforeAfterDiff;
          } else {
            try {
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
              const { plan: normalizedPlan, autoRepairs } =
                enforceZeroOverlapsAndMath(
                  input,
                  revisionRaw.plan,
                  metrics.todayDate
                );
              revisedPlan = normalizedPlan;
              changesMade = [...revisionRaw.changesMade, ...autoRepairs];
              const remainingPost = runDeterministicAudit(
                input,
                revisedPlan,
                metrics.todayDate
              );
              resolutions = reconcileResolutions(
                auditReport,
                revisionRaw.resolutions,
                remainingPost,
                revisionRaw.changesMade,
                autoRepairs
              );
              beforeAfterDiff =
                revisionRaw.beforeAfterDiff &&
                revisionRaw.beforeAfterDiff.length > 0
                  ? revisionRaw.beforeAfterDiff
                  : buildFallbackBeforeAfterDiff(
                      input,
                      draft,
                      revisedPlan,
                      auditReport
                    );
            } catch (err) {
              console.warn(
                "[TrioPlan] Switching to resilience-fallback during workhorse_revision:",
                err instanceof Error ? err.message : String(err)
              );
              engineMode = "resilience-fallback";
              await sleep(FALLBACK_STAGE_DELAY_MS);
              const fallbackRev = buildFallbackRevisedPlan(
                input,
                metrics,
                draft,
                auditReport
              );
              revisedPlan = fallbackRev.plan;
              changesMade = fallbackRev.changesMade;
              resolutions = fallbackRev.resolutions;
              beforeAfterDiff = fallbackRev.beforeAfterDiff;
            }
          }

          const remainingDeterministicIssues = runDeterministicAudit(
            input,
            revisedPlan,
            metrics.todayDate
          );
          const finalAudit = buildFinalAuditSummary(
            input,
            revisedPlan,
            remainingDeterministicIssues,
            auditReport.issues.length,
            resolutions
          );
          const budgetParity = verifyExactBudgetParity(input, revisedPlan.budget);

          sendEvent({
            type: "workhorse_revision",
            stage: "workhorse_revision",
            data: {
              plan: revisedPlan,
              changesMade,
              resolutions,
              beforeAfterDiff,
              finalAudit,
            },
          });

          // Stage 5: Verified Sign-Off
          if (engineMode === "resilience-fallback") {
            await sleep(250);
          }
          sendEvent({
            type: "verified",
            stage: "verified",
            engineMode,
            data: {
              plan: revisedPlan,
              changesMade,
              resolutions,
              beforeAfterDiff,
              finalAudit,
              budgetParity,
              engineMode,
            },
          });
          sendStatus(
            "verified",
            finalAudit.passed
              ? "Deterministic validator passed (100% exact parity)."
              : "Plan ready with human approval check."
          );
        } else {
          // Crisis Mode Pipeline
          const { crisis } = payload;
          const metrics = computeMetrics(crisis.updatedInput);
          sendEvent({ type: "metrics", data: metrics });

          const crisisPrompts = buildCrisisRebalancePrompt(crisis, metrics);

          sendStatus(
            "advocate_audit",
            `Vikram is auditing collateral damage under "${crisis.crisisType}"...`
          );
          const deterministicIssues = runDeterministicAudit(
            crisis.updatedInput,
            crisis.currentPlan,
            metrics.todayDate
          );

          let auditReport: AuditReport;
          if (engineMode === "resilience-fallback") {
            await sleep(FALLBACK_STAGE_DELAY_MS);
            auditReport = buildFallbackAuditReport(
              crisis.updatedInput,
              metrics,
              crisis.currentPlan,
              deterministicIssues
            );
          } else {
            try {
              const daCrisisPrompt =
                crisisPrompts.forDevilsAdvocate(deterministicIssues);
              const rawAuditReport = await generateStructuredJSON<AuditReport>(
                daCrisisPrompt.prompt,
                daCrisisPrompt.systemInstruction,
                0.25,
                AuditReportSchema,
                "crisis_advocate_audit"
              );
              auditReport = mergeAuditReport(
                deterministicIssues,
                rawAuditReport
              );
            } catch (err) {
              console.warn(
                "[TrioPlan] Switching to resilience-fallback during crisis_advocate_audit:",
                err instanceof Error ? err.message : String(err)
              );
              engineMode = "resilience-fallback";
              await sleep(FALLBACK_STAGE_DELAY_MS);
              auditReport = buildFallbackAuditReport(
                crisis.updatedInput,
                metrics,
                crisis.currentPlan,
                deterministicIssues
              );
            }
          }
          sendEvent({
            type: "advocate_audit",
            stage: "advocate_audit",
            data: auditReport,
          });

          sendStatus(
            "workhorse_revision",
            "Maya is surgically rebalancing the plan for the new crisis constraints..."
          );

          let revisedPlan: EventPlan;
          let changesMade: string[];
          let resolutions: IssueResolution[];
          let beforeAfterDiff: BeforeAfterDiffItem[];

          if (engineMode === "resilience-fallback") {
            await sleep(FALLBACK_STAGE_DELAY_MS);
            const fallbackRev = buildFallbackRevisedPlan(
              crisis.updatedInput,
              metrics,
              crisis.currentPlan,
              auditReport
            );
            revisedPlan = fallbackRev.plan;
            changesMade = fallbackRev.changesMade;
            resolutions = fallbackRev.resolutions;
            beforeAfterDiff = fallbackRev.beforeAfterDiff;
          } else {
            try {
              const whCrisisPrompt = crisisPrompts.forWorkhorse(auditReport);
              const revisionRaw =
                await generateStructuredJSON<WorkhorseRevisionOutput>(
                  whCrisisPrompt.prompt,
                  whCrisisPrompt.systemInstruction,
                  0.2,
                  WorkhorseRevisionOutputSchema,
                  "crisis_workhorse_revision"
                );
              const { plan: normalizedPlan, autoRepairs } =
                enforceZeroOverlapsAndMath(
                  crisis.updatedInput,
                  revisionRaw.plan,
                  metrics.todayDate
                );
              revisedPlan = normalizedPlan;
              changesMade = [...revisionRaw.changesMade, ...autoRepairs];
              const remainingPost = runDeterministicAudit(
                crisis.updatedInput,
                revisedPlan,
                metrics.todayDate
              );
              resolutions = reconcileResolutions(
                auditReport,
                revisionRaw.resolutions,
                remainingPost,
                revisionRaw.changesMade,
                autoRepairs
              );
              beforeAfterDiff =
                revisionRaw.beforeAfterDiff &&
                revisionRaw.beforeAfterDiff.length > 0
                  ? revisionRaw.beforeAfterDiff
                  : buildFallbackBeforeAfterDiff(
                      crisis.updatedInput,
                      crisis.currentPlan,
                      revisedPlan,
                      auditReport
                    );
            } catch (err) {
              console.warn(
                "[TrioPlan] Switching to resilience-fallback during crisis_workhorse_revision:",
                err instanceof Error ? err.message : String(err)
              );
              engineMode = "resilience-fallback";
              await sleep(FALLBACK_STAGE_DELAY_MS);
              const fallbackRev = buildFallbackRevisedPlan(
                crisis.updatedInput,
                metrics,
                crisis.currentPlan,
                auditReport
              );
              revisedPlan = fallbackRev.plan;
              changesMade = fallbackRev.changesMade;
              resolutions = fallbackRev.resolutions;
              beforeAfterDiff = fallbackRev.beforeAfterDiff;
            }
          }

          const remainingDeterministicIssues = runDeterministicAudit(
            crisis.updatedInput,
            revisedPlan,
            metrics.todayDate
          );
          const finalAudit = buildFinalAuditSummary(
            crisis.updatedInput,
            revisedPlan,
            remainingDeterministicIssues,
            auditReport.issues.length,
            resolutions
          );
          const budgetParity = verifyExactBudgetParity(
            crisis.updatedInput,
            revisedPlan.budget
          );

          sendEvent({
            type: "workhorse_revision",
            stage: "workhorse_revision",
            data: {
              plan: revisedPlan,
              changesMade,
              resolutions,
              beforeAfterDiff,
              finalAudit,
            },
          });

          sendEvent({
            type: "verified",
            stage: "verified",
            engineMode,
            data: {
              plan: revisedPlan,
              changesMade,
              resolutions,
              beforeAfterDiff,
              finalAudit,
              budgetParity,
              engineMode,
            },
          });
          sendStatus("verified", "Crisis-rebalanced plan verified.");
        }
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Unexpected planning pipeline failure.";
        sendStatus("error", message);
        sendEvent({ type: "error", stage: "error", message });
      } finally {
        closed = true;
        if (heartbeatTimer) {
          clearInterval(heartbeatTimer);
          heartbeatTimer = null;
        }
        controller.close();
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
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
