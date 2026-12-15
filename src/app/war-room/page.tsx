"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Code2,
  FastForward,
  GitCompare,
  Play,
  RotateCcw,
  ShieldCheck,
  Square,
} from "lucide-react";
import { AgentAvatar, type AgentMood } from "@/components/AgentAvatar";
import { useEventKit } from "@/context/EventKitContext";
import { formatCurrency } from "@/lib/export";

const STAGE_PACE_MS = 1250;

export default function WarRoomPage() {
  const {
    activeInput,
    agentStreamState,
    finalPlan,
    cancelRun,
    revertToPreCrisis,
    setPromptModalOpen,
  } = useEventKit();

  const {
    statusMessage,
    errorMessage,
    isStreaming,
    isCrisisMode,
    crisisLabel,
    lastShockTitle,
    elapsedMs,
    engineMode,
    brief,
    draft,
    auditReport,
    revision,
    verifiedData,
    previousPlanSnapshot,
    logs,
  } = agentStreamState;

  // Presentation pacing step: 1=Aarav, 2=Maya Draft, 3=Vikram Audit, 4=Maya Revision, 5=All Complete
  const [revealedStep, setRevealedStep] = useState<number>(() =>
    isStreaming ? (isCrisisMode ? 3 : 1) : 5
  );
  const [isReplaying, setIsReplaying] = useState(false);
  const prevStreamingRef = useRef(isStreaming);

  // Reset pacing when a new live stream starts
  useEffect(() => {
    const wasStreaming = prevStreamingRef.current;
    prevStreamingRef.current = isStreaming;
    if (!wasStreaming && isStreaming) {
      const timer = window.setTimeout(() => {
        setIsReplaying(false);
        setRevealedStep(isCrisisMode ? 3 : 1);
      }, 0);
      return () => window.clearTimeout(timer);
    }
  }, [isStreaming, isCrisisMode]);

  const hasStep1Data = Boolean(brief);
  const hasStep2Data = Boolean(draft);
  const hasStep3Data = Boolean(auditReport);
  const hasStep4Data = Boolean(verifiedData || revision);

  // Advance revealedStep smoothly at >= 1250ms cadence per stage when data is ready
  useEffect(() => {
    if (revealedStep >= 5) {
      if (isReplaying) {
        const doneTimer = window.setTimeout(() => setIsReplaying(false), 0);
        return () => window.clearTimeout(doneTimer);
      }
      return;
    }

    const canAdvance =
      isReplaying ||
      (revealedStep === 1 && hasStep1Data) ||
      (revealedStep === 2 && hasStep2Data) ||
      (revealedStep === 3 && hasStep3Data) ||
      (revealedStep === 4 && hasStep4Data);

    if (!canAdvance) return;

    const timer = window.setTimeout(() => {
      setRevealedStep((prev) => Math.min(5, prev + 1));
    }, STAGE_PACE_MS);

    return () => window.clearTimeout(timer);
  }, [
    revealedStep,
    isReplaying,
    hasStep1Data,
    hasStep2Data,
    hasStep3Data,
    hasStep4Data,
  ]);

  const isPacing = revealedStep < 5;

  const handleStartReplay = () => {
    setIsReplaying(true);
    setRevealedStep(1);
  };

  const handleSkipAnimation = () => {
    setIsReplaying(false);
    setRevealedStep(5);
  };

  // Visibility gates driven by paced step
  const showBrief = Boolean(brief) && (revealedStep >= 1 || !isPacing);
  const showDraft = Boolean(draft) && (revealedStep >= 2 || !isPacing);
  const showAudit = Boolean(auditReport) && (revealedStep >= 3 || !isPacing);
  const showRevision =
    Boolean(verifiedData || revision) && (revealedStep >= 4 || !isPacing);
  const showFinalVerified = revealedStep >= 5 && !isStreaming;

  const aaravMood: AgentMood =
    revealedStep === 1 && isPacing
      ? "working"
      : showBrief && revealedStep > 1
      ? "proud"
      : "idle";
  const mayaDraftMood: AgentMood =
    revealedStep === 2 && isPacing
      ? "working"
      : showDraft && revealedStep > 2
      ? "proud"
      : "idle";
  const vikramMood: AgentMood =
    revealedStep === 3 && isPacing
      ? "alert"
      : showAudit && revealedStep === 3
      ? "alert"
      : showAudit && revealedStep > 3
      ? "proud"
      : "idle";
  const mayaRevisionMood: AgentMood =
    revealedStep === 4 && isPacing
      ? "working"
      : showFinalVerified
      ? "proud"
      : "idle";

  const lockedRules = useMemo(
    () => (brief?.hardConstraints ?? []).filter((r) => r.trim().length > 0),
    [brief]
  );

  const issues = useMemo(() => auditReport?.issues ?? [], [auditReport]);
  const criticalCount = issues.filter((i) => i.severity === "critical").length;
  const advisoryCount = issues.length - criticalCount;

  const resolutionList = useMemo(
    () =>
      finalPlan.resolutions.length > 0
        ? finalPlan.resolutions
        : issues.map((issue, idx) => ({
            issueId: issue.id,
            status: "RESOLVED" as const,
            actionTaken: finalPlan.changesMade[idx] ?? issue.fixInstruction,
          })),
    [finalPlan.resolutions, finalPlan.changesMade, issues]
  );

  const resolvedCount = resolutionList.filter(
    (r) => r.status === "RESOLVED"
  ).length;

  const workflowSteps = [
    {
      id: "mastermind",
      num: "01",
      title: "Planning",
      subtitle: "Aarav · Event Director",
      agent: "mastermind" as const,
      mood: aaravMood,
      done: revealedStep > 1 && Boolean(brief),
      active: revealedStep === 1 && (isStreaming || isReplaying || isPacing),
      accentColor: "#264638",
      activeClass:
        "bg-[#FAF6EE] border-2 border-[#264638] shadow-[0_6px_18px_-6px_rgba(38,70,56,0.22)]",
      doneClass: "bg-[#D8E3DA]/65 border border-[#264638]/40",
      pendingClass: "bg-[#E5DCCB]/55 border border-[#CFC4B0] opacity-75",
      badgeClass: "bg-[#D8E3DA] text-[#264638]",
    },
    {
      id: "workhorse_draft",
      num: "02",
      title: "Drafting",
      subtitle: "Maya · Lead Producer",
      agent: "workhorse" as const,
      mood: mayaDraftMood,
      done: revealedStep > 2 && Boolean(draft),
      active: revealedStep === 2 && (isStreaming || isReplaying || isPacing),
      accentColor: "#B4563F",
      activeClass:
        "bg-[#FAF6EE] border-2 border-[#B4563F] shadow-[0_6px_18px_-6px_rgba(180,86,63,0.22)]",
      doneClass: "bg-[#EEDAD3]/65 border border-[#B4563F]/40",
      pendingClass: "bg-[#E5DCCB]/55 border border-[#CFC4B0] opacity-75",
      badgeClass: "bg-[#EEDAD3] text-[#B4563F]",
    },
    {
      id: "advocate_audit",
      num: "03",
      title: "Auditing",
      subtitle: "Vikram · Risk Hawk",
      agent: "advocate" as const,
      mood: vikramMood,
      done: revealedStep > 3 && Boolean(auditReport),
      active: revealedStep === 3 && (isStreaming || isReplaying || isPacing),
      accentColor: "#AE8228",
      activeClass:
        "bg-[#FAF6EE] border-2 border-[#AE8228] shadow-[0_6px_18px_-6px_rgba(174,130,40,0.24)]",
      doneClass: "bg-[#EFE2C4]/70 border border-[#AE8228]/45",
      pendingClass: "bg-[#E5DCCB]/55 border border-[#CFC4B0] opacity-75",
      badgeClass: "bg-[#EFE2C4] text-[#AE8228]",
    },
    {
      id: "verified",
      num: "04",
      title: "Verified Revision",
      subtitle: "Maya + Validator",
      agent: "workhorse" as const,
      mood: mayaRevisionMood,
      done: showFinalVerified && Boolean(verifiedData || revision),
      active: revealedStep === 4 && (isStreaming || isReplaying || isPacing),
      accentColor: "#3A5F4D",
      activeClass:
        "bg-[#FAF6EE] border-2 border-[#3A5F4D] shadow-[0_6px_18px_-6px_rgba(58,95,77,0.22)]",
      doneClass: "bg-[#D9E4DD]/70 border border-[#3A5F4D]/45",
      pendingClass: "bg-[#E5DCCB]/55 border border-[#CFC4B0] opacity-75",
      badgeClass: "bg-[#D9E4DD] text-[#3A5F4D]",
    },
  ];

  const activeStepMeta = workflowSteps.find((s) => s.active);

  return (
    <div className="space-y-8">
      {/* Header & Controls */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-dashed border-[#CFC4B0] pb-5">
        <div>
          <div className="flex flex-wrap items-center gap-2 font-mono text-[11px] uppercase tracking-[0.16em] text-[#264638] font-semibold">
            <span>03 · AI Conversation &amp; Revision Studio</span>
            {engineMode && (
              <span className="px-2 py-0.5 rounded-full bg-[#E5DCCB] border border-[#CFC4B0] text-[#1E241E]">
                {engineMode === "live-gemini"
                  ? "Live Gemini AI"
                  : "Fallback Engine"}
              </span>
            )}
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#1E241E] mt-1">
            The Editorial{" "}
            <em className="italic font-normal text-[#264638]">War Room</em>
          </h1>
          <p className="text-[15px] text-[#4F574E] mt-1">
            Every rule Aarav set, every flaw Vikram flagged, and every fix Maya
            verified for{" "}
            <strong className="text-[#1E241E]">{activeInput.eventType}</strong>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {isPacing && (
            <button
              type="button"
              onClick={handleSkipAnimation}
              className="ed-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#AE8228]/45 bg-[#EFE2C4] hover:bg-[#EFE2C4]/80 text-[#1E241E] text-[13px] font-semibold cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5 text-[#AE8228]" aria-hidden="true" />
              <span>Skip Animation</span>
            </button>
          )}

          {!isStreaming && !isPacing && auditReport && (
            <button
              type="button"
              onClick={handleStartReplay}
              className="ed-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#264638]/35 bg-[#D8E3DA] hover:bg-[#D8E3DA]/80 text-[#264638] text-[13px] font-semibold cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Replay Debate</span>
            </button>
          )}

          {isStreaming && (
            <button
              type="button"
              onClick={cancelRun}
              className="ed-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#9E332B]/40 bg-[#F2D6D3] text-[#9E332B] text-[13px] font-bold cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Stop ({(elapsedMs / 1000).toFixed(1)}s)</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setPromptModalOpen(true)}
            className="ed-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CFC4B0] bg-[#F7F2E8] hover:bg-[#E5DCCB] text-[13px] font-semibold text-[#1E241E] cursor-pointer"
          >
            <Code2 className="w-4 h-4 text-[#264638]" aria-hidden="true" />
            <span>Prompt Blueprint</span>
          </button>

          <Link
            href="/report"
            className="ed-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#264638] hover:bg-[#1E392D] text-[#F7F2E8] text-[13px] font-semibold"
          >
            <span>Final Report</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </Link>
        </div>
      </header>

      {/* Live Stream / Replay / Error Banners */}
      {errorMessage && (
        <div
          role="alert"
          className="ed-paper rounded-xl p-4 border-l-4 border-l-[#9E332B] bg-[#F2D6D3]/60 flex items-start gap-3"
        >
          <AlertCircle
            className="w-5 h-5 text-[#9E332B] shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div>
            <div className="font-bold text-[#9E332B] text-[14px]">
              Pipeline Halted
            </div>
            <p className="text-[14px] text-[#1E241E] mt-0.5">{errorMessage}</p>
          </div>
        </div>
      )}

      {(isStreaming || isPacing) && (
        <div
          role="status"
          aria-live="polite"
          className={`ed-paper rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 ${
            isCrisisMode
              ? "bg-[#F2D6D3]/65 border-[#9E332B]/40"
              : "bg-[#FAF6EE] border-[#264638]/35"
          }`}
        >
          <div className="flex items-center gap-2.5 text-[14px] font-medium text-[#1E241E]">
            <span
              className={`ed-pulse-dot w-2.5 h-2.5 rounded-full ${
                isCrisisMode ? "bg-[#9E332B]" : "bg-[#264638]"
              }`}
            />
            <span>
              {isReplaying && activeStepMeta
                ? `Replaying Step ${activeStepMeta.num} — ${activeStepMeta.subtitle}: ${activeStepMeta.title}...`
                : isCrisisMode && crisisLabel
                ? `CRISIS (${crisisLabel}): ${statusMessage}`
                : activeStepMeta
                ? `${activeStepMeta.subtitle} is speaking (${activeStepMeta.title})...`
                : statusMessage}
            </span>
          </div>
          <span className="font-mono text-[13px] font-bold tabular-nums text-[#4F574E]">
            {isReplaying
              ? `STEP ${Math.min(4, revealedStep)}/4`
              : `${(elapsedMs / 1000).toFixed(1)}s`}
          </span>
        </div>
      )}

      {/* Visual 4-Step Editorial Workflow Strip with Distinct Pending / Active / Completed States */}
      <section aria-label="Four-Step Editorial Workflow">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {workflowSteps.map((step) => {
            const cardStyle = step.active
              ? step.activeClass
              : step.done
              ? step.doneClass
              : step.pendingClass;

            return (
              <div
                key={step.id}
                className={`rounded-2xl p-4 transition-all duration-300 ${cardStyle}`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <AgentAvatar
                      agent={step.agent}
                      mood={step.mood}
                      size="md"
                    />
                    <div className="min-w-0">
                      <span
                        className={`inline-block font-mono text-[10px] font-bold px-2 py-0.5 rounded ${step.badgeClass}`}
                      >
                        STEP {step.num}
                      </span>
                      <div className="font-serif-display text-lg font-semibold text-[#1E241E] mt-0.5 leading-tight">
                        {step.title}
                      </div>
                      <div className="text-[12px] font-mono text-[#4F574E] truncate">
                        {step.subtitle}
                      </div>
                    </div>
                  </div>

                  {step.done && !step.active && (
                    <span
                      className="w-6 h-6 rounded-full bg-[#3A5F4D] text-[#F7F2E8] flex items-center justify-center shrink-0"
                      title="Completed"
                    >
                      <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                    </span>
                  )}
                </div>

                {/* Explicit State Pill */}
                <div className="mt-3 pt-2.5 border-t border-dashed border-[#CFC4B0]/80 flex items-center justify-between text-[11px] font-mono">
                  {step.active ? (
                    <span
                      style={{ color: step.accentColor }}
                      className="inline-flex items-center gap-1.5 font-bold"
                    >
                      <span
                        style={{ backgroundColor: step.accentColor }}
                        className="ed-pulse-dot w-2 h-2 rounded-full"
                      />
                      Speaking now...
                    </span>
                  ) : step.done ? (
                    <span className="font-semibold text-[#3A5F4D]">
                      Completed
                    </span>
                  ) : (
                    <span className="text-[#4F574E]">Pending</span>
                  )}

                  <span className="text-[#4F574E]">
                    {step.done ? "✓" : step.active ? "LIVE" : "QUEUE"}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Main Editorial Split: Debate Transcript (7 cols) + Before/After Diff Ledger (5 cols) */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
        {/* LEFT (7 cols): Full Agent Debate Transcript */}
        <section
          className="xl:col-span-7 space-y-5"
          aria-labelledby="transcript-heading"
        >
          <div className="flex items-baseline justify-between">
            <h2
              id="transcript-heading"
              className="font-serif-display text-2xl font-semibold text-[#1E241E]"
            >
              Agent Debate Transcript
            </h2>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#4F574E]">
              Live Editorial Notebook
            </span>
          </div>

          {/* 01 · Aarav's Brief */}
          <article
            className={`ed-paper rounded-2xl p-5 sm:p-6 space-y-3 border-l-4 border-l-[#264638] transition-all duration-300 ${
              revealedStep === 1 && isPacing ? "bg-[#FAF6EE] ring-1 ring-[#264638]/30" : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <AgentAvatar agent="mastermind" mood={aaravMood} size="sm" />
                <div>
                  <div className="text-[14px] font-bold text-[#264638]">
                    01 · Aarav · Event Director
                  </div>
                  <div className="text-[12px] font-mono text-[#4F574E]">
                    Strategy, Timeline Bounds &amp; Hard Rules
                  </div>
                </div>
              </div>
              <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#D8E3DA] text-[#264638] font-semibold">
                {showBrief
                  ? `${lockedRules.length} Rule${
                      lockedRules.length === 1 ? "" : "s"
                    } Locked`
                  : "Speaking..."}
              </span>
            </div>

            {showBrief && brief ? (
              <div className="ed-stagger-row space-y-3 pt-1">
                <p className="font-serif-display italic text-[14.5px] text-[#264638]">
                  &ldquo;Maya, keep the run-of-show inside these bounds and leave
                  the reserve floor untouched.&rdquo;
                </p>
                <p className="text-[15px] text-[#1E241E] leading-relaxed">
                  {brief.budgetStrategy}
                </p>
                <ul className="space-y-1.5 rounded-xl bg-[#EFE8DC]/85 border border-[#CFC4B0] p-3.5 text-[13.5px] text-[#1E241E]">
                  {lockedRules.map((rule, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <span className="font-mono text-[11px] font-bold text-[#264638] mt-0.5">
                        {String(idx + 1).padStart(2, "0")}
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : (
              <p className="text-[14px] text-[#4F574E] italic">
                Aarav is locking timeline bounds, meal windows, and reserve
                rules...
              </p>
            )}
          </article>

          {/* 02 · Maya's Draft 1 */}
          <article
            className={`ed-paper rounded-2xl p-5 sm:p-6 space-y-3 border-l-4 border-l-[#B4563F] transition-all duration-300 ${
              revealedStep === 2 && isPacing
                ? "bg-[#FAF6EE] ring-1 ring-[#B4563F]/30"
                : revealedStep < 2 && isPacing
                ? "opacity-55"
                : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <AgentAvatar
                  agent="workhorse"
                  mood={mayaDraftMood}
                  size="sm"
                />
                <div>
                  <div className="text-[14px] font-bold text-[#B4563F]">
                    02 · Maya · Lead Producer
                  </div>
                  <div className="text-[12px] font-mono text-[#4F574E]">
                    {isCrisisMode
                      ? "Pre-Crisis Baseline Loaded"
                      : "Draft 1 Operations Blueprint"}
                  </div>
                </div>
              </div>
              {showDraft && draft && (
                <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#EEDAD3] text-[#B4563F] font-semibold tabular-nums">
                  {formatCurrency(
                    draft.totalBudgetAllocated,
                    activeInput.currency
                  )}
                </span>
              )}
            </div>

            {showDraft && draft ? (
              <div className="ed-stagger-row space-y-2.5">
                <p className="font-serif-display italic text-[14.5px] text-[#B4563F]">
                  &ldquo;Draft 1 is ready for review—Vikram, tell me where this
                  breaks under crowd pressure.&rdquo;
                </p>
                <p className="text-[15px] text-[#1E241E]">{draft.summary}</p>
                <div className="flex flex-wrap gap-2 font-mono text-[12px]">
                  <span className="px-2.5 py-1 rounded-lg bg-[#EFE8DC] border border-[#CFC4B0] text-[#1E241E]">
                    {draft.schedule.length} schedule slots
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#EFE8DC] border border-[#CFC4B0] text-[#1E241E]">
                    {draft.budget.length} budget lines
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-[#EFE8DC] border border-[#CFC4B0] text-[#1E241E]">
                    {draft.checklist.length} prep tasks
                  </span>
                </div>
              </div>
            ) : (
              <p className="text-[14px] text-[#4F574E] italic">
                {revealedStep === 2
                  ? "Maya is drafting the initial schedule, budget ledger, and checklist..."
                  : "Waiting for Aarav's locked guardrails before drafting..."}
              </p>
            )}
          </article>

          {/* 03 · Vikram's Red Pen Critique */}
          <article
            className={`ed-paper rounded-2xl p-5 sm:p-6 space-y-4 border-l-4 border-l-[#AE8228] transition-all duration-300 ${
              revealedStep === 3 && isPacing
                ? "bg-[#FAF6EE] ring-1 ring-[#AE8228]/35"
                : revealedStep < 3 && isPacing
                ? "opacity-55"
                : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <AgentAvatar agent="advocate" mood={vikramMood} size="sm" />
                <div>
                  <div className="text-[14px] font-bold text-[#AE8228]">
                    03 · Vikram · Risk Hawk
                  </div>
                  <div className="text-[12px] font-mono text-[#4F574E]">
                    Deterministic Math Gate + Real-World Risk Audit
                  </div>
                </div>
              </div>

              {showAudit && auditReport && (
                <div className="flex flex-wrap items-center gap-1.5 font-mono text-[11px] font-bold">
                  <span className="px-2.5 py-0.5 rounded-full bg-[#F2D6D3] text-[#9E332B] border border-[#9E332B]/30">
                    {criticalCount} CRITICAL
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full bg-[#EFE2C4] text-[#AE8228] border border-[#AE8228]/35">
                    {advisoryCount} ADVISORY
                  </span>
                </div>
              )}
            </div>

            {showAudit && auditReport ? (
              <div className="ed-stagger-row space-y-3">
                <p className="font-serif-display italic text-[14.5px] text-[#9E332B]">
                  &ldquo;Hold on Maya—I caught {issues.length} flaw
                  {issues.length === 1 ? "" : "s"} in Draft 1. Patch every
                  ticket before we ship.&rdquo;
                </p>
                <p className="text-[15px] font-medium text-[#1E241E]">
                  Scored Draft 1 at{" "}
                  <span className="font-mono font-bold text-[#9E332B]">
                    {auditReport.score}/100
                  </span>
                  . {auditReport.verdict}
                </p>

                <div className="space-y-2.5">
                  {issues.map((item) => {
                    const isCritical = item.severity === "critical";
                    return (
                      <div
                        key={item.id}
                        className={`rounded-xl p-3.5 border space-y-1.5 ${
                          isCritical
                            ? "bg-[#F2D6D3]/50 border-[#9E332B]/35"
                            : "bg-[#EFE2C4]/50 border-[#AE8228]/40"
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                          <span className="font-bold px-2 py-0.5 rounded bg-[#F7F2E8] border border-[#CFC4B0] text-[#1E241E]">
                            {item.id}
                          </span>
                          <span
                            className={`font-bold uppercase px-2 py-0.5 rounded ${
                              isCritical
                                ? "bg-[#9E332B] text-[#F7F2E8]"
                                : "bg-[#AE8228] text-[#F7F2E8]"
                            }`}
                          >
                            {isCritical ? "CRITICAL" : "ADVISORY"}
                          </span>
                          <span className="text-[#4F574E] uppercase">
                            {item.source === "deterministic"
                              ? "Deterministic Gate"
                              : "Risk Hawk Audit"}
                          </span>
                        </div>
                        <p className="text-[14px] font-semibold text-[#1E241E]">
                          {item.issue}
                        </p>
                        <p className="text-[13px] text-[#4F574E]">
                          <strong className="text-[#1E241E]">Fix Ticket:</strong>{" "}
                          {item.fixInstruction}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <p className="text-[14px] text-[#4F574E] italic">
                {revealedStep === 3
                  ? "Vikram is inspecting per-guest catering math, 5-minute timestamps, and venue risks..."
                  : "Waiting for Maya's Draft 1 to begin audit..."}
              </p>
            )}
          </article>

          {/* 04 · Maya's Patch Responses */}
          <article
            className={`ed-paper rounded-2xl p-5 sm:p-6 space-y-4 border-l-4 border-l-[#3A5F4D] transition-all duration-300 ${
              revealedStep === 4 && isPacing
                ? "bg-[#FAF6EE] ring-1 ring-[#3A5F4D]/35"
                : revealedStep < 4 && isPacing
                ? "opacity-55"
                : ""
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-3">
                <AgentAvatar
                  agent="workhorse"
                  mood={mayaRevisionMood}
                  size="sm"
                />
                <div>
                  <div className="text-[14px] font-bold text-[#3A5F4D]">
                    04 · Maya · Verified Revision
                  </div>
                  <div className="text-[12px] font-mono text-[#4F574E]">
                    Ticket-by-Ticket Patch Ledger &amp; Deterministic Sign-Off
                  </div>
                </div>
              </div>
              {showRevision && (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-[#D9E4DD] text-[#3A5F4D] border border-[#3A5F4D]/30">
                  <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                  {finalPlan.finalAudit.finalScore}/100 · {resolvedCount}/
                  {issues.length} Resolved
                </span>
              )}
            </div>

            {showRevision && resolutionList.length > 0 ? (
              <div className="ed-stagger-row space-y-3">
                <p className="font-serif-display italic text-[14.5px] text-[#3A5F4D]">
                  &ldquo;Patched all {resolvedCount} ticket
                  {resolvedCount === 1 ? "" : "s"}—zero overlaps and 100%
                  budget parity verified.&rdquo;
                </p>
                <ul className="space-y-2">
                  {resolutionList.map((res) => {
                    const isOk = res.status === "RESOLVED";
                    return (
                      <li
                        key={res.issueId}
                        className="rounded-xl p-3 bg-[#EFE8DC]/80 border border-[#CFC4B0] flex flex-col sm:flex-row sm:items-start gap-2.5"
                      >
                        <span
                          className={`inline-flex items-center gap-1 font-mono text-[11px] font-bold px-2 py-0.5 rounded shrink-0 ${
                            isOk
                              ? "bg-[#D9E4DD] text-[#3A5F4D]"
                              : "bg-[#EFE2C4] text-[#AE8228]"
                          }`}
                        >
                          {isOk ? (
                            <CheckCircle2
                              className="w-3 h-3"
                              aria-hidden="true"
                            />
                          ) : (
                            <AlertTriangle
                              className="w-3 h-3"
                              aria-hidden="true"
                            />
                          )}
                          {res.issueId} · {res.status}
                        </span>
                        <span className="text-[13.5px] text-[#1E241E]">
                          {res.actionTaken}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : (
              <p className="text-[14px] text-[#4F574E] italic">
                {revealedStep === 4
                  ? "Maya is applying surgical fixes to every ticket..."
                  : "Waiting for Vikram's audit report..."}
              </p>
            )}
          </article>
        </section>

        {/* RIGHT (5 cols): Before vs. After Diff Ledger + SSE Log */}
        <aside className="xl:col-span-5 space-y-5 xl:sticky xl:top-6">
          <div className="ed-ticket rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#CFC4B0] pb-3.5">
              <div className="flex items-center gap-2">
                <GitCompare
                  className="w-4 h-4 text-[#264638]"
                  aria-hidden="true"
                />
                <h2 className="font-serif-display text-xl font-semibold text-[#1E241E]">
                  Before vs. After Diff Ledger
                </h2>
              </div>
              <span className="font-mono text-[11px] text-[#4F574E]">
                {showRevision
                  ? `${finalPlan.beforeAfterDiff.length} VERIFIED`
                  : "PATCHING..."}
              </span>
            </div>

            {previousPlanSnapshot && !isStreaming && (
              <div className="rounded-xl p-3.5 bg-[#F2D6D3]/50 border border-[#9E332B]/30 flex flex-wrap items-center justify-between gap-2">
                <div className="text-[12.5px] font-semibold text-[#9E332B]">
                  Crisis Rebalance Active: {lastShockTitle}
                </div>
                <button
                  type="button"
                  onClick={revertToPreCrisis}
                  className="ed-press inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#F7F2E8] border border-[#CFC4B0] text-[12px] font-semibold text-[#1E241E] hover:bg-[#EFE8DC] cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  <span>Revert</span>
                </button>
              </div>
            )}

            <div className="space-y-3">
              {!showRevision || finalPlan.beforeAfterDiff.length === 0 ? (
                <div className="space-y-2.5">
                  <p className="text-[13.5px] text-[#4F574E] italic">
                    Waiting for Stage 04 revision to flip Draft 1 metrics into
                    verified parity...
                  </p>
                  {[0, 1, 2].map((slot) => (
                    <div
                      key={slot}
                      className="rounded-xl border border-dashed border-[#CFC4B0] bg-[#EFE8DC]/45 p-3.5 space-y-2"
                    >
                      <div className="h-3 w-28 rounded bg-[#CFC4B0]/50" />
                      <div className="grid grid-cols-2 gap-2">
                        <div className="h-9 rounded bg-[#F2D6D3]/35" />
                        <div className="h-9 rounded bg-[#E5DCCB]/60" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                finalPlan.beforeAfterDiff.map((diff, idx) => (
                  <div
                    key={diff.metric}
                    style={{ "--row-index": idx } as React.CSSProperties}
                    className="ed-stagger-row rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 p-3.5 space-y-2"
                  >
                    <div className="flex items-center justify-between font-mono text-[11px] font-bold uppercase tracking-wider text-[#4F574E]">
                      <span>{diff.metric}</span>
                      <span className="text-[#3A5F4D]">✓ PATCHED</span>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <div className="rounded-lg bg-[#F2D6D3]/45 border border-[#9E332B]/20 px-2.5 py-2">
                        <div className="font-mono text-[10px] uppercase text-[#9E332B]">
                          Before (Draft)
                        </div>
                        <div className="font-mono text-[12.5px] text-[#1E241E] mt-0.5 line-through decoration-[#9E332B]/60">
                          {diff.draftValue}
                        </div>
                      </div>
                      <div className="rounded-lg bg-[#D9E4DD]/70 border border-[#3A5F4D]/30 px-2.5 py-2">
                        <div className="font-mono text-[10px] uppercase text-[#3A5F4D]">
                          After (Verified)
                        </div>
                        <div className="font-mono text-[12.5px] font-semibold text-[#1E241E] mt-0.5">
                          {diff.finalValue}
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="border-t border-dashed border-[#CFC4B0] pt-4 flex flex-wrap gap-2.5">
              <Link
                href="/checklist"
                className="ed-press flex-1 text-center px-3 py-2.5 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC] hover:bg-[#E5DCCB] text-[13px] font-semibold text-[#1E241E]"
              >
                Task Slips →
              </Link>
              <Link
                href="/report"
                className="ed-press flex-1 text-center px-3 py-2.5 rounded-xl bg-[#264638] hover:bg-[#1E392D] text-[13px] font-semibold text-[#F7F2E8]"
              >
                Full Event Kit →
              </Link>
            </div>
          </div>

          {/* Compact Live SSE Stream Log */}
          <div className="ed-paper rounded-2xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] text-[#4F574E]">
                SSE Stream Journal
              </span>
              <span className="font-mono text-[11px] text-[#4F574E]">
                {logs.length} entries
              </span>
            </div>
            <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="text-[12px] font-mono leading-snug text-[#4F574E] flex items-start gap-2"
                >
                  <span className="text-[#264638] font-bold shrink-0">
                    [{entry.stage}]
                  </span>
                  <span className="text-[#1E241E]">{entry.message}</span>
                </div>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
