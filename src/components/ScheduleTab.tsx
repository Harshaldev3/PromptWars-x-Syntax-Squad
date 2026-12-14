"use client";

import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowRight,
  CheckCircle2,
  Clock,
  Coffee,
  Flag,
  GitBranch,
  Layers,
  List,
  Shield,
  Wrench,
} from "lucide-react";
import { computeSlotDurationMinutes } from "@/lib/export";
import type { AuditIssue, ScheduleItem } from "@/lib/types";
import { formatDisplayTime12h } from "@/lib/validator";

interface ScheduleTabProps {
  schedule: ScheduleItem[];
  remainingDeterministicIssues: AuditIssue[];
}

const CATEGORY_META: Record<
  ScheduleItem["category"],
  {
    label: string;
    roleGroup: "OPS / PREP" | "ACTIVE PROGRAM";
    isSupportSlot: boolean;
    accentHex: string;
    accentBorder: string;
    badgeClass: string;
    Icon: typeof Wrench;
  }
> = {
  setup: {
    label: "SETUP",
    roleGroup: "OPS / PREP",
    isSupportSlot: true,
    accentHex: "#22D3EE",
    accentBorder: "border-l-[#22D3EE]",
    badgeClass: "bg-cyan-400/12 text-[#22D3EE] border-cyan-400/35",
    Icon: Wrench,
  },
  main: {
    label: "MAIN",
    roleGroup: "ACTIVE PROGRAM",
    isSupportSlot: false,
    accentHex: "#34D399",
    accentBorder: "border-l-[#34D399]",
    badgeClass: "bg-emerald-400/15 text-[#34D399] border-emerald-400/40",
    Icon: Flag,
  },
  break: {
    label: "MEAL / BREAK",
    roleGroup: "ACTIVE PROGRAM",
    isSupportSlot: false,
    accentHex: "#FBBF24",
    accentBorder: "border-l-amber-400",
    badgeClass: "bg-amber-400/15 text-amber-300 border-amber-400/40",
    Icon: Coffee,
  },
  buffer: {
    label: "BUFFER",
    roleGroup: "OPS / PREP",
    isSupportSlot: true,
    accentHex: "#A78BFA",
    accentBorder: "border-l-violet-400",
    badgeClass: "bg-violet-400/12 text-violet-300 border-violet-400/35",
    Icon: Shield,
  },
  teardown: {
    label: "TEARDOWN",
    roleGroup: "OPS / PREP",
    isSupportSlot: true,
    accentHex: "#FB7185",
    accentBorder: "border-l-[#FB7185]",
    badgeClass: "bg-rose-500/15 text-[#FB7185] border-rose-400/40",
    Icon: Layers,
  },
};

export function ScheduleTab({
  schedule,
  remainingDeterministicIssues,
}: ScheduleTabProps) {
  const [viewMode, setViewMode] = useState<"flowchart" | "list">("flowchart");
  const [selectedId, setSelectedId] = useState<string | null>(
    schedule[0]?.id ?? null
  );

  const scheduleIssues = remainingDeterministicIssues.filter(
    (issue) => issue.area === "schedule"
  );
  const zeroOverlaps = scheduleIssues.length === 0;

  return (
    <div className="space-y-5">
      {/* Controls, Visual Legend & Verification Pill */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3 text-[15px] text-[#CBD5E1]">
          <span className="inline-flex items-center gap-2">
            <Clock className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
            <span className="font-mono tabular-nums font-bold text-white">
              {schedule.length}
            </span>
            <span>5-min snapped slots</span>
          </span>
          <span className="hidden sm:inline text-white/20">|</span>
          <span className="inline-flex items-center gap-2 text-xs font-mono">
            <span className="inline-block w-3 h-3 rounded-sm bg-emerald-400/30 border border-emerald-400" />
            <span>Active Program</span>
            <span className="inline-block w-3 h-3 rounded-sm bg-violet-400/20 border border-dashed border-violet-400 ml-1" />
            <span>Setup / Buffer / Teardown</span>
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 no-print">
          <div
            className="inline-flex p-1 rounded-lg bg-[#070816]/75 border border-white/15"
            role="group"
            aria-label="Schedule View Toggle"
          >
            <button
              type="button"
              onClick={() => setViewMode("flowchart")}
              className={`tp-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[13px] font-semibold cursor-pointer ${
                viewMode === "flowchart"
                  ? "bg-gradient-to-r from-[#00E5FF] to-[#34D399] text-[#070816]"
                  : "text-[#CBD5E1] hover:text-white"
              }`}
            >
              <GitBranch className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Flowchart</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode("list")}
              className={`tp-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-[13px] font-semibold cursor-pointer ${
                viewMode === "list"
                  ? "bg-gradient-to-r from-[#00E5FF] to-[#34D399] text-[#070816]"
                  : "text-[#CBD5E1] hover:text-white"
              }`}
            >
              <List className="w-3.5 h-3.5" aria-hidden="true" />
              <span>List</span>
            </button>
          </div>

          <span
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[13px] font-mono font-semibold ${
              zeroOverlaps
                ? "bg-emerald-400/12 border-emerald-400/35 text-[#34D399]"
                : "bg-rose-500/15 border-rose-400/40 text-[#FB7185]"
            }`}
          >
            {zeroOverlaps ? (
              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
            ) : (
              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
            )}
            <span>
              {zeroOverlaps
                ? "0 Overlaps · 5m Grid"
                : `${scheduleIssues.length} Schedule Flag(s)`}
            </span>
          </span>
        </div>
      </div>

      {viewMode === "flowchart" ? (
        /* Interactive Visual Flowchart */
        <div className="grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-6 relative">
          {schedule.map((slot, idx) => {
            const meta = CATEGORY_META[slot.category];
            const Icon = meta.Icon;
            const mins = computeSlotDurationMinutes(slot.startTime, slot.endTime);
            const stepNum = String(idx + 1).padStart(2, "0");
            const isSelected = selectedId === slot.id;
            const hasNext = idx < schedule.length - 1;
            const isLeftCol = idx % 2 === 0;

            return (
              <div
                key={slot.id}
                style={{ "--row-index": idx } as React.CSSProperties}
                className="tp-stagger-row relative flex flex-col"
              >
                <button
                  type="button"
                  onClick={() =>
                    setSelectedId((prev) => (prev === slot.id ? null : slot.id))
                  }
                  aria-expanded={isSelected}
                  className={`tp-press w-full text-left rounded-2xl p-4 sm:p-5 border transition-all cursor-pointer relative overflow-hidden ${
                    meta.isSupportSlot
                      ? "bg-[#0D1024]/65 border-dashed"
                      : "tp-glass-nested border-solid"
                  } ${
                    isSelected
                      ? "border-[#22D3EE] bg-[#161B38]/90 shadow-[0_0_26px_rgba(34,211,238,0.22)]"
                      : meta.isSupportSlot
                      ? "border-white/25 hover:-translate-y-0.5 hover:border-violet-400/50"
                      : "border-emerald-400/25 hover:-translate-y-0.5 hover:border-cyan-400/50"
                  }`}
                >
                  {/* Glowing Gradient Top Edge */}
                  <div
                    style={{
                      background: `linear-gradient(90deg, ${meta.accentHex}, transparent)`,
                    }}
                    className="absolute inset-x-0 top-0 h-[2.5px]"
                    aria-hidden="true"
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono tabular-nums text-[13px] font-bold px-2.5 py-0.5 rounded-md bg-white/10 text-white border border-white/15">
                        {stepNum}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-mono font-bold uppercase tracking-wider px-2.5 py-0.5 rounded border ${meta.badgeClass}`}
                      >
                        <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                        {meta.label}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 font-mono tabular-nums">
                      <span className="text-[14px] font-bold text-white">
                        {formatDisplayTime12h(slot.startTime)} –{" "}
                        {formatDisplayTime12h(slot.endTime)}
                      </span>
                      <span className="text-[13px] font-semibold px-2 py-0.5 rounded bg-[#070816]/80 border border-white/15 text-[#22D3EE]">
                        {mins !== null ? `${mins}m` : "—"}
                      </span>
                    </div>
                  </div>

                  <h3 className="mt-3 text-lg font-bold text-white leading-snug">
                    {slot.title}
                  </h3>

                  <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[13px] font-semibold px-3 py-1 rounded-full bg-white/10 border border-white/15 text-white">
                      {slot.owner}
                    </span>
                    <span className="text-[13px] font-semibold text-[#22D3EE]">
                      {isSelected ? "Hide notes ↑" : "Inspect flow ↓"}
                    </span>
                  </div>

                  {isSelected && slot.notes && (
                    <div className="mt-3 pt-3 border-t border-white/15 text-[15px] text-[#CBD5E1] leading-relaxed">
                      {slot.notes}
                    </div>
                  )}
                </button>

                {hasNext && (
                  <>
                    {isLeftCol && (
                      <div
                        className="hidden md:flex items-center justify-center absolute -right-8 top-1/2 -translate-y-1/2 w-8 pointer-events-none"
                        aria-hidden="true"
                      >
                        <svg width="32" height="16" viewBox="0 0 32 16" fill="none">
                          <path
                            d="M2 8H26"
                            stroke={isSelected ? "#00E5FF" : meta.accentHex}
                            strokeWidth={isSelected ? "2.8" : "2"}
                            strokeLinecap="round"
                            className="tp-flow-dash"
                          />
                          <path
                            d="M22 3.5L27.5 8L22 12.5"
                            stroke={isSelected ? "#00E5FF" : meta.accentHex}
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    )}

                    <div
                      className={`flex items-center justify-center pt-2 ${
                        isLeftCol ? "md:hidden" : "md:flex"
                      }`}
                      aria-hidden="true"
                    >
                      <div
                        className={`inline-flex items-center gap-1 text-xs font-mono font-bold px-2 py-0.5 rounded-full border ${
                          isSelected
                            ? "border-[#00E5FF] text-[#00E5FF] bg-cyan-400/15 shadow-[0_0_12px_rgba(0,229,255,0.4)]"
                            : "border-white/15 text-[#CBD5E1] bg-white/5"
                        }`}
                      >
                        {isLeftCol ? (
                          <ArrowDown className="w-3.5 h-3.5" />
                        ) : (
                          <>
                            <ArrowRight className="w-3.5 h-3.5 hidden md:inline" />
                            <ArrowDown className="w-3.5 h-3.5 md:hidden" />
                          </>
                        )}
                        <span>Next</span>
                      </div>
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        /* Classic Clean List View */
        <div className="space-y-3">
          {schedule.map((slot, idx) => {
            const meta = CATEGORY_META[slot.category];
            const Icon = meta.Icon;
            const mins = computeSlotDurationMinutes(slot.startTime, slot.endTime);

            return (
              <div
                key={slot.id}
                style={{ "--row-index": idx } as React.CSSProperties}
                className={`tp-stagger-row border-l-4 ${meta.accentBorder} rounded-xl p-4 sm:p-5 flex flex-col md:flex-row md:items-start gap-4 transition-colors ${
                  meta.isSupportSlot
                    ? "bg-[#0D1024]/65 border border-dashed border-white/20"
                    : "tp-glass-nested hover:border-cyan-400/40"
                }`}
              >
                <div className="md:w-52 shrink-0 flex md:flex-col items-center md:items-start gap-2.5 md:gap-1.5">
                  <span className="font-mono tabular-nums text-[15px] font-bold text-white">
                    {formatDisplayTime12h(slot.startTime)} –{" "}
                    {formatDisplayTime12h(slot.endTime)}
                  </span>
                  <span className="text-[13px] font-mono font-semibold tabular-nums px-2.5 py-0.5 rounded bg-[#070816]/75 border border-white/15 text-[#22D3EE]">
                    {mins !== null ? `${mins} min` : "—"} · {meta.roleGroup}
                  </span>
                </div>

                <div className="flex-1 min-w-0 space-y-1">
                  <h3 className="text-lg font-bold text-white leading-snug">
                    {slot.title}
                  </h3>
                  {slot.notes && (
                    <p className="text-[15px] text-[#CBD5E1] leading-relaxed">
                      {slot.notes}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0 md:justify-end">
                  <span
                    className={`inline-flex items-center gap-1.5 text-[13px] font-mono uppercase tracking-wider font-semibold px-2.5 py-1 rounded border ${meta.badgeClass}`}
                  >
                    <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    {meta.label}
                  </span>
                  <span className="text-[13px] font-semibold px-3 py-1 rounded-full bg-white/10 border border-white/15 text-white">
                    {slot.owner}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
