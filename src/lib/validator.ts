import type {
  AuditIssue,
  BudgetItem,
  ComputedMetrics,
  ConfidencePillar,
  EventInput,
  EventPlan,
} from "./types";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_24H_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const CONTINGENCY_KEYWORDS = [
  "contingency",
  "buffer",
  "emergency",
  "reserve",
] as const;

/**
 * Validates that a string is a real YYYY-MM-DD calendar date (e.g. rejects 2026-02-30).
 */
export function isValidISODate(value: string): boolean {
  const match = ISO_DATE_RE.exec(value);
  if (!match) return false;

  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (month < 1 || month > 12 || day < 1 || day > 31) return false;

  const probe = new Date(Date.UTC(year, month - 1, day));
  return (
    probe.getUTCFullYear() === year &&
    probe.getUTCMonth() === month - 1 &&
    probe.getUTCDate() === day
  );
}

/**
 * Parses a valid YYYY-MM-DD string into UTC epoch milliseconds at 00:00:00Z.
 */
function toUtcMidnightMs(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/**
 * Returns today's calendar date as YYYY-MM-DD.
 */
export function getTodayISODate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Computes deterministic planning metrics from validated event input.
 */
export function computeMetrics(
  input: EventInput,
  now: Date = new Date()
): ComputedMetrics {
  const todayDate = getTodayISODate(now);
  const diffMs = toUtcMidnightMs(input.date) - toUtcMidnightMs(todayDate);
  const daysUntilEvent = Math.round(diffMs / 86_400_000);
  const budgetPerGuest = Math.round((input.budget / input.guests) * 100) / 100;

  let eventScale: ComputedMetrics["eventScale"] = "medium";
  if (input.guests < 50) {
    eventScale = "intimate";
  } else if (input.guests > 200) {
    eventScale = "large";
  }

  return {
    todayDate,
    daysUntilEvent,
    budgetPerGuest,
    eventScale,
  };
}

/**
 * Parses a strict 24-hour HH:MM string into minutes since 00:00, or null if invalid.
 */
function parseTimeToMinutes(value: string): number | null {
  const match = TIME_24H_RE.exec(value.trim());
  if (!match) return null;
  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  return hours * 60 + minutes;
}

/**
 * Rounds currency totals cleanly to avoid floating-point representation drift.
 */
function roundAmount(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Forces totalBudgetAllocated to equal the exact sum of budget item estimatedCost values.
 */
export function recalculatePlanTotal(plan: EventPlan): EventPlan {
  const exactSum = plan.budget.reduce((sum, item) => {
    const cost = Number.isFinite(item.estimatedCost) ? item.estimatedCost : 0;
    return sum + cost;
  }, 0);

  return {
    ...plan,
    totalBudgetAllocated: roundAmount(exactSum),
  };
}

/**
 * Pure deterministic audit engine checking math, contingency, schedule overlaps,
 * checklist date bounds, and minimum section completeness.
 */
export function runDeterministicAudit(
  input: EventInput,
  plan: EventPlan,
  todayDate: string
): AuditIssue[] {
  const issues: AuditIssue[] = [];
  let seq = 1;
  const nextId = (prefix: string) => `${prefix}-${seq++}`;

  // 1 & 2. Budget validity (negative/zero/NaN costs & total overflow)
  let actualSum = 0;
  for (const item of plan.budget) {
    if (!Number.isFinite(item.estimatedCost) || item.estimatedCost <= 0) {
      issues.push({
        id: nextId("det-budget-cost"),
        severity: "critical",
        area: "budget",
        source: "deterministic",
        issue: `Budget item "${item.item}" (${item.id}) has an invalid non-positive or NaN cost: ${item.estimatedCost}.`,
        fixInstruction: `Set a realistic positive integer estimatedCost (> 0) for "${item.item}" or remove the item while keeping total budget <= ${input.budget} ${input.currency}.`,
      });
    } else {
      actualSum += item.estimatedCost;
    }
  }

  actualSum = roundAmount(actualSum);
  if (actualSum > input.budget) {
    const overflow = roundAmount(actualSum - input.budget);
    issues.push({
      id: nextId("det-budget-overflow"),
      severity: "critical",
      area: "budget",
      source: "deterministic",
      issue: `Total allocated budget (${actualSum} ${input.currency}) exceeds the hard budget cap (${input.budget} ${input.currency}) by ${overflow} ${input.currency}.`,
      fixInstruction: `Reduce or reallocate budget line items by at least ${overflow} ${input.currency} so the exact sum of all estimatedCost values is <= ${input.budget} ${input.currency}.`,
    });
  }

  // 3. Contingency reserve check (at least 5% of input.budget)
  const minReserve = roundAmount(input.budget * 0.05);
  const reserveItems = plan.budget.filter((item) => {
    const text = `${item.category} ${item.item}`.toLowerCase();
    return CONTINGENCY_KEYWORDS.some((kw) => text.includes(kw));
  });

  const maxReserveItem = reserveItems.reduce((max, item) => {
    if (!Number.isFinite(item.estimatedCost)) return max;
    return Math.max(max, item.estimatedCost);
  }, 0);

  if (reserveItems.length === 0) {
    issues.push({
      id: nextId("det-budget-contingency"),
      severity: "warning",
      area: "budget",
      source: "deterministic",
      issue: `Missing a dedicated contingency/buffer/emergency/reserve line item (recommended at least 5% = ${minReserve} ${input.currency}).`,
      fixInstruction: `Add a dedicated contingency/reserve budget line item of at least ${minReserve} ${input.currency} (5% of ${input.budget} ${input.currency}) while keeping the total sum <= ${input.budget} ${input.currency}.`,
    });
  } else if (maxReserveItem < minReserve) {
    issues.push({
      id: nextId("det-budget-contingency"),
      severity: "warning",
      area: "budget",
      source: "deterministic",
      issue: `Contingency reserve (${maxReserveItem} ${input.currency}) is below the required 5% minimum (${minReserve} ${input.currency}).`,
      fixInstruction: `Increase the contingency/reserve budget line item to at least ${minReserve} ${input.currency} while keeping the total budget sum <= ${input.budget} ${input.currency}.`,
    });
  }

  // 4. Schedule validity & overlaps
  interface ParsedSlot {
    id: string;
    title: string;
    startTime: string;
    endTime: string;
    startMinutes: number;
    endMinutes: number;
  }

  const validSlots: ParsedSlot[] = [];

  for (const slot of plan.schedule) {
    const startMinutes = parseTimeToMinutes(slot.startTime);
    const endMinutes = parseTimeToMinutes(slot.endTime);

    if (startMinutes === null || endMinutes === null) {
      issues.push({
        id: nextId("det-schedule-format"),
        severity: "critical",
        area: "schedule",
        source: "deterministic",
        issue: `Schedule item "${slot.title}" (${slot.id}) has invalid 24-hour HH:MM time values: "${slot.startTime}" - "${slot.endTime}".`,
        fixInstruction: `Use valid 24-hour HH:MM timestamps (00:00 to 23:59) for "${slot.title}" with startTime strictly earlier than endTime.`,
      });
      continue;
    }

    if (endMinutes <= startMinutes) {
      issues.push({
        id: nextId("det-schedule-range"),
        severity: "critical",
        area: "schedule",
        source: "deterministic",
        issue: `Schedule item "${slot.title}" (${slot.id}) ends at or before it starts (${slot.startTime} to ${slot.endTime}).`,
        fixInstruction: `Adjust "${slot.title}" so endTime (${slot.endTime}) is strictly after startTime (${slot.startTime}).`,
      });
      continue;
    }

    validSlots.push({
      id: slot.id,
      title: slot.title,
      startTime: slot.startTime,
      endTime: slot.endTime,
      startMinutes,
      endMinutes,
    });
  }

  validSlots.sort(
    (a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes
  );

  let activeSlot = validSlots[0];
  for (let i = 1; i < validSlots.length; i++) {
    const curr = validSlots[i];
    if (activeSlot && activeSlot.endMinutes > curr.startMinutes) {
      issues.push({
        id: nextId("det-schedule-overlap"),
        severity: "critical",
        area: "schedule",
        source: "deterministic",
        issue: `Schedule overlap detected between "${activeSlot.title}" (${activeSlot.startTime}–${activeSlot.endTime}) and "${curr.title}" (${curr.startTime}–${curr.endTime}).`,
        fixInstruction: `Reschedule "${activeSlot.title}" or "${curr.title}" so "${curr.title}" starts at or after ${activeSlot.endTime} with zero time overlap.`,
      });
    }
    if (!activeSlot || curr.endMinutes > activeSlot.endMinutes) {
      activeSlot = curr;
    }
  }

  // 5. Checklist date integrity
  for (const task of plan.checklist) {
    if (!isValidISODate(task.dueDate)) {
      issues.push({
        id: nextId("det-checklist-date"),
        severity: "critical",
        area: "checklist",
        source: "deterministic",
        issue: `Checklist task "${task.task}" (${task.id}) has an invalid dueDate "${task.dueDate}".`,
        fixInstruction: `Set a valid YYYY-MM-DD dueDate for "${task.task}" between ${todayDate} and ${input.date}.`,
      });
      continue;
    }

    if (task.dueDate < todayDate) {
      issues.push({
        id: nextId("det-checklist-date"),
        severity: "critical",
        area: "checklist",
        source: "deterministic",
        issue: `Checklist task "${task.task}" (${task.id}) has dueDate ${task.dueDate}, which is earlier than today (${todayDate}).`,
        fixInstruction: `Move the dueDate of "${task.task}" to on or after ${todayDate} and on or before ${input.date}.`,
      });
    } else if (task.dueDate > input.date) {
      issues.push({
        id: nextId("det-checklist-date"),
        severity: "critical",
        area: "checklist",
        source: "deterministic",
        issue: `Checklist task "${task.task}" (${task.id}) has dueDate ${task.dueDate}, which is after the event date (${input.date}).`,
        fixInstruction: `Move the dueDate of "${task.task}" to on or before the event date (${input.date}) and on or after ${todayDate}.`,
      });
    }
  }

  // 6. Completeness checks
  if (plan.schedule.length < 3) {
    issues.push({
      id: nextId("det-complete-schedule"),
      severity: "critical",
      area: "schedule",
      source: "deterministic",
      issue: `Schedule is incomplete: found ${plan.schedule.length} items, minimum required is 3.`,
      fixInstruction:
        "Expand the schedule to at least 3 distinct, non-overlapping items covering setup, main program, and teardown.",
    });
  }

  if (plan.budget.length < 3) {
    issues.push({
      id: nextId("det-complete-budget"),
      severity: "critical",
      area: "budget",
      source: "deterministic",
      issue: `Budget breakdown is incomplete: found ${plan.budget.length} items, minimum required is 3.`,
      fixInstruction:
        "Expand the budget to at least 3 realistic line items (including a 5%+ contingency reserve) within the total budget.",
    });
  }

  if (plan.checklist.length < 4) {
    issues.push({
      id: nextId("det-complete-checklist"),
      severity: "critical",
      area: "checklist",
      source: "deterministic",
      issue: `Checklist is incomplete: found ${plan.checklist.length} items, minimum required is 4.`,
      fixInstruction: `Expand the checklist to at least 4 actionable tasks with valid dueDates between ${todayDate} and ${input.date}.`,
    });
  }

  return issues;
}

/**
 * Formats minutes since 00:00 (0..1439) into strict 24-hour HH:MM string.
 */
function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 59, Math.round(totalMinutes)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Deterministic post-revision safety net:
 * 1) Sorts schedule by startTime and shifts any overlapping slot forward while preserving duration.
 * 2) Clamps checklist dueDates cleanly between todayDate and input.date.
 * 3) Ensures positive budget costs, exact totalBudgetAllocated, and trims proportional excess if over cap.
 */
export function enforceZeroOverlapsAndMath(
  input: EventInput,
  plan: EventPlan,
  todayDate: string = getTodayISODate()
): { plan: EventPlan; autoRepairs: string[] } {
  const autoRepairs: string[] = [];

  // 1. Schedule overlap auto-repair
  const parsedSchedule = plan.schedule.map((slot, index) => {
    const startRaw = parseTimeToMinutes(slot.startTime);
    const endRaw = parseTimeToMinutes(slot.endTime);
    const startMin = startRaw ?? 9 * 60 + index * 45;
    let duration =
      startRaw !== null && endRaw !== null && endRaw > startRaw
        ? endRaw - startRaw
        : 45;

    if (startRaw === null || endRaw === null || endRaw <= startRaw) {
      const fixedEnd = Math.min(23 * 60 + 59, startMin + duration);
      autoRepairs.push(
        `Normalized invalid time window on "${slot.title}" (${slot.startTime}–${slot.endTime}) to ${minutesToTime(startMin)}–${minutesToTime(fixedEnd)}.`
      );
      duration = Math.max(15, fixedEnd - startMin);
    }

    return {
      slot: {
        ...slot,
        startTime: minutesToTime(startMin),
        endTime: minutesToTime(startMin + duration),
      },
      startMin,
      duration,
      origIndex: index,
    };
  });

  parsedSchedule.sort(
    (a, b) => a.startMin - b.startMin || a.origIndex - b.origIndex
  );

  const repairedSchedule = [];
  let prevEndMin = -1;

  for (const entry of parsedSchedule) {
    let currStart = entry.startMin;
    let currEnd = currStart + entry.duration;

    if (prevEndMin > currStart) {
      const overlapMins = prevEndMin - currStart;
      const oldStart = minutesToTime(currStart);
      const oldEnd = minutesToTime(currEnd);
      currStart = Math.min(23 * 60 + 45, prevEndMin);
      currEnd = Math.min(23 * 60 + 59, currStart + entry.duration);
      if (currEnd <= currStart) {
        currEnd = Math.min(23 * 60 + 59, currStart + 15);
      }
      autoRepairs.push(
        `Shifted "${entry.slot.title}" from ${oldStart}–${oldEnd} to ${minutesToTime(currStart)}–${minutesToTime(currEnd)} to eliminate ${overlapMins}-minute overlap.`
      );
    }

    repairedSchedule.push({
      ...entry.slot,
      startTime: minutesToTime(currStart),
      endTime: minutesToTime(currEnd),
    });
    prevEndMin = currEnd;
  }

  // 2. Checklist date bounds clamping
  const safeMinDate = todayDate <= input.date ? todayDate : input.date;
  const repairedChecklist = plan.checklist.map((task) => {
    if (!isValidISODate(task.dueDate)) {
      autoRepairs.push(
        `Replaced invalid dueDate "${task.dueDate}" on "${task.task}" with ${input.date}.`
      );
      return { ...task, dueDate: input.date };
    }
    if (task.dueDate < safeMinDate) {
      autoRepairs.push(
        `Clamped past dueDate ${task.dueDate} on "${task.task}" forward to ${safeMinDate}.`
      );
      return { ...task, dueDate: safeMinDate };
    }
    if (task.dueDate > input.date) {
      autoRepairs.push(
        `Clamped late dueDate ${task.dueDate} on "${task.task}" back to ${input.date}.`
      );
      return { ...task, dueDate: input.date };
    }
    return task;
  });

  // 3. Budget positive costs + cap enforcement
  const repairedBudget = plan.budget.map((item) => {
    if (!Number.isFinite(item.estimatedCost) || item.estimatedCost <= 0) {
      const fallbackCost = Math.max(1, Math.round(input.budget * 0.02));
      autoRepairs.push(
        `Replaced invalid cost (${item.estimatedCost}) on "${item.item}" with ${fallbackCost} ${input.currency}.`
      );
      return { ...item, estimatedCost: fallbackCost };
    }
    return { ...item, estimatedCost: Math.round(item.estimatedCost) };
  });

  let currentSum = repairedBudget.reduce((s, b) => s + b.estimatedCost, 0);
  if (currentSum > input.budget && repairedBudget.length > 0) {
    const excess = currentSum - input.budget;
    const isReserve = (b: (typeof repairedBudget)[number]) =>
      CONTINGENCY_KEYWORDS.some((kw) =>
        `${b.category} ${b.item}`.toLowerCase().includes(kw)
      );

    const trimCandidates = repairedBudget
      .map((b, idx) => ({ idx, cost: b.estimatedCost, reserve: isReserve(b) }))
      .filter((c) => !c.reserve && c.cost > 1)
      .sort((a, b) => b.cost - a.cost);

    const pool =
      trimCandidates.length > 0
        ? trimCandidates
        : repairedBudget
            .map((b, idx) => ({ idx, cost: b.estimatedCost, reserve: true }))
            .filter((c) => c.cost > 1)
            .sort((a, b) => b.cost - a.cost);

    const poolTotal = pool.reduce((s, c) => s + (c.cost - 1), 0);
    if (poolTotal > 0) {
      let remainingTrim = Math.min(excess, poolTotal);
      for (const candidate of pool) {
        if (remainingTrim <= 0) break;
        const maxReducible = candidate.cost - 1;
        const share = Math.min(
          maxReducible,
          Math.max(1, Math.round((maxReducible / poolTotal) * excess))
        );
        const applied = Math.min(remainingTrim, share);
        repairedBudget[candidate.idx] = {
          ...repairedBudget[candidate.idx],
          estimatedCost: repairedBudget[candidate.idx].estimatedCost - applied,
        };
        remainingTrim -= applied;
      }

      // Second pass on largest candidate if rounding left a small remainder
      if (remainingTrim > 0) {
        for (const candidate of pool) {
          if (remainingTrim <= 0) break;
          const avail = repairedBudget[candidate.idx].estimatedCost - 1;
          const applied = Math.min(remainingTrim, avail);
          if (applied > 0) {
            repairedBudget[candidate.idx] = {
              ...repairedBudget[candidate.idx],
              estimatedCost:
                repairedBudget[candidate.idx].estimatedCost - applied,
            };
            remainingTrim -= applied;
          }
        }
      }

      currentSum = repairedBudget.reduce((s, b) => s + b.estimatedCost, 0);
      autoRepairs.push(
        `Auto-trimmed ${excess} ${input.currency} across non-contingency items so total (${currentSum} ${input.currency}) fits cap (${input.budget} ${input.currency}).`
      );
    }
  }

  const finalPlan = recalculatePlanTotal({
    ...plan,
    schedule: repairedSchedule,
    budget: repairedBudget,
    checklist: repairedChecklist,
  });

  return { plan: finalPlan, autoRepairs };
}

/**
 * Matches true Contingency/Reserve/Buffer line items first; falls back to "emergency"
 * ONLY when not a medical/security/first-aid/ambulance line item.
 */
export function findContingencyReserveItem(
  budget: BudgetItem[]
): BudgetItem | undefined {
  const primaryMatch = budget.find((b) =>
    /\b(contingency|reserve|buffer)\b/i.test(`${b.category} ${b.item}`)
  );
  if (primaryMatch) return primaryMatch;

  return budget.find((b) => {
    const text = `${b.category} ${b.item}`;
    return (
      /\bemergency\b/i.test(text) &&
      !/\b(medical|security|first[\s-]?aid|ambulance)\b/i.test(text)
    );
  });
}

/**
 * Computes a transparent 4-Pillar Deterministic Confidence Score (0-100):
 * 1. Budget Math & Reserve (30%)
 * 2. Schedule Feasibility (25%)
 * 3. Task Completeness (25%)
 * 4. Risk & Audit Clearance (20%)
 * Enforces the Accountability Gate: any remaining critical deterministic failure
 * caps the score below 75 and sets passed = false.
 */
export function computeWeightedConfidenceScore(
  input: EventInput,
  plan: EventPlan,
  remainingDeterministicIssues: AuditIssue[],
  caughtCount: number,
  resolvedCount: number
): { score: number; passed: boolean; breakdown: ConfidencePillar[] } {
  // 1. Budget Math & Reserve (30%)
  let budgetScore = 100;
  const hasBudgetOverflow = remainingDeterministicIssues.some(
    (i) => i.area === "budget" && i.issue.includes("exceeds the hard budget cap")
  );
  const hasInvalidCost = remainingDeterministicIssues.some(
    (i) => i.area === "budget" && i.issue.includes("non-positive or NaN")
  );
  const hasContingencyGap = remainingDeterministicIssues.some(
    (i) => i.area === "budget" && i.severity === "warning"
  );
  const reserveItem = findContingencyReserveItem(plan.budget);

  if (hasBudgetOverflow) budgetScore -= 55;
  if (hasInvalidCost) budgetScore -= 35;
  if (hasContingencyGap) budgetScore -= 18;
  if (plan.budget.length < 3) budgetScore -= 25;
  budgetScore = Math.max(0, Math.min(100, budgetScore));

  const budgetDetail = hasBudgetOverflow
    ? `Over cap (${plan.totalBudgetAllocated} > ${input.budget})`
    : hasContingencyGap
    ? "Under cap, reserve < 5%"
    : reserveItem
    ? `Exact math <= cap, reserve ${reserveItem.estimatedCost} ${input.currency}`
    : `Exact math <= cap`;

  // 2. Schedule Feasibility (25%)
  let scheduleScore = 100;
  const scheduleErrors = remainingDeterministicIssues.filter(
    (i) => i.area === "schedule"
  );
  scheduleScore -= scheduleErrors.length * 45;
  const hasSetupOrBuffer = plan.schedule.some(
    (s) =>
      s.category === "setup" ||
      s.category === "buffer" ||
      s.category === "teardown"
  );
  if (!hasSetupOrBuffer) scheduleScore -= 10;
  if (plan.schedule.length < 3) scheduleScore -= 20;
  scheduleScore = Math.max(0, Math.min(100, scheduleScore));

  const scheduleDetail =
    scheduleErrors.length > 0
      ? `${scheduleErrors.length} time/overlap issue(s)`
      : `0 overlaps across ${plan.schedule.length} blocks`;

  // 3. Task Completeness (25%)
  let checklistScore = 100;
  const checklistErrors = remainingDeterministicIssues.filter(
    (i) => i.area === "checklist"
  );
  checklistScore -= checklistErrors.length * 40;
  const distinctPhases = new Set(plan.checklist.map((c) => c.phase)).size;
  if (distinctPhases < 2) checklistScore -= 15;
  else if (distinctPhases < 3) checklistScore -= 5;
  checklistScore = Math.max(0, Math.min(100, checklistScore));

  const checklistDetail =
    checklistErrors.length > 0
      ? `${checklistErrors.length} date/count issue(s)`
      : `${plan.checklist.length} tasks across ${distinctPhases} phases`;

  // 4. Risk & Audit Clearance (20%)
  let auditScore = 100;
  if (caughtCount > 0) {
    const clearanceRatio = Math.min(1, resolvedCount / caughtCount);
    auditScore = Math.round(clearanceRatio * 100);
  }
  const criticalRemaining = remainingDeterministicIssues.filter(
    (i) => i.severity === "critical"
  ).length;
  if (criticalRemaining > 0) {
    auditScore = Math.min(auditScore, Math.max(0, 60 - criticalRemaining * 20));
  }

  const auditDetail =
    caughtCount === 0
      ? "No prior flaws flagged"
      : `${resolvedCount}/${caughtCount} audit tickets cleared`;

  const breakdown: ConfidencePillar[] = [
    {
      key: "budget",
      label: "Budget Math & Reserve",
      weight: 30,
      score: budgetScore,
      detail: budgetDetail,
    },
    {
      key: "schedule",
      label: "Schedule Feasibility",
      weight: 25,
      score: scheduleScore,
      detail: scheduleDetail,
    },
    {
      key: "checklist",
      label: "Task Completeness",
      weight: 25,
      score: checklistScore,
      detail: checklistDetail,
    },
    {
      key: "audit",
      label: "Risk & Audit Clearance",
      weight: 20,
      score: auditScore,
      detail: auditDetail,
    },
  ];

  const rawWeighted = Math.round(
    budgetScore * 0.3 +
      scheduleScore * 0.25 +
      checklistScore * 0.25 +
      auditScore * 0.2
  );

  const hasCriticalFailure = criticalRemaining > 0;
  const passed = remainingDeterministicIssues.length === 0;
  const finalScore = hasCriticalFailure
    ? Math.min(rawWeighted, 74)
    : rawWeighted;

  return { score: finalScore, passed, breakdown };
}
