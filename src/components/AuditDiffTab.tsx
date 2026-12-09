"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, GitCompare } from "lucide-react";
import { AgentAvatar } from "@/components/AgentAvatar";
import { formatCurrency } from "@/lib/export";
import type {
  AuditIssue,
  AuditReport,
  EventInput,
  EventPlan,
  IssueResolution,
} from "@/lib/types";

interface AuditDiffTabProps {
  input: EventInput;
  draft: EventPlan | null;
  finalPlan: EventPlan;
  auditReport: AuditReport | null;
  changesMade: string[];
  resolutions?: IssueResolution[];
  finalAudit: {
    passed: boolean;
    remainingDeterministicIssues: AuditIssue[];
    finalScore: number;
  };
}

type DiffViewMode = "redline" | "side_by_side";

export function AuditDiffTab({
  input,
  draft,
  finalPlan,
  auditReport,
  changesMade,
  resolutions,
  finalAudit,
}: AuditDiffTabProps) {
  const [viewMode, setViewMode] = useState<DiffViewMode>("redline");
  const issues = auditReport?.issues ?? [];

  const resolutionList: IssueResolution[] =
    resolutions && resolutions.length > 0
      ? resolutions
      : issues.map((issue, idx) => ({
          issueId: issue.id,
          status: "RESOLVED",
          actionTaken: changesMade[idx] ?? issue.fixInstruction,
        }));

  const resolvedCount = resolutionList.filter(
    (r) => r.status === "RESOLVED"
  ).length;
  const extraChanges =
    changesMade.length > issues.length
      ? changesMade.slice(issues.length)
      : [];

  return (
    <div className="space-y-5">
      <div className="tp-glass-nested rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <GitCompare className="w-5 h-5 text-[#FB7185]" aria-hidden="true" />
          <div>
            <h3 className="text-xl font-bold text-white">
              Vikram&apos;s Red Pen Review vs. Maya&apos;s Fixes
            </h3>
            <p className="text-[14px] text-[#CBD5E1] font-mono tabular-nums">
              Draft {auditReport?.score ?? "—"}/100 → Final{" "}
              {finalAudit.finalScore}/100 · {issues.length} caught ·{" "}
              {resolvedCount} resolved
            </p>
          </div>
        </div>

        <div
          className="inline-flex p-1 rounded-lg bg-[#070816]/75 border border-white/15"
          role="group"
          aria-label="Audit Diff View Mode"
        >
          <button
            type="button"
            onClick={() => setViewMode("redline")}
            className={`tp-press px-3.5 py-2 rounded-md text-[13px] font-semibold cursor-pointer ${
              viewMode === "redline"
                ? "bg-gradient-to-r from-[#00E5FF] to-[#34D399] text-[#070816]"
                : "text-[#CBD5E1] hover:text-white"
            }`}
          >
            Before vs. After Redline
          </button>
          <button
            type="button"
            onClick={() => setViewMode("side_by_side")}
            className={`tp-press px-3.5 py-2 rounded-md text-[13px] font-semibold cursor-pointer ${
              viewMode === "side_by_side"
                ? "bg-gradient-to-r from-[#00E5FF] to-[#34D399] text-[#070816]"
                : "text-[#CBD5E1] hover:text-white"
            }`}
          >
            Side-by-Side Metrics
          </button>
        </div>
      </div>

      {viewMode === "side_by_side" ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="tp-glass-nested border-rose-400/40 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-rose-500/15 border-b border-rose-400/30 flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider font-bold text-[#FB7185]">
                - Before · Maya&apos;s Initial Draft
              </span>
              <span className="text-[14px] font-mono tabular-nums font-bold text-[#FB7185]">
                {auditReport?.score ?? "—"}/100
              </span>
            </div>
            <div className="p-5 space-y-3 font-mono tabular-nums text-[15px]">
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-[#CBD5E1]">Allocated Sum</span>
                <span className="font-bold text-white">
                  {draft
                    ? formatCurrency(draft.totalBudgetAllocated, input.currency)
                    : "Baseline"}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-[#CBD5E1]">Schedule Nodes</span>
                <span className="font-bold text-white">
                  {draft?.schedule.length ?? "—"}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-[#CBD5E1]">Budget Line Items</span>
                <span className="font-bold text-white">
                  {draft?.budget.length ?? "—"}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-[#CBD5E1]">Checklist Tasks</span>
                <span className="font-bold text-white">
                  {draft?.checklist.length ?? "—"}
                </span>
              </div>
              <div className="pt-1 text-[14px] font-bold text-[#FB7185]">
                Flagged Issues: {issues.length} (
                {issues.filter((i) => i.severity === "critical").length}{" "}
                critical)
              </div>
            </div>
          </div>

          <div className="tp-glass-nested border-emerald-400/40 rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-emerald-400/12 border-b border-emerald-400/30 flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider font-bold text-[#34D399]">
                + After · Audited &amp; Patched Plan
              </span>
              <span className="text-[14px] font-mono tabular-nums font-bold text-[#34D399]">
                {finalAudit.finalScore}/100
              </span>
            </div>
            <div className="p-5 space-y-3 font-mono tabular-nums text-[15px]">
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-[#CBD5E1]">Allocated Sum</span>
                <span className="font-bold text-[#34D399]">
                  {formatCurrency(
                    finalPlan.totalBudgetAllocated,
                    input.currency
                  )}{" "}
                  / {formatCurrency(input.budget, input.currency)}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-[#CBD5E1]">Schedule Nodes</span>
                <span className="font-bold text-white">
                  {finalPlan.schedule.length}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-[#CBD5E1]">Budget Line Items</span>
                <span className="font-bold text-white">
                  {finalPlan.budget.length}
                </span>
              </div>
              <div className="flex justify-between py-2 border-b border-white/10">
                <span className="text-[#CBD5E1]">Checklist Tasks</span>
                <span className="font-bold text-white">
                  {finalPlan.checklist.length}
                </span>
              </div>
              <div className="pt-1 text-[14px] font-bold text-[#34D399]">
                Remaining Deterministic Issues:{" "}
                {finalAudit.remainingDeterministicIssues.length}
              </div>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          {/* Vikram's Ticketed Rejections */}
          <div className="tp-glass-nested rounded-2xl overflow-hidden">
            <div className="px-5 py-3.5 bg-rose-500/15 border-b border-rose-400/30 flex items-center gap-3">
              <AgentAvatar agent="advocate" mood="alert" size="sm" />
              <div className="text-[14px] font-mono font-bold text-[#FB7185]">
                - TICKETS FLAGGED · VIKRAM ({issues.length})
              </div>
            </div>

            <div className="divide-y divide-white/10">
              {issues.length === 0 ? (
                <p className="p-5 text-[15px] text-[#CBD5E1]">
                  No audit issues flagged.
                </p>
              ) : (
                issues.map((item, idx) => (
                  <div
                    key={item.id}
                    style={{ "--row-index": idx } as React.CSSProperties}
                    className="tp-stagger-row p-5 space-y-2.5 border-l-4 border-l-[#FF2E63] bg-rose-950/30"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[13px] font-mono font-bold px-2.5 py-0.5 rounded bg-white/15 text-white border border-white/20">
                        {item.id}
                      </span>
                      <span
                        className={`text-[13px] font-mono uppercase font-bold px-2.5 py-0.5 rounded border ${
                          item.severity === "critical"
                            ? "bg-rose-500/15 text-[#FB7185] border-rose-400/40"
                            : "bg-amber-400/12 text-amber-300 border-amber-400/35"
                        }`}
                      >
                        {item.severity}
                      </span>
                      <span
                        className={`text-[13px] font-mono font-semibold px-2.5 py-0.5 rounded border ${
                          item.source === "deterministic"
                            ? "bg-white/10 text-white border-white/15"
                            : "bg-cyan-400/12 text-[#22D3EE] border-cyan-400/35"
                        }`}
                      >
                        {item.source === "deterministic"
                          ? "Deterministic Gate"
                          : "Risk Hawk Audit"}
                      </span>
                    </div>

                    <p className="text-[15px] font-semibold text-white leading-relaxed">
                      {item.issue}
                    </p>
                    <p className="text-[14px] text-[#CBD5E1] bg-[#070816]/75 border border-white/15 rounded-lg p-3 leading-relaxed">
                      <strong className="text-white">Fix Ticket:</strong>{" "}
                      {item.fixInstruction}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Maya's Mapped Issue Resolutions */}
          <div className="space-y-4">
            <div className="tp-glass-nested rounded-2xl overflow-hidden">
              <div className="px-5 py-3.5 bg-emerald-400/12 border-b border-emerald-400/30 flex items-center gap-3">
                <AgentAvatar agent="workhorse" mood="proud" size="sm" />
                <div className="text-[14px] font-mono font-bold text-[#34D399]">
                  + RESOLUTIONS BY ISSUE ID · MAYA ({resolvedCount}/
                  {issues.length})
                </div>
              </div>

              <ul className="divide-y divide-white/10">
                {resolutionList.length === 0 ? (
                  <li className="p-5 text-[15px] text-[#CBD5E1]">
                    No revisions recorded.
                  </li>
                ) : (
                  resolutionList.map((res, idx) => {
                    const isResolved = res.status === "RESOLVED";
                    return (
                      <li
                        key={res.issueId}
                        style={{ "--row-index": idx } as React.CSSProperties}
                        className={`tp-stagger-row p-4 sm:p-5 space-y-2 border-l-4 ${
                          isResolved
                            ? "border-l-[#34D399] bg-emerald-500/5"
                            : "border-l-amber-400 bg-amber-500/10"
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-[13px] font-mono font-bold px-2.5 py-0.5 rounded bg-white/15 text-white border border-white/20">
                            {res.issueId}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-mono font-bold px-2.5 py-0.5 rounded border ${
                              isResolved
                                ? "bg-emerald-400/15 text-[#34D399] border-emerald-400/35"
                                : "bg-amber-400/15 text-amber-300 border-amber-400/40"
                            }`}
                          >
                            {isResolved ? (
                              <CheckCircle2
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                            ) : (
                              <AlertTriangle
                                className="w-3.5 h-3.5"
                                aria-hidden="true"
                              />
                            )}
                            {res.status}
                          </span>
                        </div>
                        <p className="text-[15px] text-white leading-relaxed">
                          {res.actionTaken}
                        </p>
                      </li>
                    );
                  })
                )}

                {extraChanges.map((extra, idx) => (
                  <li
                    key={`extra-${idx}`}
                    className="p-4 sm:p-5 flex items-start gap-2.5 text-[14px] text-[#CBD5E1] border-l-4 border-l-cyan-400/60 bg-cyan-500/5"
                  >
                    <CheckCircle2
                      className="w-4 h-4 text-[#22D3EE] shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>
                      <strong className="text-[#22D3EE]">Extra Polish:</strong>{" "}
                      {extra}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="tp-glass-nested rounded-2xl p-5">
              <div className="text-xs font-mono uppercase tracking-wider font-bold text-[#CBD5E1]">
                Post-Revision Deterministic Gate
              </div>
              {finalAudit.remainingDeterministicIssues.length === 0 ? (
                <p className="mt-2 text-[15px] font-semibold text-[#34D399] flex items-center gap-2">
                  <CheckCircle2 className="w-5 h-5 shrink-0" aria-hidden="true" />
                  All budget, contingency, overlap, date, and completeness
                  checks passed (0 remaining issues).
                </p>
              ) : (
                <ul className="mt-2 space-y-1.5 text-[14px] text-amber-300 font-medium">
                  {finalAudit.remainingDeterministicIssues.map((rem) => (
                    <li key={rem.id}>• {rem.issue}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
