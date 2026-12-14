"use client";

import { useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import {
  AGENT_PERSONAS,
  AgentAvatar,
  type AgentMood,
} from "@/components/AgentAvatar";
import { formatCurrency } from "@/lib/export";
import type {
  AuditIssue,
  AuditReport,
  BeforeAfterDiffItem,
  EngineMode,
  EventPlan,
  MastermindBrief,
  StreamStage,
} from "@/lib/types";

interface WarRoomStripProps {
  currentStage: StreamStage | "idle";
  statusMessage?: string;
  isCrisisMode: boolean;
  engineMode?: EngineMode | null;
  brief: MastermindBrief | null;
  draft: EventPlan | null;
  auditReport: AuditReport | null;
  changesCount: number;
  beforeAfterDiff?: BeforeAfterDiffItem[];
  finalBudgetAllocated?: number;
  currency?: string;
  finalAudit: {
    passed: boolean;
    remainingDeterministicIssues: AuditIssue[];
    finalScore: number;
  } | null;
}

function SpeakingWave({ colorClass }: { colorClass: string }) {
  return (
    <span className="inline-flex items-end gap-0.5 h-3.5" aria-hidden="true">
      <span
        className={`w-1 h-2 rounded-full tp-wave-bar ${colorClass}`}
        style={{ animationDelay: "0ms" }}
      />
      <span
        className={`w-1 h-3.5 rounded-full tp-wave-bar ${colorClass}`}
        style={{ animationDelay: "180ms" }}
      />
      <span
        className={`w-1 h-2.5 rounded-full tp-wave-bar ${colorClass}`}
        style={{ animationDelay: "360ms" }}
      />
    </span>
  );
}

export function WarRoomStrip({
  currentStage,
  statusMessage,
  isCrisisMode,
  engineMode,
  brief,
  draft,
  auditReport,
  changesCount,
  beforeAfterDiff,
  finalBudgetAllocated,
  currency = "INR",
  finalAudit,
}: WarRoomStripProps) {
  const [briefOpen, setBriefOpen] = useState(false);
  const [fullAaravBubble, setFullAaravBubble] = useState(false);

  const aaravMood: AgentMood =
    currentStage === "mastermind" ? "working" : brief ? "proud" : "idle";

  const mayaMood: AgentMood =
    currentStage === "workhorse_draft" || currentStage === "workhorse_revision"
      ? "working"
      : finalAudit?.passed
      ? "proud"
      : "idle";

  const vikramMood: AgentMood =
    currentStage === "advocate_audit" ||
    (isCrisisMode && currentStage !== "verified")
      ? "alert"
      : auditReport && auditReport.issues.length > 0 && !finalAudit
      ? "alert"
      : finalAudit
      ? "proud"
      : "idle";

  const issueCount = auditReport?.issues.length ?? 0;
  const criticalCount =
    auditReport?.issues.filter((i) => i.severity === "critical").length ?? 0;
  const advisoryCount = issueCount - criticalCount;
  const topIssue = auditReport?.issues[0] ?? null;
  const remainingDetCount =
    finalAudit?.remainingDeterministicIssues.length ?? 0;

  const isStreamingStage =
    currentStage === "mastermind" ||
    currentStage === "workhorse_draft" ||
    currentStage === "advocate_audit" ||
    currentStage === "workhorse_revision";

  const liveActivityLabel = isStreamingStage
    ? statusMessage ||
      (currentStage === "mastermind"
        ? "Aarav is locking timeline bounds & budget rules..."
        : currentStage === "workhorse_draft"
        ? "Maya is generating Draft 1..."
        : currentStage === "advocate_audit"
        ? "Vikram is running risk & math audit..."
        : "Maya is resolving every flagged ticket...")
    : null;

  const liveWaveColor =
    currentStage === "mastermind"
      ? "bg-[#22D3EE]"
      : currentStage === "advocate_audit"
      ? "bg-[#FF2E63]"
      : "bg-[#34D399]";

  return (
    <section
      className="tp-glass rounded-2xl p-5 space-y-4"
      aria-label="Live Crew War Room"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-xl font-bold text-white">
              {isCrisisMode ? "Crisis War Room" : "The Crew Room"}
            </h2>
            {engineMode && (
              <span
                className={`text-[11px] font-mono font-bold px-2 py-0.5 rounded border ${
                  engineMode === "live-gemini"
                    ? "border-cyan-400/35 bg-cyan-400/10 text-[#22D3EE]"
                    : "border-amber-400/35 bg-amber-400/10 text-amber-200"
                }`}
              >
                {engineMode === "live-gemini" ? "GEMINI" : "FALLBACK"}
              </span>
            )}
          </div>
          <p className="text-[14px] text-[#CBD5E1]">
            Live SSE debate &amp; deterministic audit gate
          </p>
        </div>

        {brief && (
          <button
            type="button"
            onClick={() => setBriefOpen((prev) => !prev)}
            aria-expanded={briefOpen}
            className="tp-press inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-cyan-400/30 bg-cyan-400/12 text-[13px] font-semibold text-[#22D3EE] hover:bg-cyan-400/20 cursor-pointer"
          >
            {briefOpen ? (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            )}
            <span>Rules</span>
          </button>
        )}
      </div>

      {/* 5-Stage Progress Stepper Chips */}
      <div className="grid grid-cols-5 gap-1.5 text-center">
        {(
          [
            { id: "mastermind", label: "01 Brief", done: Boolean(brief) },
            { id: "workhorse_draft", label: "02 Draft", done: Boolean(draft) },
            {
              id: "advocate_audit",
              label: "03 Audit",
              done: Boolean(auditReport),
            },
            {
              id: "workhorse_revision",
              label: "04 Patch",
              done: Boolean(finalAudit),
            },
            {
              id: "verified",
              label: "05 Verify",
              done: currentStage === "verified" && Boolean(finalAudit),
            },
          ] as const
        ).map((step) => {
          const isCurrent = currentStage === step.id;
          return (
            <div
              key={step.id}
              className={`px-1.5 py-1 rounded-md border text-[11px] font-mono font-bold transition-colors ${
                isCurrent
                  ? "border-[#22D3EE] bg-cyan-400/20 text-white shadow-[0_0_12px_rgba(34,211,238,0.3)]"
                  : step.done
                  ? "border-emerald-400/35 bg-emerald-400/12 text-[#34D399]"
                  : "border-white/10 bg-white/5 text-slate-400"
              }`}
            >
              {step.done && !isCurrent ? "✓ " : ""}
              {step.label}
            </div>
          );
        })}
      </div>

      {/* Mini Animated Agent Flow Loop: Aarav -> Maya -> Vikram -> Maya */}
      <div className="tp-glass-nested rounded-xl px-3.5 py-2.5 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#22D3EE]">
          <span className="w-2 h-2 rounded-full bg-[#22D3EE]" />
          <span>Aarav</span>
        </div>

        <svg width="32" height="12" viewBox="0 0 32 12" fill="none" aria-hidden="true">
          <path
            d="M2 6H27"
            stroke={brief ? "#22D3EE" : "rgba(255,255,255,0.2)"}
            strokeWidth="2"
            strokeLinecap="round"
            className={currentStage === "workhorse_draft" ? "tp-flow-dash" : ""}
          />
          <path
            d="M23 2L28 6L23 10"
            stroke={brief ? "#22D3EE" : "rgba(255,255,255,0.2)"}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>

        <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#34D399]">
          <span className="w-2 h-2 rounded-full bg-[#34D399]" />
          <span>Maya</span>
        </div>

        <svg width="32" height="12" viewBox="0 0 32 12" fill="none" aria-hidden="true">
          <path
            d="M2 6H27"
            stroke={draft ? "#FB7185" : "rgba(255,255,255,0.2)"}
            strokeWidth="2"
            strokeLinecap="round"
            className={currentStage === "advocate_audit" ? "tp-flow-dash" : ""}
          />
          <path
            d="M23 2L28 6L23 10"
            stroke={draft ? "#FB7185" : "rgba(255,255,255,0.2)"}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>

        <div className="flex items-center gap-1.5 text-xs font-mono font-bold text-[#FB7185]">
          <span className="w-2 h-2 rounded-full bg-[#FB7185]" />
          <span>Vikram</span>
        </div>

        <svg width="30" height="14" viewBox="0 0 30 14" fill="none" aria-hidden="true">
          <path
            d="M3 10C10 2 20 2 27 10"
            stroke={auditReport ? "#34D399" : "rgba(255,255,255,0.2)"}
            strokeWidth="2"
            strokeLinecap="round"
            className={
              currentStage === "workhorse_revision" ? "tp-flow-dash" : ""
            }
          />
          <path
            d="M23 10.5L27.5 10.5L27 6"
            stroke={auditReport ? "#34D399" : "rgba(255,255,255,0.2)"}
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>

        <div className="flex items-center gap-1 text-xs font-mono font-bold text-[#00FFA3]">
          <span>Maya</span>
        </div>
      </div>

      {/* 3 Human Avatar Squad Strip */}
      <div className="grid grid-cols-3 gap-2.5">
        <div className="tp-glass-nested flex flex-col items-center text-center p-2.5 rounded-xl">
          <AgentAvatar agent="mastermind" mood={aaravMood} size="md" />
          <div className="mt-2 text-[14px] font-bold text-white">
            {AGENT_PERSONAS.mastermind.name}
          </div>
          <span className="mt-1 text-[13px] font-mono font-semibold px-2 py-0.5 rounded bg-cyan-400/12 text-[#22D3EE]">
            {currentStage === "mastermind"
              ? "Thinking"
              : brief
              ? "Ready"
              : isCrisisMode
              ? "Standby"
              : "Waiting"}
          </span>
        </div>

        <div className="tp-glass-nested flex flex-col items-center text-center p-2.5 rounded-xl">
          <AgentAvatar agent="workhorse" mood={mayaMood} size="md" />
          <div className="mt-2 text-[14px] font-bold text-white">
            {AGENT_PERSONAS.workhorse.name}
          </div>
          <span className="mt-1 text-[13px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-400/12 text-[#34D399]">
            {currentStage === "workhorse_draft"
              ? "Drafting"
              : currentStage === "workhorse_revision"
              ? "Patching"
              : finalAudit
              ? "Shipped"
              : draft
              ? "Drafted"
              : "Waiting"}
          </span>
        </div>

        <div className="tp-glass-nested flex flex-col items-center text-center p-2.5 rounded-xl">
          <AgentAvatar agent="advocate" mood={vikramMood} size="md" />
          <div className="mt-2 text-[14px] font-bold text-white">
            {AGENT_PERSONAS.advocate.name}
          </div>
          <span
            className={`mt-1 text-[13px] font-mono font-semibold px-2 py-0.5 rounded ${
              auditReport && issueCount > 0
                ? "bg-[#FF2E63] text-white"
                : "bg-rose-500/15 text-[#FB7185]"
            }`}
          >
            {currentStage === "advocate_audit"
              ? "Auditing"
              : auditReport
              ? `${issueCount} Flaws`
              : "Waiting"}
          </span>
        </div>
      </div>

      {/* Live Speaking Wave Indicator while Streaming */}
      {liveActivityLabel && (
        <div className="flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/5 border border-white/15 text-[14px] text-white">
          <SpeakingWave colorClass={liveWaveColor} />
          <span className="font-medium">{liveActivityLabel}</span>
        </div>
      )}

      {/* Live SSE Team Transcript */}
      <div className="space-y-3" aria-live="polite">
        {(brief || currentStage === "mastermind") && (
          <div className="tp-stagger-row flex items-start gap-2.5">
            <AgentAvatar agent="mastermind" mood={aaravMood} size="sm" />
            <div className="flex-1 rounded-2xl rounded-tl-sm border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#22D3EE]">
                  Aarav · Event Director
                </span>
                <span className="text-xs font-mono font-bold text-[#CBD5E1]">
                  01
                </span>
              </div>
              {brief ? (
                <div className="mt-1 space-y-1">
                  <p
                    className={`text-[15px] text-white leading-snug ${
                      fullAaravBubble ? "" : "line-clamp-2"
                    }`}
                  >
                    Locked {brief.hardConstraints.length} rules &amp; meal/timeline bounds.{" "}
                    {brief.budgetStrategy}
                  </p>
                  {brief.budgetStrategy.length > 85 && (
                    <button
                      type="button"
                      onClick={() => setFullAaravBubble((prev) => !prev)}
                      className="text-[13px] font-semibold text-[#22D3EE] hover:underline cursor-pointer"
                    >
                      {fullAaravBubble ? "Show less" : "Read full note"}
                    </button>
                  )}
                </div>
              ) : (
                <p className="mt-1 text-[15px] text-white leading-snug">
                  Locking timeline bounds, throughput rules, and budget weights...
                </p>
              )}
            </div>
          </div>
        )}

        {(draft || currentStage === "workhorse_draft") && (
          <div className="tp-stagger-row flex items-start gap-2.5">
            <AgentAvatar agent="workhorse" mood={mayaMood} size="sm" />
            <div className="flex-1 rounded-2xl rounded-tl-sm border border-emerald-400/30 bg-emerald-400/10 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#34D399]">
                  Maya · Draft 1
                </span>
                <span className="text-xs font-mono font-bold text-[#CBD5E1]">
                  02
                </span>
              </div>
              <p className="mt-1 text-[15px] text-white leading-snug">
                {draft
                  ? `${isCrisisMode ? "Loaded baseline:" : "Draft 1 ready:"} ${draft.schedule.length} slots, ${draft.budget.length} budget lines, ${draft.checklist.length} tasks.`
                  : "Generating Draft 1 schedule, budget, and checklist..."}
              </p>
            </div>
          </div>
        )}

        {(auditReport || currentStage === "advocate_audit") && (
          <div className="tp-stagger-row flex items-start gap-2.5">
            <AgentAvatar agent="advocate" mood={vikramMood} size="sm" />
            <div className="flex-1 rounded-2xl rounded-tl-sm border border-rose-400/45 border-l-4 border-l-[#FF2E63] bg-rose-950/45 px-3.5 py-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#FB7185]">
                  Vikram · Risk Hawk
                </span>
                {auditReport && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FF2E63] text-white text-xs font-mono font-bold">
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    {criticalCount} CRITICAL · {advisoryCount} ADVISORY
                  </span>
                )}
              </div>

              {auditReport ? (
                <>
                  <p className="text-[15px] font-semibold text-white leading-snug">
                    Scored Draft 1 at {auditReport.score}/100. Flagged{" "}
                    {issueCount} finding{issueCount === 1 ? "" : "s"}—sending
                    back to Maya to resolve!
                  </p>
                  {topIssue && (
                    <div className="rounded-lg bg-[#070816]/80 border border-rose-400/30 px-3 py-2 text-[14px] text-white leading-snug">
                      <strong className="text-[#FB7185]">Top Catch:</strong>{" "}
                      {topIssue.issue}
                    </div>
                  )}
                </>
              ) : (
                <p className="text-[15px] text-white leading-snug">
                  Checking food-per-head, meal windows, bottlenecks, and weather exposure...
                </p>
              )}
            </div>
          </div>
        )}

        {(finalAudit || currentStage === "workhorse_revision") && (
          <div className="tp-stagger-row flex items-start gap-2.5">
            <AgentAvatar agent="workhorse" mood={mayaMood} size="sm" />
            <div className="flex-1 rounded-2xl rounded-tl-sm border border-emerald-400/40 bg-emerald-400/12 px-3.5 py-2.5 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#34D399]">
                  Maya · Verified Revision
                </span>
                {finalAudit && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#00FFA3] text-[#070816]">
                    {finalAudit.finalScore}/100
                  </span>
                )}
              </div>
              <p className="text-[15px] text-white leading-snug">
                {finalAudit
                  ? `Resolved ${changesCount} ticket${changesCount === 1 ? "" : "s"}${beforeAfterDiff && beforeAfterDiff.length > 0 ? ` (${beforeAfterDiff.length} Before/After diffs logged)` : ""}.`
                  : `Patching all ${issueCount} ticket(s) from Vikram right now...`}
              </p>
            </div>
          </div>
        )}

        {/* Step 05: Deterministic Validator Verification */}
        {finalAudit && (
          <div className="tp-stagger-row flex items-start gap-2.5">
            <div
              className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center border ${
                remainingDetCount === 0
                  ? "bg-emerald-400/15 border-emerald-400/45 text-[#34D399]"
                  : "bg-amber-400/15 border-amber-400/45 text-amber-300"
              }`}
              aria-hidden="true"
            >
              {remainingDetCount === 0 ? (
                <ShieldCheck className="w-5 h-5" />
              ) : (
                <AlertTriangle className="w-5 h-5" />
              )}
            </div>
            <div
              className={`flex-1 rounded-2xl rounded-tl-sm border px-3.5 py-2.5 ${
                remainingDetCount === 0
                  ? "border-emerald-400/40 bg-[#0B1E1A]/80"
                  : "border-amber-400/45 bg-amber-950/35"
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`text-[13px] font-bold ${
                    remainingDetCount === 0
                      ? "text-[#34D399]"
                      : "text-amber-300"
                  }`}
                >
                  05 · Deterministic Gate
                </span>
                <span
                  className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                    remainingDetCount === 0
                      ? "bg-[#00FFA3] text-[#070816]"
                      : "bg-amber-400 text-[#070816]"
                  }`}
                >
                  {remainingDetCount === 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                      VERIFIED
                    </span>
                  ) : (
                    "HUMAN REVIEW"
                  )}
                </span>
              </div>
              <p className="mt-1 text-[15px] text-white leading-snug">
                {remainingDetCount === 0
                  ? `Exact 100% cap match (${finalBudgetAllocated !== undefined ? formatCurrency(finalBudgetAllocated, currency) : "cap"}), 5-min snapped timestamps, 0 overlaps.`
                  : `Needs Human Approval: ${remainingDetCount} check(s) remain unresolved (${finalAudit.remainingDeterministicIssues[0]?.issue ?? "review required"}).`}
              </p>
            </div>
          </div>
        )}
      </div>

      {brief && briefOpen && (
        <div className="pt-4 border-t border-white/15 space-y-2.5">
          <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#22D3EE]">
            Aarav&apos;s Guardrails
          </div>
          <ul className="space-y-1.5 text-[14px] text-white">
            {brief.hardConstraints.map((rule, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="text-[#22D3EE] font-bold">•</span>
                <span>{rule}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
