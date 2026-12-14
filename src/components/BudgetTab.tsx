"use client";

import { useState } from "react";
import { AlertTriangle, CheckCircle2, Info } from "lucide-react";
import { formatCurrency } from "@/lib/export";
import type {
  AuditIssue,
  BudgetItem,
  BudgetParitySummary,
  EventInput,
} from "@/lib/types";
import {
  findContingencyReserveItem,
  verifyExactBudgetParity,
} from "@/lib/validator";

interface BudgetTabProps {
  input: EventInput;
  budget: BudgetItem[];
  totalBudgetAllocated: number;
  budgetParity?: BudgetParitySummary;
  remainingDeterministicIssues: AuditIssue[];
}

const SLICE_PALETTE = [
  { hex: "#00E5FF", bgClass: "bg-[#00E5FF]" },
  { hex: "#00FFA3", bgClass: "bg-[#00FFA3]" },
  { hex: "#8B5CF6", bgClass: "bg-[#8B5CF6]" },
  { hex: "#FF2E93", bgClass: "bg-[#FF2E93]" },
  { hex: "#FBBF24", bgClass: "bg-amber-400" },
  { hex: "#38BDF8", bgClass: "bg-sky-400" },
  { hex: "#FB7185", bgClass: "bg-[#FB7185]" },
];

export function BudgetTab({
  input,
  budget,
  totalBudgetAllocated,
  budgetParity,
  remainingDeterministicIssues,
}: BudgetTabProps) {
  const [hoveredCategory, setHoveredCategory] = useState<string | null>(null);

  const parity = budgetParity ?? verifyExactBudgetParity(input, budget);

  const budgetOverflowIssues = remainingDeterministicIssues.filter(
    (i) => i.area === "budget" && i.severity === "critical"
  );
  const exactMatchVerified =
    parity.exactCapMatch &&
    parity.exactPercentParity &&
    budgetOverflowIssues.length === 0;
  const underBudget =
    totalBudgetAllocated <= input.budget && budgetOverflowIssues.length === 0;
  const remaining = input.budget - totalBudgetAllocated;
  const reserveItem = findContingencyReserveItem(budget);

  const maxLineCost = Math.max(...budget.map((b) => b.estimatedCost), 1);

  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const totalForChart = Math.max(totalBudgetAllocated, 1);

  const donutSegments = parity.categoryShares.reduce<
    Array<{
      category: string;
      amount: number;
      pct: number;
      dashLength: number;
      offset: number;
      color: (typeof SLICE_PALETTE)[number];
    }>
  >((acc, catShare, idx) => {
    const prevOffset =
      idx === 0 ? 0 : acc[idx - 1].offset + acc[idx - 1].dashLength;
    const fraction = catShare.amount / totalForChart;
    const dashLength = fraction * circumference;
    acc.push({
      category: catShare.category,
      amount: catShare.amount,
      pct: catShare.sharePct,
      dashLength,
      offset: prevOffset,
      color: SLICE_PALETTE[idx % SLICE_PALETTE.length],
    });
    return acc;
  }, []);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="text-[15px] text-[#CBD5E1]">
            <span className="font-mono tabular-nums font-bold text-white">
              {budget.length}
            </span>{" "}
            verified line items · Hover a category to inspect share
          </div>
          <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border border-white/15 bg-white/5 text-[13px] font-medium text-[#CBD5E1]">
            <Info className="w-3.5 h-3.5 text-[#22D3EE]" aria-hidden="true" />
            <span>
              AI-Estimated Allocations · Verify against local vendor quotes
            </span>
          </span>
        </div>

        <span
          className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-[13px] font-mono font-semibold ${
            exactMatchVerified
              ? "bg-emerald-400/12 border-emerald-400/35 text-[#34D399]"
              : underBudget
              ? "bg-cyan-400/12 border-cyan-400/35 text-[#22D3EE]"
              : "bg-rose-500/15 border-rose-400/40 text-[#FB7185]"
          }`}
        >
          {exactMatchVerified || underBudget ? (
            <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
          ) : (
            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
          )}
          <span>
            {exactMatchVerified
              ? "✓ 100% Exact Match"
              : underBudget
              ? "Under Budget Verified"
              : "Budget Check Required"}
          </span>
        </span>
      </div>

      {/* Explicit Budget Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <div className="tp-glass-nested rounded-xl px-4 py-3">
          <div className="text-[13px] font-medium text-[#CBD5E1]">
            Allocated Total
          </div>
          <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-white">
            {formatCurrency(totalBudgetAllocated, input.currency)}
          </div>
        </div>

        <div className="tp-glass-nested rounded-xl px-4 py-3">
          <div className="text-[13px] font-medium text-[#CBD5E1]">
            Protected Emergency Reserve
          </div>
          <div className="mt-1 text-xl font-extrabold font-mono tabular-nums text-[#34D399]">
            {reserveItem
              ? formatCurrency(reserveItem.estimatedCost, input.currency)
              : formatCurrency(0, input.currency)}
          </div>
        </div>

        <div className="tp-glass-nested rounded-xl px-4 py-3">
          <div className="text-[13px] font-medium text-[#CBD5E1]">
            Remaining Unallocated
          </div>
          <div
            className={`mt-1 text-xl font-extrabold font-mono tabular-nums ${
              remaining >= 0 ? "text-[#22D3EE]" : "text-[#FB7185]"
            }`}
          >
            {formatCurrency(remaining, input.currency)}
          </div>
        </div>
      </div>

      {/* Neon SVG Donut Chart + Interactive Category Legend */}
      <div className="tp-glass-nested rounded-2xl p-5 sm:p-6 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
        <div className="md:col-span-4 flex items-center justify-center">
          <div className="relative w-44 h-44">
            <svg
              viewBox="0 0 170 170"
              className="w-44 h-44 -rotate-90"
              role="img"
              aria-label="Budget distribution donut chart"
            >
              <circle
                cx="85"
                cy="85"
                r={radius}
                fill="none"
                stroke="rgba(255,255,255,0.1)"
                strokeWidth="24"
              />
              {donutSegments.map((seg) => {
                const isDimmed =
                  hoveredCategory !== null && hoveredCategory !== seg.category;
                return (
                  <circle
                    key={seg.category}
                    cx="85"
                    cy="85"
                    r={radius}
                    fill="none"
                    stroke={seg.color.hex}
                    strokeWidth={hoveredCategory === seg.category ? 28 : 24}
                    strokeDasharray={`${seg.dashLength} ${circumference}`}
                    strokeDashoffset={-seg.offset}
                    opacity={isDimmed ? 0.35 : 1}
                    onMouseEnter={() => setHoveredCategory(seg.category)}
                    onMouseLeave={() => setHoveredCategory(null)}
                    className="transition-all duration-150 cursor-pointer"
                  />
                );
              })}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none px-4">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
                100% Share
              </span>
              <span className="text-base font-mono tabular-nums font-bold text-white mt-0.5">
                {formatCurrency(totalBudgetAllocated, input.currency)}
              </span>
            </div>
          </div>
        </div>

        <div className="md:col-span-8 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-mono uppercase tracking-wider font-bold text-[#CBD5E1]">
              Category Share (Largest-Remainder Exact 100%)
            </h3>
            <span className="text-xs font-mono font-bold text-[#34D399]">
              Sum: {donutSegments.reduce((s, seg) => s + seg.pct, 0)}%
            </span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            {donutSegments.map((seg) => {
              const isHighlighted = hoveredCategory === seg.category;
              return (
                <button
                  key={seg.category}
                  type="button"
                  onMouseEnter={() => setHoveredCategory(seg.category)}
                  onMouseLeave={() => setHoveredCategory(null)}
                  onFocus={() => setHoveredCategory(seg.category)}
                  onBlur={() => setHoveredCategory(null)}
                  className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl border text-left transition-colors cursor-pointer ${
                    isHighlighted
                      ? "border-cyan-400/50 bg-white/10"
                      : "border-white/15 bg-[#070816]/60 hover:bg-white/5"
                  }`}
                >
                  <span className="inline-flex items-center gap-2 min-w-0">
                    <span
                      className={`w-3 h-3 rounded-sm shrink-0 ${seg.color.bgClass}`}
                      aria-hidden="true"
                    />
                    <span className="text-[14px] font-semibold text-white truncate">
                      {seg.category}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-[14px] font-bold text-white shrink-0">
                    {formatCurrency(seg.amount, input.currency)}{" "}
                    <span className="text-[#CBD5E1] font-normal">
                      ({seg.pct}%)
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Itemized Financial Table */}
      <div className="tp-glass-nested rounded-2xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/15 bg-white/5 text-xs font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
                <th className="py-3.5 px-4">Category</th>
                <th className="py-3.5 px-4">Item &amp; Unit Basis</th>
                <th className="py-3.5 px-4">Allocation</th>
                <th className="py-3.5 px-4">Priority</th>
                <th className="py-3.5 px-4 text-right">Estimated Cost</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/10 text-[15px]">
              {budget.map((row, idx) => {
                const isRowActive =
                  hoveredCategory === null || hoveredCategory === row.category;
                const barWidth = Math.max(
                  4,
                  Math.round((row.estimatedCost / maxLineCost) * 100)
                );
                const sharePct = parity.lineShares[row.id] ?? 0;

                return (
                  <tr
                    key={row.id}
                    style={{ "--row-index": idx } as React.CSSProperties}
                    className={`tp-stagger-row transition-opacity ${
                      isRowActive
                        ? "opacity-100 hover:bg-white/5"
                        : "opacity-35"
                    }`}
                  >
                    <td className="py-3.5 px-4 font-semibold text-white whitespace-nowrap">
                      {row.category}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-semibold text-white">{row.item}</div>
                      <div className="text-[14px] text-[#CBD5E1]">
                        {row.basis}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 w-40">
                      <div className="h-2 w-full rounded-full bg-[#070816]/80 overflow-hidden">
                        <div
                          style={{ width: `${barWidth}%` }}
                          className="h-full bg-gradient-to-r from-[#00E5FF] to-[#00FFA3] rounded-full"
                        />
                      </div>
                      <div className="text-[13px] font-mono font-semibold tabular-nums text-[#CBD5E1] mt-1">
                        {sharePct}% share
                      </div>
                    </td>
                    <td className="py-3.5 px-4 whitespace-nowrap">
                      <span
                        className={`inline-block text-[13px] font-mono font-semibold px-2.5 py-0.5 rounded border ${
                          row.priority === "must-have"
                            ? "bg-cyan-400/12 text-[#22D3EE] border-cyan-400/35"
                            : "bg-white/10 text-[#CBD5E1] border-white/15"
                        }`}
                      >
                        {row.priority}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-white whitespace-nowrap">
                      {formatCurrency(row.estimatedCost, input.currency)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="border-t border-white/25 bg-white/5 font-mono tabular-nums text-[15px]">
              <tr>
                <td colSpan={4} className="py-3.5 px-4 font-bold text-white">
                  Total Allocated (Hard Cap:{" "}
                  {formatCurrency(input.budget, input.currency)})
                </td>
                <td
                  className={`py-3.5 px-4 text-right font-bold ${
                    exactMatchVerified || underBudget
                      ? "text-[#34D399]"
                      : "text-[#FB7185]"
                  }`}
                >
                  {formatCurrency(totalBudgetAllocated, input.currency)}
                </td>
              </tr>
              <tr>
                <td colSpan={4} className="pb-3.5 px-4 text-[14px] text-[#CBD5E1]">
                  {remaining === 0
                    ? "Exact Cap Parity (100% Reconciled)"
                    : remaining > 0
                    ? "Remaining Unallocated Headroom"
                    : "Cap Overflow"}
                </td>
                <td
                  className={`pb-3.5 px-4 text-right text-[14px] font-bold ${
                    remaining >= 0 ? "text-[#34D399]" : "text-[#FB7185]"
                  }`}
                >
                  {remaining > 0 ? "+" : ""}
                  {formatCurrency(remaining, input.currency)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
}
