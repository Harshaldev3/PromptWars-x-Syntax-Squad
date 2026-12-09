"use client";

import { useState } from "react";
import { CheckSquare, ListChecks, Plus, Square, Trash2 } from "lucide-react";
import { findLinkedBudgetItem, formatCurrency } from "@/lib/export";
import type { BudgetItem, ChecklistItem } from "@/lib/types";

interface ChecklistTabProps {
  checklist: ChecklistItem[];
  customTasks: ChecklistItem[];
  budget: BudgetItem[];
  currency: string;
  defaultDueDate: string;
  checkedIds: Record<string, boolean>;
  onToggle: (id: string) => void;
  onAddCustomTask: (task: {
    task: string;
    phase: ChecklistItem["phase"];
    dueDate: string;
  }) => void;
  onRemoveCustomTask: (id: string) => void;
}

type ChecklistFilter = "all" | "todo" | "completed";

const PHASE_ORDER: Array<{ key: ChecklistItem["phase"]; label: string }> = [
  { key: "weeks-before", label: "Weeks Before" },
  { key: "week-of", label: "Week Of" },
  { key: "day-before", label: "Day Before" },
  { key: "event-day", label: "Event Day" },
];

const PRIORITY_META: Record<
  ChecklistItem["priority"],
  { label: string; style: string }
> = {
  critical: {
    label: "Critical",
    style: "bg-rose-500/15 text-[#FB7185] border-rose-400/40",
  },
  high: {
    label: "High",
    style: "bg-amber-400/12 text-amber-300 border-amber-400/35",
  },
  normal: {
    label: "Normal",
    style: "bg-white/10 text-[#CBD5E1] border-white/15",
  },
};

export function ChecklistTab({
  checklist,
  customTasks,
  budget,
  currency,
  defaultDueDate,
  checkedIds,
  onToggle,
  onAddCustomTask,
  onRemoveCustomTask,
}: ChecklistTabProps) {
  const [filter, setFilter] = useState<ChecklistFilter>("all");
  const [newTaskTitle, setNewTaskTitle] = useState("");
  const [newTaskPhase, setNewTaskPhase] =
    useState<ChecklistItem["phase"]>("week-of");
  const [newTaskDue, setNewTaskDue] = useState("");

  const combinedChecklist = [...checklist, ...customTasks];
  const totalCount = combinedChecklist.length;
  const doneCount = combinedChecklist.filter((item) =>
    Boolean(checkedIds[item.id])
  ).length;
  const progressPct =
    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  const filteredChecklist = combinedChecklist.filter((item) => {
    const isDone = Boolean(checkedIds[item.id]);
    if (filter === "todo") return !isDone;
    if (filter === "completed") return isDone;
    return true;
  });

  const handleAddSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const trimmed = newTaskTitle.trim();
    if (!trimmed) return;
    onAddCustomTask({
      task: trimmed,
      phase: newTaskPhase,
      dueDate: newTaskDue || defaultDueDate,
    });
    setNewTaskTitle("");
    setNewTaskDue("");
  };

  let rowCounter = 0;

  return (
    <section
      id="action-checklist"
      className="tp-glass rounded-2xl p-6 sm:p-8 space-y-6 scroll-mt-24"
      aria-labelledby="action-checklist-heading"
    >
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-3">
            <span className="p-2.5 rounded-xl bg-emerald-400/12 border border-emerald-400/30 text-[#34D399]">
              <ListChecks className="w-6 h-6" aria-hidden="true" />
            </span>
            <div>
              <h2
                id="action-checklist-heading"
                className="text-2xl font-extrabold tracking-tight text-white"
              >
                Action Checklist — Everything To Do
              </h2>
              <p className="text-[15px] text-[#CBD5E1] mt-0.5">
                <span className="font-mono tabular-nums font-bold text-white">
                  {doneCount} of {totalCount}
                </span>{" "}
                tasks completed ({progressPct}%) · Progress saved automatically
              </p>
            </div>
          </div>

          <div
            className="inline-flex p-1 rounded-xl bg-[#070816]/75 border border-white/15 self-start md:self-auto"
            role="group"
            aria-label="Checklist Filter"
          >
            {(
              [
                { id: "all", label: `All (${totalCount})` },
                { id: "todo", label: `To Do (${totalCount - doneCount})` },
                { id: "completed", label: `Completed (${doneCount})` },
              ] as const
            ).map((opt) => {
              const active = filter === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setFilter(opt.id)}
                  className={`tp-press px-3.5 py-2 rounded-lg text-[14px] font-semibold cursor-pointer ${
                    active
                      ? "bg-gradient-to-r from-[#00E5FF] to-[#34D399] text-[#070816]"
                      : "text-[#CBD5E1] hover:text-white"
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="h-3 w-full rounded-full bg-[#070816]/80 border border-white/15 overflow-hidden">
          <div
            style={{ width: `${progressPct}%` }}
            className="h-full bg-gradient-to-r from-[#00E5FF] via-[#34D399] to-[#00FFA3] rounded-full transition-all duration-300 ease-out"
          />
        </div>
      </div>

      {filteredChecklist.length === 0 ? (
        <div className="tp-glass-nested rounded-xl p-8 text-center text-[15px] text-[#CBD5E1]">
          {filter === "completed"
            ? "No tasks checked off yet—click any task to mark it complete."
            : "Every task is checked off! You are ready for event day."}
        </div>
      ) : (
        <div className="space-y-6">
          {PHASE_ORDER.map((phase) => {
            const items = filteredChecklist.filter(
              (c) => c.phase === phase.key
            );
            if (items.length === 0) return null;

            return (
              <div key={phase.key} className="space-y-3">
                <div className="flex items-center justify-between px-1">
                  <h3 className="text-base font-bold text-[#22D3EE]">
                    {phase.label}
                  </h3>
                  <span className="text-[14px] font-mono font-semibold tabular-nums text-[#CBD5E1]">
                    {items.filter((i) => checkedIds[i.id]).length} /{" "}
                    {items.length} done
                  </span>
                </div>

                <div className="space-y-3">
                  {items.map((item) => {
                    const checked = Boolean(checkedIds[item.id]);
                    const idx = rowCounter++;
                    const linkedBudget = findLinkedBudgetItem(
                      item.task,
                      budget
                    );
                    const prio = PRIORITY_META[item.priority];
                    const isCustom = item.id.startsWith("custom-");

                    return (
                      <div
                        key={item.id}
                        style={{ "--row-index": idx } as React.CSSProperties}
                        className="tp-stagger-row tp-glass-nested rounded-xl flex items-stretch gap-2 hover:bg-white/10 hover:border-cyan-400/35 transition-colors"
                      >
                        <button
                          type="button"
                          onClick={() => onToggle(item.id)}
                          role="checkbox"
                          aria-checked={checked}
                          className="tp-press flex-1 px-5 py-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] rounded-xl cursor-pointer"
                        >
                          <div className="flex items-start gap-4 min-w-0 flex-1">
                            <span
                              className={`mt-0.5 shrink-0 ${
                                checked
                                  ? "tp-check-bounce text-[#00FFA3]"
                                  : "text-[#CBD5E1]"
                              }`}
                            >
                              {checked ? (
                                <CheckSquare
                                  className="w-6 h-6"
                                  aria-hidden="true"
                                />
                              ) : (
                                <Square
                                  className="w-6 h-6"
                                  aria-hidden="true"
                                />
                              )}
                            </span>

                            <span
                              className={`text-base font-medium leading-relaxed transition-colors duration-150 ${
                                checked
                                  ? "line-through text-[#CBD5E1]/65"
                                  : "text-white"
                              }`}
                            >
                              {item.task}
                            </span>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 lg:justify-end shrink-0 pl-10 lg:pl-0">
                            <span className="text-[14px] font-mono font-semibold tabular-nums px-3 py-1 rounded-lg bg-[#070816]/75 border border-white/15 text-white">
                              {item.dueDate}
                            </span>
                            <span className="text-[14px] font-medium px-3 py-1 rounded-lg bg-white/5 border border-white/15 text-[#CBD5E1]">
                              {item.owner}
                            </span>
                            {linkedBudget && (
                              <span className="text-[14px] font-mono font-semibold px-3 py-1 rounded-lg border border-emerald-400/35 bg-emerald-400/10 text-[#34D399]">
                                {linkedBudget.category} ·{" "}
                                {formatCurrency(
                                  linkedBudget.estimatedCost,
                                  currency
                                )}
                              </span>
                            )}
                            <span
                              className={`text-[14px] font-semibold px-3 py-1 rounded-lg border ${prio.style}`}
                            >
                              {prio.label}
                            </span>
                          </div>
                        </button>

                        {isCustom && (
                          <button
                            type="button"
                            onClick={() => onRemoveCustomTask(item.id)}
                            aria-label={`Remove custom task ${item.task}`}
                            className="tp-press px-3.5 text-[#CBD5E1] hover:text-[#FB7185] cursor-pointer self-center"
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

      {/* Clean Minimal "+ Add Custom Task" Inline Bar */}
      <form
        onSubmit={handleAddSubmit}
        className="tp-glass-nested rounded-xl p-4 flex flex-col md:flex-row items-stretch md:items-center gap-3 border-dashed border-white/20"
      >
        <input
          type="text"
          value={newTaskTitle}
          onChange={(e) => setNewTaskTitle(e.target.value)}
          placeholder="+ Add custom task to your action list..."
          aria-label="Custom task title"
          className="flex-1 h-11 px-3.5 rounded-lg border border-white/15 bg-[#070816]/75 text-[15px] text-white placeholder:text-slate-400 focus:outline-none focus:border-[#22D3EE]"
        />

        <select
          aria-label="Custom task phase"
          value={newTaskPhase}
          onChange={(e) =>
            setNewTaskPhase(e.target.value as ChecklistItem["phase"])
          }
          className="h-11 px-3 rounded-lg border border-white/15 bg-[#070816]/75 text-[14px] font-medium text-white focus:outline-none focus:border-[#22D3EE]"
        >
          {PHASE_ORDER.map((p) => (
            <option key={p.key} value={p.key} className="bg-[#070816]">
              {p.label}
            </option>
          ))}
        </select>

        <input
          type="date"
          aria-label="Optional custom task due date"
          value={newTaskDue}
          onChange={(e) => setNewTaskDue(e.target.value)}
          className="h-11 px-3 rounded-lg border border-white/15 bg-[#070816]/75 text-[14px] font-mono text-white focus:outline-none focus:border-[#22D3EE]"
        />

        <button
          type="submit"
          className="tp-press inline-flex items-center justify-center gap-1.5 h-11 px-4 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#34D399] hover:brightness-110 text-[14px] font-extrabold text-[#070816] cursor-pointer shrink-0"
        >
          <Plus className="w-4 h-4" aria-hidden="true" />
          <span>Add Task</span>
        </button>
      </form>
    </section>
  );
}
