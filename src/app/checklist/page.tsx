"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  ListChecks,
  Plus,
  Trash2,
  UserCheck,
} from "lucide-react";
import { useEventKit } from "@/context/EventKitContext";
import { findLinkedBudgetItem, formatCurrency } from "@/lib/export";
import type { ChecklistItem } from "@/lib/types";

type PhaseFilter = "all" | "before-event" | "setup" | "during-event";

const PHASE_FILTER_TABS: Array<{ id: PhaseFilter; label: string }> = [
  { id: "all", label: "All" },
  { id: "before-event", label: "Before Event" },
  { id: "setup", label: "Setup" },
  { id: "during-event", label: "During Event" },
];

const PHASE_GROUPS: Array<{
  key: ChecklistItem["phase"];
  label: string;
  filterGroup: Exclude<PhaseFilter, "all">;
}> = [
  {
    key: "weeks-before",
    label: "Before Event · Weeks Prior",
    filterGroup: "before-event",
  },
  {
    key: "week-of",
    label: "Before Event · Week Of",
    filterGroup: "before-event",
  },
  {
    key: "day-before",
    label: "Setup · Day Before",
    filterGroup: "setup",
  },
  {
    key: "event-day",
    label: "During Event · Event Day",
    filterGroup: "during-event",
  },
];

const PRIORITY_STYLES: Record<
  ChecklistItem["priority"],
  { label: string; badgeClass: string }
> = {
  critical: {
    label: "Critical",
    badgeClass: "bg-[#F2D6D3] text-[#9E332B] border-[#9E332B]/30",
  },
  high: {
    label: "High",
    badgeClass: "bg-[#EFE2C4] text-[#AE8228] border-[#AE8228]/35",
  },
  normal: {
    label: "Normal",
    badgeClass: "bg-[#E5DCCB] text-[#4F574E] border-[#CFC4B0]",
  },
};

function matchesFilter(
  phase: ChecklistItem["phase"],
  filter: PhaseFilter
): boolean {
  if (filter === "all") return true;
  if (filter === "before-event") {
    return phase === "weeks-before" || phase === "week-of";
  }
  if (filter === "setup") return phase === "day-before";
  return phase === "event-day";
}

export default function ChecklistPage() {
  const {
    activeInput,
    finalPlan,
    toggleChecklistItem,
    addCustomTask,
    removeCustomTask,
  } = useEventKit();

  const [phaseFilter, setPhaseFilter] = useState<PhaseFilter>("all");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPhase, setNewTaskPhase] =
    useState<ChecklistItem["phase"]>("week-of");
  const [newTaskDue, setNewTaskDue] = useState("");

  const combinedTasks = useMemo(
    () => [...finalPlan.plan.checklist, ...finalPlan.customTasks],
    [finalPlan.plan.checklist, finalPlan.customTasks]
  );

  const totalCount = combinedTasks.length;
  const doneCount = combinedTasks.filter((t) =>
    Boolean(finalPlan.checkedIds[t.id])
  ).length;
  const progressPct =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const filteredTasks = combinedTasks.filter((t) =>
    matchesFilter(t.phase, phaseFilter)
  );

  // Breakdown by Phase Group
  const phaseSummary = useMemo(() => {
    const groups: Array<{ id: Exclude<PhaseFilter, "all">; label: string }> = [
      { id: "before-event", label: "Before Event" },
      { id: "setup", label: "Setup" },
      { id: "during-event", label: "During Event" },
    ];
    return groups.map((g) => {
      const items = combinedTasks.filter((t) => matchesFilter(t.phase, g.id));
      const done = items.filter((t) =>
        Boolean(finalPlan.checkedIds[t.id])
      ).length;
      return {
        ...g,
        total: items.length,
        done,
        pct: items.length > 0 ? Math.round((done / items.length) * 100) : 0,
      };
    });
  }, [combinedTasks, finalPlan.checkedIds]);

  // Breakdown by Owner Role
  const ownerSummary = useMemo(() => {
    const map = new Map<string, { total: number; done: number }>();
    for (const item of combinedTasks) {
      const cur = map.get(item.owner) ?? { total: 0, done: 0 };
      cur.total += 1;
      if (finalPlan.checkedIds[item.id]) cur.done += 1;
      map.set(item.owner, cur);
    }
    return Array.from(map.entries()).map(([owner, stats]) => ({
      owner,
      ...stats,
    }));
  }, [combinedTasks, finalPlan.checkedIds]);

  const handleAddSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    addCustomTask(trimmed, newTaskPhase, newTaskDue || activeInput.date);
    setNewTaskTitle("");
    setNewTaskDue("");
  };

  let slipSeq = 0;

  return (
    <div className="space-y-8">
      {/* Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-dashed border-[#CFC4B0] pb-5">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#B4563F] font-semibold">
            04 · Operational Execution
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#1E241E] mt-1">
            Printed{" "}
            <em className="italic font-normal text-[#264638]">Task Slips</em>
          </h1>
          <p className="text-[15px] text-[#4F574E] mt-1">
            Actionable prep checklist for{" "}
            <strong className="text-[#1E241E]">{activeInput.eventType}</strong>.
            Progress stays active across studio pages during this session.
          </p>
        </div>

        <Link
          href="/report"
          className="ed-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#264638] hover:bg-[#1E392D] text-[#F7F2E8] text-[13px] font-semibold self-start md:self-auto"
        >
          <span>View Printable Kit</span>
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
        </Link>
      </header>

      {/* Asymmetric 2-Column Layout: 8-col Printed Slips + 4-col Summary Sidebar */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-7 items-start">
        {/* LEFT (8 cols): Filter Bar, Progress & Printed Task Slips */}
        <section className="xl:col-span-8 space-y-5">
          {/* Progress & Phase Filter Bar */}
          <div className="ed-paper rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span className="w-9 h-9 rounded-xl bg-[#D8E3DA] border border-[#264638]/25 text-[#264638] flex items-center justify-center">
                  <ListChecks className="w-5 h-5" aria-hidden="true" />
                </span>
                <div>
                  <div className="font-mono text-[14px] font-bold tabular-nums text-[#1E241E]">
                    {doneCount} / {totalCount} completed ({progressPct}%)
                  </div>
                  <div className="text-[12.5px] text-[#4F574E]">
                    Tap any slip to stamp it complete
                  </div>
                </div>
              </div>

              <div
                className="inline-flex flex-wrap p-1 rounded-xl bg-[#EFE8DC] border border-[#CFC4B0]"
                role="group"
                aria-label="Checklist Phase Filter"
              >
                {PHASE_FILTER_TABS.map((tab) => {
                  const active = phaseFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPhaseFilter(tab.id)}
                      className={`ed-press px-3 py-1.5 rounded-lg text-[12.5px] font-semibold cursor-pointer ${
                        active
                          ? "bg-[#264638] text-[#F7F2E8]"
                          : "text-[#4F574E] hover:text-[#1E241E]"
                      }`}
                    >
                      {tab.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-2.5 w-full rounded-full bg-[#E5DCCB] border border-[#CFC4B0] overflow-hidden">
              <div
                style={{ width: `${progressPct}%` }}
                className="h-full bg-[#3A5F4D] rounded-full transition-all duration-300"
              />
            </div>
          </div>

          {/* Printed Task Slips Grouped by Phase */}
          {filteredTasks.length === 0 ? (
            <div className="ed-paper rounded-2xl p-8 text-center text-[15px] text-[#4F574E]">
              No task slips match this phase filter. Add a custom slip below or
              switch to <strong>All</strong>.
            </div>
          ) : (
            <div className="space-y-6">
              {PHASE_GROUPS.map((group) => {
                const items = filteredTasks.filter(
                  (c) => c.phase === group.key
                );
                if (items.length === 0) return null;

                const groupDone = items.filter((i) =>
                  Boolean(finalPlan.checkedIds[i.id])
                ).length;

                return (
                  <div key={group.key} className="space-y-3">
                    <div className="flex items-center justify-between px-1">
                      <h2 className="font-mono text-[12px] font-bold uppercase tracking-[0.14em] text-[#264638]">
                        {group.label}
                      </h2>
                      <span className="font-mono text-[12px] text-[#4F574E] tabular-nums">
                        {groupDone}/{items.length} done
                      </span>
                    </div>

                    <div className="space-y-2.5">
                      {items.map((item) => {
                        const checked = Boolean(finalPlan.checkedIds[item.id]);
                        const slipNum = String(++slipSeq).padStart(2, "0");
                        const prio = PRIORITY_STYLES[item.priority];
                        const linkedBudget = findLinkedBudgetItem(
                          item.task,
                          finalPlan.plan.budget
                        );
                        const isCustom = item.id.startsWith("custom-");

                        return (
                          <div
                            key={item.id}
                            className={`ed-ticket ed-notch-left ed-notch-right rounded-xl flex items-stretch overflow-hidden transition-colors ${
                              checked
                                ? "bg-[#F7F2E8]/65 opacity-80"
                                : "hover:border-[#264638]/50"
                            }`}
                          >
                            {/* Perforated Left Serial Stub */}
                            <div className="w-20 sm:w-24 shrink-0 border-r border-dashed border-[#CFC4B0] bg-[#EFE8DC]/55 px-2.5 py-3.5 flex flex-col items-center justify-center text-center">
                              <span className="font-mono text-[10px] font-bold tracking-[0.12em] text-[#4F574E]">
                                TASK-{slipNum}
                              </span>
                              <span className="font-mono text-[10px] text-[#4F574E] tabular-nums mt-1">
                                {item.dueDate.slice(5)}
                              </span>
                            </div>

                            {/* Interactive Slip Body */}
                            <button
                              type="button"
                              role="checkbox"
                              aria-checked={checked}
                              onClick={() => toggleChecklistItem(item.id)}
                              className="ed-press flex-1 px-4 sm:px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-left cursor-pointer"
                            >
                              <div className="flex items-start gap-3.5 min-w-0">
                                {/* Tactile Ink Checkbox */}
                                <span
                                  className={`mt-0.5 w-5 h-5 rounded-md border-[1.5px] shrink-0 flex items-center justify-center transition-colors ${
                                    checked
                                      ? "bg-[#3A5F4D] border-[#3A5F4D] text-[#F7F2E8]"
                                      : "bg-[#F7F2E8] border-[#4F574E]/60 text-transparent"
                                  }`}
                                >
                                  <Check
                                    className="w-3.5 h-3.5 stroke-[2.6]"
                                    aria-hidden="true"
                                  />
                                </span>

                                <div className="min-w-0 space-y-1">
                                  <p
                                    className={`text-[15px] font-medium leading-snug ${
                                      checked
                                        ? "line-through text-[#4F574E]"
                                        : "text-[#1E241E]"
                                    }`}
                                  >
                                    {item.task}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-2 text-[12px]">
                                    <span className="font-mono text-[#4F574E]">
                                      Owner: <strong className="text-[#1E241E]">{item.owner}</strong>
                                    </span>
                                    {linkedBudget && (
                                      <span className="font-mono px-2 py-0.5 rounded bg-[#D9E4DD] text-[#3A5F4D] text-[11px] font-semibold">
                                        {linkedBudget.category} ·{" "}
                                        {formatCurrency(
                                          linkedBudget.estimatedCost,
                                          activeInput.currency
                                        )}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </div>

                              <span
                                className={`font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full border self-start sm:self-center shrink-0 ${prio.badgeClass}`}
                              >
                                {prio.label}
                              </span>
                            </button>

                            {isCustom && (
                              <button
                                type="button"
                                onClick={() => removeCustomTask(item.id)}
                                aria-label={`Remove custom task ${item.task}`}
                                className="ed-press px-3 border-l border-dashed border-[#CFC4B0] text-[#4F574E] hover:text-[#9E332B] hover:bg-[#F2D6D3]/35 cursor-pointer"
                              >
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              </button>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Inline Add Custom Task Slip Form */}
          <form
            onSubmit={handleAddSubmit}
            className="ed-paper rounded-2xl p-4 sm:p-5 border-dashed flex flex-col md:flex-row items-stretch md:items-center gap-3"
          >
            <input
              type="text"
              value={newTaskTitle}
              onChange={(e) => setNewTaskTitle(e.target.value)}
              placeholder="+ Write a custom task slip..."
              aria-label="Custom task title"
              className="flex-1 h-11 px-3.5 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[14.5px] text-[#1E241E] placeholder:text-[#4F574E]/65 focus:outline-none focus:border-[#264638] focus:bg-[#F7F2E8]"
            />

            <select
              aria-label="Custom task phase"
              value={newTaskPhase}
              onChange={(e) =>
                setNewTaskPhase(e.target.value as ChecklistItem["phase"])
              }
              className="h-11 px-3 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[13px] font-medium text-[#1E241E] focus:outline-none focus:border-[#264638]"
            >
              {PHASE_GROUPS.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>

            <input
              type="date"
              aria-label="Optional custom task due date"
              value={newTaskDue}
              onChange={(e) => setNewTaskDue(e.target.value)}
              className="h-11 px-3 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[13px] font-mono text-[#1E241E] focus:outline-none focus:border-[#264638]"
            />

            <button
              type="submit"
              className="ed-press inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-xl bg-[#264638] hover:bg-[#1E392D] text-[#F7F2E8] text-[13.5px] font-semibold cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>Add Slip</span>
            </button>
          </form>
        </section>

        {/* RIGHT (4 cols): Asymmetric Phase & Owner Role Summary Panel */}
        <aside className="xl:col-span-4 space-y-5 xl:sticky xl:top-6">
          <div className="ed-ticket rounded-2xl p-5 space-y-4">
            <div className="border-b border-dashed border-[#CFC4B0] pb-3">
              <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#4F574E]">
                Phase Breakdown
              </div>
              <h2 className="font-serif-display text-xl font-semibold text-[#1E241E]">
                Readiness by Window
              </h2>
            </div>

            <div className="space-y-3.5">
              {phaseSummary.map((phase) => (
                <div key={phase.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-[13px]">
                    <span className="font-semibold text-[#1E241E]">
                      {phase.label}
                    </span>
                    <span className="font-mono text-[12px] text-[#4F574E] tabular-nums">
                      {phase.done}/{phase.total} ({phase.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#E5DCCB] overflow-hidden">
                    <div
                      style={{ width: `${phase.pct}%` }}
                      className="h-full bg-[#264638] rounded-full transition-all duration-300"
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="ed-paper rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-dashed border-[#CFC4B0] pb-3">
              <div>
                <div className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#4F574E]">
                  Crew Assignments
                </div>
                <h2 className="font-serif-display text-xl font-semibold text-[#1E241E]">
                  Slips by Owner Role
                </h2>
              </div>
              <UserCheck
                className="w-4 h-4 text-[#B4563F]"
                aria-hidden="true"
              />
            </div>

            <ul className="space-y-2">
              {ownerSummary.map((o) => (
                <li
                  key={o.owner}
                  className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#EFE8DC]/70 border border-[#CFC4B0]/80 text-[13.5px]"
                >
                  <span className="font-medium text-[#1E241E]">{o.owner}</span>
                  <span className="font-mono text-[12px] font-semibold text-[#264638] tabular-nums">
                    {o.done}/{o.total}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}
