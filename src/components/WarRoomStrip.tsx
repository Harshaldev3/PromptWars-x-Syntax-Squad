"use client";

import { useState } from "react";
import { AlertTriangle, ChevronDown, ChevronRight, RotateCcw, ShieldCheck } from "lucide-react";
import {
  AGENT_PERSONAS,
  AgentAvatar,
  type AgentMood,
} from "@/components/AgentAvatar";
import { formatCurrency } from "@/lib/export";
import type {
  AuditIssue,
  AuditReport,
  EventPlan,
  MastermindBrief,
  StreamStage,
} from "@/lib/types";

interface WarRoomStripProps {
  currentStage: StreamStage | "idle";
  isCrisisMode: boolean;
  brief: MastermindBrief | null;
  draft: EventPlan | null;
  auditReport: AuditReport | null;
  changesCount: number;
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
  isCrisisMode,
  brief,
  draft,
  auditReport,
  changesCount,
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
    currentStage === "devils_advocate" ||
    (isCrisisMode && currentStage !== "complete")
      ? "alert"
      : auditReport && auditReport.issues.length > 0 && !finalAudit
      ? "alert"
      : finalAudit
      ? "proud"
      : "idle";

  const issueCount = auditReport?.issues.length ?? 0;
  const criticalCount =
    auditReport?.issues.filter((i) => i.severity === "critical").length ?? 0;
  const topIssue = auditReport?.issues[0] ?? null;
  const remainingDetCount =
    finalAudit?.remainingDeterministicIssues.length ?? 0;

  const liveActivityLabel =
    currentStage === "mastermind"
      ? "Aarav is sizing up the crowd & hard rules..."
      : currentStage === "workhorse_draft"
      ? "Maya is mapping out your event flow..."
      : currentStage === "devils_advocate"
      ? "Vikram is tearing apart the budget & schedule..."
      : currentStage === "workhorse_revision"
      ? "Maya is patching every single flaw Vikram caught..."
      : null;

  const liveWaveColor =
    currentStage === "mastermind"
      ? "bg-[#22D3EE]"
      : currentStage === "devils_advocate"
      ? "bg-[#FF2E63]"
      : "bg-[#34D399]";

  return (
    <section
      className="tp-glass rounded-2xl p-5 space-y-4"
      aria-label="Live Crew War Room"
    >
      <div className="flex items-center justify-between gap-2">
        <div>
          <h2 className="text-xl font-bold text-white">
            {isCrisisMode ? "Crisis War Room" : "The Crew Room"}
          </h2>
          <p className="text-[14px] text-[#CBD5E1]">
            Live teamwork &amp; adversarial audit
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
            className={currentStage === "devils_advocate" ? "tp-flow-dash" : ""}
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
            className={currentStage === "workhorse_revision" ? "tp-flow-dash" : ""}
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
            {currentStage === "devils_advocate"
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

      {/* Natural, Lively Human Team Banter */}
      <div className="space-y-3" aria-live="polite">
        {(brief || currentStage === "mastermind") && (
          <div className="tp-stagger-row flex items-start gap-2.5">
            <AgentAvatar agent="mastermind" mood={aaravMood} size="sm" />
            <div className="flex-1 rounded-2xl rounded-tl-sm border border-cyan-400/30 bg-cyan-400/10 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#22D3EE]">
                  Aarav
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
                    Alright team, locked {brief.hardConstraints.length}{" "}
                    guardrails so nobody blows the budget. {brief.budgetStrategy}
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
                  Sizing up guest count, lead time, and budget guardrails...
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
                  Maya
                </span>
                <span className="text-xs font-mono font-bold text-[#CBD5E1]">
                  02
                </span>
              </div>
              <p className="mt-1 text-[15px] text-white leading-snug">
                {draft
                  ? `${isCrisisMode ? "Pulled up the baseline:" : "On it! Built"} ${draft.schedule.length} time blocks, ${draft.budget.length} cost lines, and ${draft.checklist.length} prep tasks.`
                  : "Putting together the run-of-show, vendor costs, and checklist..."}
              </p>
            </div>
          </div>
        )}

        {(auditReport || currentStage === "devils_advocate") && (
          <div className="tp-stagger-row flex items-start gap-2.5">
            <AgentAvatar agent="advocate" mood={vikramMood} size="sm" />
            <div className="flex-1 rounded-2xl rounded-tl-sm border border-rose-400/45 border-l-4 border-l-[#FF2E63] bg-rose-950/45 px-3.5 py-3 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#FB7185]">
                  Vikram
                </span>
                {auditReport && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-[#FF2E63] text-white text-xs font-mono font-bold">
                    <RotateCcw className="w-3 h-3" aria-hidden="true" />
                    REJECTED &amp; SENT BACK
                  </span>
                )}
              </div>

              {auditReport ? (
                <>
                  <p className="text-[15px] font-semibold text-white leading-snug">
                    Hold up—this scored {auditReport.score}/100. Caught{" "}
                    {issueCount} flaw{issueCount === 1 ? "" : "s"} (
                    {criticalCount} critical). Fixing before guests notice!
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
                  Checking every rupee, timestamp overlap, and hidden risk...
                </p>
              )}
            </div>
          </div>
        )}

        {(finalAudit || currentStage === "workhorse_revision") && (
          <div className="tp-stagger-row flex items-start gap-2.5">
            <AgentAvatar agent="workhorse" mood={mayaMood} size="sm" />
            <div className="flex-1 rounded-2xl rounded-tl-sm border border-emerald-400/40 bg-emerald-400/12 px-3.5 py-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[13px] font-bold text-[#34D399]">
                  Maya
                </span>
                {finalAudit && (
                  <span className="text-xs font-mono font-bold px-2 py-0.5 rounded bg-[#00FFA3] text-[#070816]">
                    {finalAudit.finalScore}/100
                  </span>
                )}
              </div>
              <p className="mt-1 text-[15px] text-white leading-snug">
                {finalAudit
                  ? `Patched all ${changesCount} item${changesCount === 1 ? "" : "s"} and submitted for final deterministic sign-off.`
                  : `Fixing all ${issueCount} ticket(s) from Vikram right now...`}
              </p>
            </div>
          </div>
        )}

        {/* Turn 05: Deterministic Final Audit Sign-Off (Zero extra LLM calls) */}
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
                  05 · Final Audit Sign-Off
                </span>
                <span
                  className={`text-xs font-mono font-bold px-2 py-0.5 rounded ${
                    remainingDetCount === 0
                      ? "bg-[#00FFA3] text-[#070816]"
                      : "bg-amber-400 text-[#070816]"
                  }`}
                >
                  {remainingDetCount === 0 ? "APPROVED" : "HUMAN REVIEW"}
                </span>
              </div>
              <p className="mt-1 text-[15px] text-white leading-snug">
                {remainingDetCount === 0
                  ? `Rechecked revised plan: Budget sums cleanly to ${finalBudgetAllocated !== undefined ? formatCurrency(finalBudgetAllocated, currency) : "cap"}, 0 schedule overlaps, all critical issues cleared — Approved.`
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
