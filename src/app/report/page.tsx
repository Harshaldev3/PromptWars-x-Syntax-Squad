"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  FileDown,
  Printer,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { AgentAvatar } from "@/components/AgentAvatar";
import { StationeryBarcode } from "@/components/EditorialIllustrations";
import { useEventKit } from "@/context/EventKitContext";
import {
  computeSlotDurationMinutes,
  downloadFile,
  formatCurrency,
  planToMarkdown,
} from "@/lib/export";
import type { ShockKind } from "@/lib/presets";
import type { ScheduleItem } from "@/lib/types";
import { formatDisplayTime12h } from "@/lib/validator";

const EDITORIAL_BAR_COLORS = [
  "#264638", // Forest Green
  "#B4563F", // Soft Terracotta
  "#AE8228", // Deep Mustard
  "#3A5F4D", // Sage
  "#6B5B4B", // Warm Umber
  "#8C4A3B", // Clay
  "#4F574E", // Olive Charcoal
];

const SLOT_STYLE: Record<
  ScheduleItem["category"],
  {
    label: string;
    isSupport: boolean;
    cardClass: string;
    badgeClass: string;
  }
> = {
  setup: {
    label: "SETUP",
    isSupport: true,
    cardClass: "border-dashed border-[#AE8228]/55 bg-[#EFE2C4]/35",
    badgeClass: "bg-[#EFE2C4] text-[#AE8228] border-[#AE8228]/35",
  },
  buffer: {
    label: "BUFFER",
    isSupport: true,
    cardClass: "border-dashed border-[#AE8228]/55 bg-[#EFE2C4]/35",
    badgeClass: "bg-[#EFE2C4] text-[#AE8228] border-[#AE8228]/35",
  },
  teardown: {
    label: "TEARDOWN",
    isSupport: true,
    cardClass: "border-dashed border-[#AE8228]/55 bg-[#EFE2C4]/35",
    badgeClass: "bg-[#EFE2C4] text-[#AE8228] border-[#AE8228]/35",
  },
  main: {
    label: "PROGRAM",
    isSupport: false,
    cardClass: "border-[#CFC4B0] bg-[#F7F2E8]",
    badgeClass: "bg-[#D8E3DA] text-[#264638] border-[#264638]/25",
  },
  break: {
    label: "MEAL / BREAK",
    isSupport: false,
    cardClass: "border-[#B4563F]/30 bg-[#EEDAD3]/25",
    badgeClass: "bg-[#EEDAD3] text-[#B4563F] border-[#B4563F]/30",
  },
};

const STRESS_TEST_OPTIONS: Array<{ kind: ShockKind; label: string }> = [
  { kind: "budget_cut", label: "-20% Budget Cut" },
  { kind: "guest_surge", label: "+50% Guest Surge" },
  { kind: "switch_outdoor", label: "Switch to Outdoor" },
  { kind: "av_failure", label: "AV / Power Failure" },
];

export default function FinalReportPage() {
  const router = useRouter();
  const { activeInput, agentStreamState, finalPlan, applyCrisisScenario } =
    useEventKit();

  const [copiedMd, setCopiedMd] = useState(false);
  const [stressOpen, setStressOpen] = useState(false);

  const { plan, checkedIds, customTasks, finalAudit, budgetParity, resolutions } =
    finalPlan;
  const { auditReport } = agentStreamState;

  const combinedChecklist = useMemo(
    () => [...plan.checklist, ...customTasks],
    [plan.checklist, customTasks]
  );
  const doneCount = combinedChecklist.filter((c) =>
    Boolean(checkedIds[c.id])
  ).length;
  const totalTasks = combinedChecklist.length;

  const exactMatch =
    budgetParity.exactCapMatch && budgetParity.exactPercentParity;
  const issues = auditReport?.issues ?? [];

  const handleCopyMarkdown = async () => {
    const md = planToMarkdown(
      { ...plan, checklist: combinedChecklist },
      activeInput,
      auditReport
    );
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMd(true);
      setTimeout(() => setCopiedMd(false), 2000);
    } catch {
      downloadFile(md, "trioplan-event-kit.md", "text/markdown;charset=utf-8");
    }
  };

  const handleDownloadMarkdown = () => {
    const md = planToMarkdown(
      { ...plan, checklist: combinedChecklist },
      activeInput,
      auditReport
    );
    const slug =
      plan.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "trioplan-event-kit";
    downloadFile(md, `${slug}.md`, "text/markdown;charset=utf-8");
  };

  const handlePrint = () => {
    window.print();
  };

  const handleTriggerStress = (shock: ShockKind) => {
    setStressOpen(false);
    void applyCrisisScenario(shock);
    router.push("/war-room");
  };

  return (
    <div className="space-y-8">
      {/* Masthead & Action Bar */}
      <header className="ed-paper rounded-2xl p-6 sm:p-8 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2.5 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.14em] px-2.5 py-0.5 rounded-full bg-[#D9E4DD] text-[#3A5F4D] border border-[#3A5F4D]/30 inline-flex items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {finalAudit.passed
                    ? `Verified Dossier · ${finalAudit.finalScore}/100`
                    : `Review Required · ${finalAudit.finalScore}/100`}
                </span>
              </span>
              <span className="font-mono text-[11px] px-2.5 py-0.5 rounded-full bg-[#EFE8DC] border border-[#CFC4B0] text-[#4F574E]">
                {activeInput.date} · {activeInput.venueSetting} ·{" "}
                {activeInput.guests} guests
              </span>
            </div>

            <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#1E241E] leading-tight">
              {plan.title}
            </h1>
            <p className="text-[15px] text-[#4F574E] leading-relaxed">
              {plan.summary}
            </p>
          </div>

          {/* Action Bar (hidden on print) */}
          <div className="flex flex-wrap items-center gap-2 shrink-0 no-print">
            <button
              type="button"
              onClick={handleCopyMarkdown}
              className="ed-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC] hover:bg-[#E5DCCB] text-[13px] font-semibold text-[#1E241E] cursor-pointer"
            >
              {copiedMd ? (
                <Check className="w-4 h-4 text-[#3A5F4D]" aria-hidden="true" />
              ) : (
                <Copy className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{copiedMd ? "Copied!" : "Copy Markdown"}</span>
            </button>

            <button
              type="button"
              onClick={handleDownloadMarkdown}
              className="ed-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC] hover:bg-[#E5DCCB] text-[13px] font-semibold text-[#1E241E] cursor-pointer"
            >
              <FileDown className="w-4 h-4" aria-hidden="true" />
              <span>Download .md</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setStressOpen((prev) => !prev)}
                aria-expanded={stressOpen}
                className="ed-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#9E332B]/35 bg-[#F2D6D3]/60 hover:bg-[#F2D6D3] text-[13px] font-semibold text-[#9E332B] cursor-pointer"
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Stress-Test</span>
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
              </button>

              {stressOpen && (
                <div className="absolute right-0 mt-2 w-52 z-30 ed-paper rounded-xl p-1.5 shadow-lg">
                  {STRESS_TEST_OPTIONS.map((opt) => (
                    <button
                      key={opt.kind}
                      type="button"
                      onClick={() => handleTriggerStress(opt.kind)}
                      className="w-full text-left px-3 py-2 rounded-lg text-[13px] font-medium text-[#1E241E] hover:bg-[#EFE8DC] cursor-pointer"
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handlePrint}
              className="ed-press inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#264638] hover:bg-[#1E392D] text-[13px] font-semibold text-[#F7F2E8] cursor-pointer"
            >
              <Printer className="w-4 h-4" aria-hidden="true" />
              <span>Print / Save PDF</span>
            </button>
          </div>
        </div>

        <div className="border-t border-dashed border-[#CFC4B0] pt-4 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-6 font-mono text-[13px]">
            <div>
              <span className="text-[#4F574E]">Window: </span>
              <strong className="text-[#1E241E]">
                {formatDisplayTime12h(activeInput.startTime)} (
                {activeInput.durationHours}h)
              </strong>
            </div>
            <div>
              <span className="text-[#4F574E]">Allocated: </span>
              <strong className="text-[#264638] tabular-nums">
                {formatCurrency(plan.totalBudgetAllocated, activeInput.currency)}
              </strong>
            </div>
            <div>
              <span className="text-[#4F574E]">Per Guest: </span>
              <strong className="text-[#1E241E] tabular-nums">
                {formatCurrency(
                  plan.totalBudgetAllocated / Math.max(1, activeInput.guests),
                  activeInput.currency
                )}
              </strong>
            </div>
          </div>

          <StationeryBarcode
            serial={`KIT-${activeInput.date.replace(/-/g, "")}`}
          />
        </div>
      </header>

      {/* 01 · Schedule — Ticket-Inspired Timeline */}
      <section className="space-y-4" aria-labelledby="report-schedule-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#264638] font-semibold">
              Section 01
            </span>
            <h2
              id="report-schedule-heading"
              className="font-serif-display text-2xl font-semibold text-[#1E241E]"
            >
              Run-of-Show Ticket Timeline
            </h2>
          </div>
          <div className="flex items-center gap-3 text-[12px] font-mono text-[#4F574E]">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#D8E3DA] border border-[#264638]" />
              Main Program
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-xs bg-[#EFE2C4] border border-dashed border-[#AE8228]" />
              Setup / Buffer / Teardown
            </span>
          </div>
        </div>

        <div className="space-y-3">
          {plan.schedule.map((slot, idx) => {
            const style = SLOT_STYLE[slot.category];
            const mins = computeSlotDurationMinutes(
              slot.startTime,
              slot.endTime
            );
            const serial = `SLOT-${String(idx + 1).padStart(2, "0")}`;

            return (
              <div
                key={slot.id}
                className={`ed-ticket ed-notch-left ed-notch-right break-inside-avoid print-avoid-break rounded-xl border flex flex-col md:flex-row items-stretch overflow-hidden ${style.cardClass}`}
              >
                {/* Left Timestamp Stub */}
                <div className="md:w-56 shrink-0 border-b md:border-b-0 md:border-r border-dashed border-[#CFC4B0] px-5 py-3.5 flex md:flex-col justify-between md:justify-center gap-1 bg-[#F7F2E8]/60">
                  <span className="font-mono text-[10px] font-bold tracking-[0.14em] text-[#4F574E]">
                    {serial}
                  </span>
                  <div className="font-mono text-[14px] font-bold tabular-nums text-[#1E241E]">
                    {formatDisplayTime12h(slot.startTime)} –{" "}
                    {formatDisplayTime12h(slot.endTime)}
                  </div>
                  <span className="font-mono text-[11px] text-[#4F574E] tabular-nums">
                    {mins !== null ? `${mins} min` : "—"}
                  </span>
                </div>

                {/* Main Ticket Body */}
                <div className="flex-1 px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1 min-w-0">
                    <h3 className="font-serif-display text-lg font-semibold text-[#1E241E] leading-snug">
                      {slot.title}
                    </h3>
                    {slot.notes && (
                      <p className="text-[13.5px] text-[#4F574E] leading-relaxed">
                        {slot.notes}
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                    <span
                      className={`font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${style.badgeClass}`}
                    >
                      {style.label}
                    </span>
                    <span className="font-mono text-[12px] px-2.5 py-0.5 rounded-full bg-[#EFE8DC] border border-[#CFC4B0] text-[#1E241E]">
                      {slot.owner}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* 02 · Budget Breakdown — Stacked Bar + Financial Ledger */}
      <section className="space-y-4" aria-labelledby="report-budget-heading">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#B4563F] font-semibold">
              Section 02
            </span>
            <h2
              id="report-budget-heading"
              className="font-serif-display text-2xl font-semibold text-[#1E241E]"
            >
              Verified Budget Ledger
            </h2>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 font-mono text-[12px] font-semibold px-3 py-1 rounded-full border ${
              exactMatch
                ? "bg-[#D9E4DD] text-[#3A5F4D] border-[#3A5F4D]/30"
                : "bg-[#EFE2C4] text-[#AE8228] border-[#AE8228]/35"
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
            <span>
              {exactMatch ? "✓ 100% Exact Match" : "Check Cap Parity"}
            </span>
          </span>
        </div>

        {/* Horizontal Stacked Allocation Bar + Legend */}
        <div className="ed-paper rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between text-[12px] font-mono text-[#4F574E]">
            <span>Category Share Distribution (Hamilton Largest-Remainder)</span>
            <span className="font-bold text-[#1E241E]">100% Allocated</span>
          </div>

          <div
            className="h-5 w-full rounded-full overflow-hidden flex border border-[#CFC4B0]"
            role="img"
            aria-label="Budget allocation stacked bar"
          >
            {budgetParity.categoryShares.map((cat, idx) => (
              <div
                key={cat.category}
                style={{
                  width: `${cat.sharePct}%`,
                  backgroundColor:
                    EDITORIAL_BAR_COLORS[idx % EDITORIAL_BAR_COLORS.length],
                }}
                title={`${cat.category}: ${cat.sharePct}%`}
                className="h-full border-r border-[#F7F2E8]/40 last:border-r-0"
              />
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5">
            {budgetParity.categoryShares.map((cat, idx) => (
              <div
                key={cat.category}
                className="inline-flex items-center gap-2 text-[12.5px] px-2.5 py-1 rounded-lg bg-[#EFE8DC]/75 border border-[#CFC4B0] shrink-0 whitespace-nowrap"
              >
                <span
                  style={{
                    backgroundColor:
                      EDITORIAL_BAR_COLORS[idx % EDITORIAL_BAR_COLORS.length],
                  }}
                  className="w-2.5 h-2.5 rounded-xs shrink-0"
                />
                <span className="font-semibold text-[#1E241E]">
                  {cat.category}
                </span>
                <span className="font-mono text-[#4F574E] tabular-nums">
                  {cat.sharePct}%
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Financial Ledger Table */}
        <div className="ed-paper rounded-2xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-[#E5DCCB]/75 border-b border-[#CFC4B0] font-mono text-[11px] uppercase tracking-[0.12em] text-[#4F574E]">
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Line Item &amp; Basis</th>
                  <th className="py-3 px-4">Share</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4 text-right">Estimated Cost</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#CFC4B0]/70 text-[14px]">
                {plan.budget.map((row) => {
                  const sharePct = budgetParity.lineShares[row.id] ?? 0;
                  return (
                    <tr key={row.id} className="hover:bg-[#EFE8DC]/40 break-inside-avoid print-avoid-break">
                      <td className="py-3 px-4 font-semibold text-[#1E241E] whitespace-nowrap">
                        {row.category}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-[#1E241E]">
                          {row.item}
                        </div>
                        <div className="text-[12.5px] text-[#4F574E]">
                          {row.basis}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-mono text-[13px] tabular-nums text-[#4F574E]">
                        {sharePct}%
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <span
                          className={`font-mono text-[11px] font-semibold px-2 py-0.5 rounded border ${
                            row.priority === "must-have"
                              ? "bg-[#D8E3DA] text-[#264638] border-[#264638]/25"
                              : "bg-[#EFE8DC] text-[#4F574E] border-[#CFC4B0]"
                          }`}
                        >
                          {row.priority}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right font-mono font-bold tabular-nums text-[#1E241E] whitespace-nowrap">
                        {formatCurrency(row.estimatedCost, activeInput.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot className="bg-[#E5DCCB]/65 border-t border-[#CFC4B0] font-mono text-[14px] tabular-nums">
                <tr>
                  <td colSpan={4} className="py-3.5 px-4 font-bold text-[#1E241E]">
                    Total Allocated (Hard Cap:{" "}
                    {formatCurrency(activeInput.budget, activeInput.currency)})
                  </td>
                  <td className="py-3.5 px-4 text-right font-bold text-[#264638]">
                    {formatCurrency(
                      plan.totalBudgetAllocated,
                      activeInput.currency
                    )}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </section>

      {/* 03 · Editorial Audit & Inspection Report + 04 · Compact Checklist Snapshot */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 03 · Audit Inspection Sheet (7 cols) */}
        <section
          className="lg:col-span-7 ed-paper rounded-2xl p-5 sm:p-6 space-y-4"
          aria-labelledby="report-audit-heading"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-dashed border-[#CFC4B0] pb-4">
            <div className="flex items-center gap-3">
              <AgentAvatar agent="advocate" mood="proud" size="md" />
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#AE8228] font-semibold">
                  Section 03 · Audit &amp; Inspection
                </div>
                <h2
                  id="report-audit-heading"
                  className="font-serif-display text-xl font-semibold text-[#1E241E]"
                >
                  Vikram&apos;s Inspection Sheet
                </h2>
              </div>
            </div>

            <div className="text-right font-mono">
              <div className="text-[11px] text-[#4F574E]">CONFIDENCE</div>
              <div className="text-lg font-bold text-[#3A5F4D] tabular-nums">
                {finalAudit.finalScore} / 100
              </div>
            </div>
          </div>

          {finalAudit.breakdown && finalAudit.breakdown.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
              {finalAudit.breakdown.map((p) => (
                <div
                  key={p.key}
                  className="rounded-xl bg-[#EFE8DC]/75 border border-[#CFC4B0] p-2.5"
                >
                  <div className="text-[11px] font-semibold text-[#4F574E] truncate">
                    {p.label}
                  </div>
                  <div className="font-mono text-[15px] font-bold text-[#1E241E] tabular-nums mt-0.5">
                    {p.score}/100
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="space-y-2.5">
            {issues.map((issue) => {
              const res = resolutions.find((r) => r.issueId === issue.id);
              const isCritical = issue.severity === "critical";
              const isResolved = !res || res.status === "RESOLVED";

              return (
                <div
                  key={issue.id}
                  className="rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/50 p-3.5 space-y-1.5 break-inside-avoid print-avoid-break"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                    <div className="flex items-center gap-1.5">
                      <span className="font-bold text-[#1E241E]">
                        {issue.id}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded font-bold uppercase ${
                          isCritical
                            ? "bg-[#F2D6D3] text-[#9E332B]"
                            : "bg-[#EFE2C4] text-[#AE8228]"
                        }`}
                      >
                        {isCritical ? "CRITICAL" : "ADVISORY"}
                      </span>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1 font-bold ${
                        isResolved ? "text-[#3A5F4D]" : "text-[#AE8228]"
                      }`}
                    >
                      {isResolved ? (
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {res?.status ?? "RESOLVED"}
                    </span>
                  </div>

                  <p className="text-[13.5px] font-semibold text-[#1E241E]">
                    {issue.issue}
                  </p>
                  <p className="text-[12.5px] text-[#4F574E]">
                    <strong className="text-[#3A5F4D]">Resolution:</strong>{" "}
                    {res?.actionTaken ?? issue.fixInstruction}
                  </p>
                </div>
              );
            })}
          </div>
        </section>

        {/* 04 · Compact Checklist Snapshot (5 cols) */}
        <section
          className="lg:col-span-5 ed-ticket rounded-2xl p-5 sm:p-6 space-y-4"
          aria-labelledby="report-checklist-heading"
        >
          <div className="flex items-center justify-between gap-2 border-b border-dashed border-[#CFC4B0] pb-3.5">
            <div>
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#3A5F4D] font-semibold">
                Section 04 · Readiness
              </div>
              <h2
                id="report-checklist-heading"
                className="font-serif-display text-xl font-semibold text-[#1E241E]"
              >
                Checklist Snapshot
              </h2>
            </div>
            <span className="font-mono text-[13px] font-bold px-2.5 py-1 rounded-full bg-[#D9E4DD] text-[#3A5F4D] tabular-nums">
              {doneCount}/{totalTasks}
            </span>
          </div>

          <ul className="space-y-2">
            {combinedChecklist.slice(0, 7).map((item) => {
              const checked = Boolean(checkedIds[item.id]);
              return (
                <li
                  key={item.id}
                  className="flex items-start gap-2.5 text-[13.5px] py-1.5 border-b border-dashed border-[#CFC4B0]/60 last:border-b-0"
                >
                  <span
                    className={`mt-0.5 w-4 h-4 rounded-sm border shrink-0 flex items-center justify-center ${
                      checked
                        ? "bg-[#3A5F4D] border-[#3A5F4D] text-[#F7F2E8]"
                        : "border-[#4F574E]/60"
                    }`}
                  >
                    {checked && <Check className="w-3 h-3" aria-hidden="true" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <span
                      className={
                        checked
                          ? "line-through text-[#4F574E]"
                          : "text-[#1E241E] font-medium"
                      }
                    >
                      {item.task}
                    </span>
                    <div className="font-mono text-[11px] text-[#4F574E] mt-0.5">
                      {item.dueDate} · {item.owner}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>

          {combinedChecklist.length > 7 && (
            <div className="text-[12px] font-mono text-[#4F574E]">
              +{combinedChecklist.length - 7} more task slip(s)
            </div>
          )}

          <div className="pt-2 no-print">
            <Link
              href="/checklist"
              className="ed-press w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC] hover:bg-[#E5DCCB] text-[13px] font-semibold text-[#1E241E]"
            >
              <span>Manage All Task Slips</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
