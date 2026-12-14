"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
} from "lucide-react";
import { formatCurrency } from "@/lib/export";
import type {
  AuditIssue,
  AuditReport,
  BudgetParitySummary,
  ConfidencePillar,
  EventInput,
  EventPlan,
  IssueResolution,
} from "@/lib/types";
import { findContingencyReserveItem } from "@/lib/validator";

interface KpiBarProps {
  input: EventInput;
  plan: EventPlan;
  auditReport: AuditReport | null;
  changesCount: number;
  resolutions?: IssueResolution[];
  budgetParity?: BudgetParitySummary;
  finalAudit: {
    passed: boolean;
    remainingDeterministicIssues: AuditIssue[];
    finalScore: number;
    breakdown?: ConfidencePillar[];
  };
  onInspectAudit: () => void;
}

export function KpiBar({
  input,
  plan,
  auditReport,
  changesCount,
  resolutions,
  budgetParity,
  finalAudit,
  onInspectAudit,
}: KpiBarProps) {
  const [mathOpen, setMathOpen] = useState(false);

  const allocated = plan.totalBudgetAllocated;
  const withinBudget = allocated <= input.budget;
  const exactMathMatch = Boolean(
    budgetParity?.exactCapMatch && budgetParity?.exactPercentParity
  );
  const utilizationPct = Math.min(
    100,
    Math.round((allocated / Math.max(input.budget, 1)) * 100)
  );
  const costPerGuest = input.guests > 0 ? allocated / input.guests : 0;
  const issuesCaught = auditReport?.issues.length ?? 0;
  const resolvedCount = resolutions
    ? resolutions.filter((r) => r.status === "RESOLVED").length
    : Math.min(issuesCaught, changesCount);
  const extraPolishCount = Math.max(0, changesCount - resolvedCount);

  const draftScore = auditReport?.score ?? finalAudit.finalScore;
  const deltaPts = finalAudit.finalScore - draftScore;
  const remainingErrors = finalAudit.remainingDeterministicIssues.length;
  const isVerified = finalAudit.passed && remainingErrors === 0;

  const reserveItem = findContingencyReserveItem(plan.budget);

  const radius = 35;
  const circumference = 2 * Math.PI * radius;
  const clampedScore = Math.max(0, Math.min(100, finalAudit.finalScore));
  const ringOffset = circumference * (1 - clampedScore / 100);

  return (
    <section
      className="grid grid-cols-1 md:grid-cols-3 gap-6 items-start"
      aria-label="Plan Summary"
    >
      {/* Card 1: Plan Confidence + Inline "View Score Math" */}
      <div className="tp-glass rounded-2xl p-6 sm:p-7 space-y-4 hover:-translate-y-0.5 hover:border-cyan-400/40 transition-all">
        <div className="flex items-center gap-6">
          <div className="relative w-[84px] h-[84px] shrink-0">
            <svg
              viewBox="0 0 84 84"
              className="w-[84px] h-[84px] -rotate-90"
              aria-hidden="true"
            >
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.12)"
                strokeWidth="7"
              />
              <circle
                cx="42"
                cy="42"
                r={radius}
                fill="none"
                stroke={isVerified ? "#00FFA3" : "#F59E0B"}
                strokeWidth="7"
                strokeLinecap="round"
                strokeDasharray={circumference}
                strokeDashoffset={ringOffset}
                style={
                  {
                    "--ring-circumference": circumference,
                    "--ring-target": ringOffset,
                  } as React.CSSProperties
                }
                className="tp-ring-animate"
              />
            </svg>
            <div className="absolute inset-0 flex items-center justify-center font-mono tabular-nums text-lg font-bold text-white">
              {finalAudit.finalScore}%
            </div>
          </div>

          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-semibold text-[#CBD5E1]">
                Plan Confidence
              </h2>
              {isVerified && deltaPts > 0 && (
                <span className="text-[13px] font-semibold px-2.5 py-0.5 rounded-full bg-emerald-400/15 text-[#34D399] border border-emerald-400/35">
                  +{deltaPts} pts
                </span>
              )}
              {!isVerified && (
                <span className="inline-flex items-center gap-1 text-[13px] font-semibold px-2.5 py-0.5 rounded-full bg-amber-400/15 text-amber-300 border border-amber-400/40">
                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                  Needs Human Approval
                </span>
              )}
            </div>

            <div className="text-3xl font-extrabold text-white font-mono tabular-nums leading-none">
              {finalAudit.finalScore} / 100
            </div>

            <p className="text-[15px] text-[#CBD5E1] leading-snug">
              {isVerified
                ? `Up from ${draftScore} after Vikram's review · Zero errors`
                : finalAudit.remainingDeterministicIssues[0]?.issue ??
                  `${remainingErrors} unresolved check(s) require sign-off`}
            </p>
          </div>
        </div>

        {finalAudit.breakdown && finalAudit.breakdown.length > 0 && (
          <div className="pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={() => setMathOpen((prev) => !prev)}
              aria-expanded={mathOpen}
              className="tp-press inline-flex items-center gap-1.5 text-[14px] font-semibold text-[#22D3EE] hover:underline cursor-pointer no-print"
            >
              {mathOpen ? (
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              ) : (
                <ChevronRight className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{mathOpen ? "Hide Score Math" : "View Score Math"}</span>
            </button>

            {mathOpen && (
              <div className="mt-3 space-y-2.5">
                {finalAudit.breakdown.map((pillar) => (
                  <div
                    key={pillar.key}
                    className="rounded-lg bg-[#070816]/70 border border-white/10 px-3 py-2 space-y-1"
                  >
                    <div className="flex items-center justify-between text-[13px]">
                      <span className="font-semibold text-white">
                        {pillar.label} ({pillar.weight}%)
                      </span>
                      <span
                        className={`font-mono font-bold tabular-nums ${
                          pillar.score >= 90
                            ? "text-[#34D399]"
                            : pillar.score >= 75
                            ? "text-amber-300"
                            : "text-[#FB7185]"
                        }`}
                      >
                        {pillar.score}/100
                      </span>
                    </div>
                    <div className="text-[13px] text-[#CBD5E1]">
                      {pillar.detail}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Card 2: Total Budget + Verified Math Parity Badge */}
      <div className="tp-glass rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:border-cyan-400/40 transition-all">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-[#CBD5E1]">
              Total Budget
            </h2>
            {exactMathMatch ? (
              <span className="inline-flex items-center gap-1 text-xs font-mono font-bold px-2.5 py-0.5 rounded-full bg-emerald-400/15 text-[#34D399] border border-emerald-400/35">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>✓ 100% Exact Match</span>
              </span>
            ) : (
              <span className="text-[14px] font-mono tabular-nums font-medium text-[#CBD5E1]">
                of {formatCurrency(input.budget, input.currency)} cap
              </span>
            )}
          </div>

          <div
            className={`text-3xl font-extrabold font-mono tabular-nums leading-none ${
              withinBudget ? "text-white" : "text-[#FB7185]"
            }`}
          >
            {formatCurrency(allocated, input.currency)}
          </div>
        </div>

        <div className="space-y-2.5">
          <div className="h-2.5 w-full rounded-full bg-white/10 border border-white/15 overflow-hidden">
            <div
              style={{ width: `${utilizationPct}%` }}
              className={`h-full transition-all duration-300 ${
                withinBudget
                  ? "bg-gradient-to-r from-[#00E5FF] to-[#00FFA3]"
                  : "bg-[#FF2E63]"
              }`}
            />
          </div>
          <p className="text-[15px] text-[#CBD5E1] leading-snug">
            {formatCurrency(costPerGuest, input.currency)} per guest ·{" "}
            {reserveItem
              ? `${formatCurrency(reserveItem.estimatedCost, input.currency)} safety reserve`
              : "No explicit reserve item"}
          </p>
        </div>
      </div>

      {/* Card 3: Crew Revisions */}
      <div className="tp-glass rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-4 hover:-translate-y-0.5 hover:border-cyan-400/40 transition-all">
        <div className="space-y-2">
          <h2 className="text-base font-semibold text-[#CBD5E1]">
            Crew Revisions
          </h2>
          <div className="text-3xl font-extrabold text-white tabular-nums leading-none">
            {issuesCaught} Caught · {resolvedCount} Resolved
          </div>
          <p className="text-[15px] text-[#CBD5E1] leading-snug pt-0.5">
            {extraPolishCount > 0
              ? `${resolvedCount} Flaws Fixed (+${extraPolishCount} extra polish) · ${input.guests} guests`
              : `${input.guests} guests · ${plan.schedule.length} flow steps · ${plan.checklist.length} action tasks`}
          </p>
        </div>

        <button
          type="button"
          onClick={onInspectAudit}
          className="tp-press inline-flex items-center gap-1.5 text-[15px] font-semibold text-[#22D3EE] hover:underline cursor-pointer self-start no-print"
        >
          <span>Inspect Redline Audit</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </button>
      </div>
    </section>
  );
}
