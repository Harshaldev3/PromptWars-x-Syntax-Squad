import type {
  AuditIssue,
  BudgetItem,
  BudgetParitySummary,
  ChecklistItem,
  ComputedMetrics,
  ConfidencePillar,
  EventInput,
  EventPlan,
  ScheduleItem,
} from "./types";

const ISO_DATE_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_24H_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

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

function toUtcMidnightMs(isoDate: string): number {
  const [y, m, d] = isoDate.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

export function getTodayISODate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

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

export function parseTimeToMinutes(value: string): number | null {
  const match = TIME_24H_RE.exec(value.trim());
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]);
}

export function minutesToTime(totalMinutes: number): string {
  const clamped = Math.max(0, Math.min(23 * 60 + 55, Math.round(totalMinutes)));
  const hh = String(Math.floor(clamped / 60)).padStart(2, "0");
  const mm = String(clamped % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

/**
 * Formats 24-hour HH:MM into crisp 12-hour clock label (e.g. "10:00 AM", "12:30 PM").
 */
export function formatDisplayTime12h(hhmm: string): string {
  const mins = parseTimeToMinutes(hhmm);
  if (mins === null) return hhmm;
  const h24 = Math.floor(mins / 60);
  const mm = String(mins % 60).padStart(2, "0");
  const suffix = h24 >= 12 ? "PM" : "AM";
  const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h12}:${mm} ${suffix}`;
}

export function snapMinutesToFive(mins: number): number {
  return Math.max(0, Math.min(23 * 60 + 55, Math.round(mins / 5) * 5));
}

export function getRequiredReservePct(input: EventInput): number {
  return input.venueSetting === "Outdoor" ? 10 : 5;
}

export function getEventWindowMinutes(input: EventInput): {
  anchorStartMin: number;
  anchorEndMin: number;
  setupFloorMin: number;
} {
  const rawStart = parseTimeToMinutes(input.startTime) ?? 600;
  const anchorStartMin = snapMinutesToFive(rawStart);
  const durationMin = Math.max(30, snapMinutesToFive(input.durationHours * 60));
  const anchorEndMin = Math.min(23 * 60 + 55, anchorStartMin + durationMin);
  const setupFloorMin = Math.max(0, anchorStartMin - 45);
  return { anchorStartMin, anchorEndMin, setupFloorMin };
}

export function getCrossedMealWindows(
  startTime: string,
  durationHours: number
): Array<"lunch" | "dinner"> {
  const startMin = parseTimeToMinutes(startTime) ?? 600;
  const endMin = startMin + Math.round(durationHours * 60);
  const windows: Array<"lunch" | "dinner"> = [];
  if (startMin < 14 * 60 && endMin > 12 * 60 + 30) {
    windows.push("lunch");
  }
  if (startMin < 21 * 60 + 30 && endMin > 19 * 60 + 30) {
    windows.push("dinner");
  }
  return windows;
}

function scheduleHasMealSlot(schedule: ScheduleItem[]): boolean {
  return schedule.some((s) => {
    if (s.category === "break") return true;
    return /\b(lunch|dinner|meal|refreshment|snack|food|buffet|breakfast|high tea|tea break)\b/i.test(
      `${s.title} ${s.notes}`
    );
  });
}

function checklistHasOutdoorBackup(checklist: ChecklistItem[]): boolean {
  return checklist.some((c) =>
    /\b(weather|rain|tent|canopy|tarpaulin|shelter|indoor backup|backup venue|umbrella)\b/i.test(
      c.task
    )
  );
}

function checklistHasVegDietary(checklist: ChecklistItem[]): boolean {
  return checklist.some((c) =>
    /\b(veg|vegetarian|vegan|dietary|allergen|jain|label|menu)\b/i.test(c.task)
  );
}

function checklistHasAvCheck(checklist: ChecklistItem[]): boolean {
  return checklist.some((c) =>
    /\b(av|audio|mic|microphone|sound|projector|screen|power|extension|generator|ups|wi-?fi|speaker)\b/i.test(
      c.task
    )
  );
}

/**
 * Computes integer percentages summing to EXACTLY 100% via the Largest Remainder (Hamilton) method.
 */
export function computeLargestRemainderPercentages(amounts: number[]): number[] {
  if (amounts.length === 0) return [];
  const safeAmounts = amounts.map((a) =>
    Number.isFinite(a) && a > 0 ? a : 0
  );
  const total = safeAmounts.reduce((s, a) => s + a, 0);
  if (total <= 0) return safeAmounts.map(() => 0);

  const exact = safeAmounts.map((a, idx) => {
    const quota = (a / total) * 100;
    const floored = Math.floor(quota);
    return {
      idx,
      amount: a,
      floored,
      remainder: quota - floored,
    };
  });

  const flooredSum = exact.reduce((s, e) => s + e.floored, 0);
  let remaining = 100 - flooredSum;

  const sortedByRemainder = [...exact].sort(
    (a, b) => b.remainder - a.remainder || b.amount - a.amount || a.idx - b.idx
  );

  const result = exact.map((e) => e.floored);
  let pointer = 0;
  while (remaining > 0 && sortedByRemainder.length > 0) {
    const pick = sortedByRemainder[pointer % sortedByRemainder.length];
    result[pick.idx] += 1;
    remaining -= 1;
    pointer += 1;
  }

  return result;
}

/**
 * Computes exact budget sum & 100% largest-remainder category/line share parity.
 */
export function verifyExactBudgetParity(
  input: EventInput,
  budget: BudgetItem[]
): BudgetParitySummary {
  const allPositiveInts =
    budget.length > 0 &&
    budget.every(
      (b) => Number.isInteger(b.estimatedCost) && b.estimatedCost > 0
    );
  const totalSum = budget.reduce(
    (sum, item) => sum + (Number.isFinite(item.estimatedCost) ? item.estimatedCost : 0),
    0
  );
  const exactCapMatch = allPositiveInts && totalSum === input.budget;

  const categoryTotals = new Map<string, number>();
  for (const item of budget) {
    categoryTotals.set(
      item.category,
      (categoryTotals.get(item.category) ?? 0) + item.estimatedCost
    );
  }
  const sortedCategories = Array.from(categoryTotals.entries()).sort(
    (a, b) => b[1] - a[1]
  );
  const catPcts = computeLargestRemainderPercentages(
    sortedCategories.map(([, amt]) => amt)
  );
  const categoryShares = sortedCategories.map(([category, amount], i) => ({
    category,
    amount,
    sharePct: catPcts[i] ?? 0,
  }));

  const linePcts = computeLargestRemainderPercentages(
    budget.map((b) => b.estimatedCost)
  );
  const lineShares: Record<string, number> = {};
  budget.forEach((b, i) => {
    lineShares[b.id] = linePcts[i] ?? 0;
  });

  const catPctSum = categoryShares.reduce((s, c) => s + c.sharePct, 0);
  const linePctSum = linePcts.reduce((s, p) => s + p, 0);
  const exactPercentParity =
    budget.length > 0 && catPctSum === 100 && linePctSum === 100;

  return {
    exactCapMatch,
    exactPercentParity,
    categoryShares,
    lineShares,
  };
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
    totalBudgetAllocated: Math.round(exactSum * 100) / 100,
  };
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
 * Pure deterministic audit engine checking exact budget reconciliation, contingency reserve,
 * 5-minute timestamp alignment, window bounds, zero overlaps/gaps, meal windows, outdoor/chip rules,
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

  // 1. Budget integer costs & exact cap reconciliation
  let actualSum = 0;
  for (const item of plan.budget) {
    if (
      !Number.isFinite(item.estimatedCost) ||
      item.estimatedCost <= 0 ||
      !Number.isInteger(item.estimatedCost)
    ) {
      issues.push({
        id: nextId("det-budget-cost"),
        severity: "critical",
        area: "budget",
        source: "deterministic",
        issue: `Budget item "${item.item}" (${item.id}) has invalid cost ${item.estimatedCost}; positive integers only are allowed.`,
        fixInstruction: `Set a positive integer estimatedCost (> 0) for "${item.item}" and ensure total equals ${input.budget} ${input.currency}.`,
      });
    } else {
      actualSum += item.estimatedCost;
    }
  }

  if (actualSum > input.budget) {
    const overflow = actualSum - input.budget;
    issues.push({
      id: nextId("det-budget-overflow"),
      severity: "critical",
      area: "budget",
      source: "deterministic",
      issue: `Total allocated budget (${actualSum} ${input.currency}) exceeds the hard budget cap (${input.budget} ${input.currency}) by ${overflow} ${input.currency}.`,
      fixInstruction: `Trim flexible categories by ${overflow} ${input.currency} so the exact integer sum equals ${input.budget} ${input.currency}.`,
    });
  } else if (actualSum < input.budget) {
    const under = input.budget - actualSum;
    issues.push({
      id: nextId("det-budget-reconcile"),
      severity: "warning",
      area: "budget",
      source: "deterministic",
      issue: `Budget leaves ${under} ${input.currency} unallocated (${actualSum} vs ${input.budget} ${input.currency} cap).`,
      fixInstruction: `Reconcile the ${under} ${input.currency} remainder into Contingency/Reserve or highest-impact program line item so total == ${input.budget} ${input.currency}.`,
    });
  }

  // 2. Contingency reserve check (10%+ for Outdoor, 5%+ otherwise)
  const requiredReservePct = getRequiredReservePct(input);
  const minReserve = Math.ceil(input.budget * (requiredReservePct / 100));
  const reserveItem = findContingencyReserveItem(plan.budget);

  if (!reserveItem) {
    issues.push({
      id: nextId("det-budget-contingency"),
      severity: input.venueSetting === "Outdoor" ? "critical" : "warning",
      area: "budget",
      source: "deterministic",
      issue: `Missing dedicated Contingency/Reserve line item (minimum ${requiredReservePct}% = ${minReserve} ${input.currency}${input.venueSetting === "Outdoor" ? " required for Outdoor setting" : ""}).`,
      fixInstruction: `Add a Contingency/Reserve line item >= ${minReserve} ${input.currency} while keeping total == ${input.budget} ${input.currency}.`,
    });
  } else if (reserveItem.estimatedCost < minReserve) {
    issues.push({
      id: nextId("det-budget-contingency"),
      severity: input.venueSetting === "Outdoor" ? "critical" : "warning",
      area: "budget",
      source: "deterministic",
      issue: `Protected contingency reserve (${reserveItem.estimatedCost} ${input.currency}) is below the required ${requiredReservePct}% minimum (${minReserve} ${input.currency}).`,
      fixInstruction: `Increase "${reserveItem.item}" to at least ${minReserve} ${input.currency} while keeping total == ${input.budget} ${input.currency}.`,
    });
  }

  // 3. Schedule 5-minute increments, zero overlaps/gaps, strict anchoring
  const { anchorStartMin, anchorEndMin, setupFloorMin } =
    getEventWindowMinutes(input);

  interface ParsedSlot {
    id: string;
    title: string;
    category: ScheduleItem["category"];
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
        issue: `Schedule slot "${slot.title}" has invalid 24-hour HH:MM timestamps: "${slot.startTime}" - "${slot.endTime}".`,
        fixInstruction: `Use valid 5-minute 24-hour HH:MM timestamps with startTime < endTime.`,
      });
      continue;
    }

    if (endMinutes <= startMinutes) {
      issues.push({
        id: nextId("det-schedule-range"),
        severity: "critical",
        area: "schedule",
        source: "deterministic",
        issue: `Schedule slot "${slot.title}" ends at or before it starts (${slot.startTime}–${slot.endTime}).`,
        fixInstruction: `Adjust "${slot.title}" so endTime is strictly after startTime.`,
      });
      continue;
    }

    if (startMinutes % 5 !== 0 || endMinutes % 5 !== 0) {
      issues.push({
        id: nextId("det-schedule-snap"),
        severity: "warning",
        area: "schedule",
        source: "deterministic",
        issue: `Schedule slot "${slot.title}" (${slot.startTime}–${slot.endTime}) is not aligned to clean 5-minute increments.`,
        fixInstruction: `Snap startTime and endTime of "${slot.title}" to 5-minute boundaries (e.g. 10:00, 10:25, 12:30).`,
      });
    }

    const minAllowedStart =
      slot.category === "setup" ? setupFloorMin : anchorStartMin;
    if (startMinutes < minAllowedStart || endMinutes > anchorEndMin) {
      issues.push({
        id: nextId("det-schedule-bounds"),
        severity: "critical",
        area: "schedule",
        source: "deterministic",
        issue: `Schedule slot "${slot.title}" (${slot.startTime}–${slot.endTime}) falls outside anchored window (${minutesToTime(minAllowedStart)}–${minutesToTime(anchorEndMin)}).`,
        fixInstruction: `Anchor "${slot.title}" inside ${minutesToTime(anchorStartMin)}–${minutesToTime(anchorEndMin)} (setup allowed up to T-45m before ${input.startTime}).`,
      });
    }

    validSlots.push({
      id: slot.id,
      title: slot.title,
      category: slot.category,
      startTime: slot.startTime,
      endTime: slot.endTime,
      startMinutes,
      endMinutes,
    });
  }

  validSlots.sort(
    (a, b) => a.startMinutes - b.startMinutes || a.endMinutes - b.endMinutes
  );

  for (let i = 1; i < validSlots.length; i++) {
    const prev = validSlots[i - 1];
    const curr = validSlots[i];
    if (prev.endMinutes > curr.startMinutes) {
      issues.push({
        id: nextId("det-schedule-overlap"),
        severity: "critical",
        area: "schedule",
        source: "deterministic",
        issue: `Schedule overlap detected between "${prev.title}" (${prev.startTime}–${prev.endTime}) and "${curr.title}" (${curr.startTime}–${curr.endTime}).`,
        fixInstruction: `Pack "${prev.title}" and "${curr.title}" back-to-back with zero overlap.`,
      });
    } else if (curr.startMinutes > prev.endMinutes) {
      issues.push({
        id: nextId("det-schedule-gap"),
        severity: "warning",
        area: "schedule",
        source: "deterministic",
        issue: `Unexplained ${curr.startMinutes - prev.endMinutes}-minute schedule gap between "${prev.title}" (${prev.endTime}) and "${curr.title}" (${curr.startTime}).`,
        fixInstruction: `Close the gap or add an explicit transition/buffer block between ${prev.endTime} and ${curr.startTime}.`,
      });
    }
  }

  // 4. Hard meal-window rule check
  const crossedMeals = getCrossedMealWindows(input.startTime, input.durationHours);
  if (crossedMeals.length > 0 && !scheduleHasMealSlot(plan.schedule)) {
    issues.push({
      id: nextId("det-schedule-meal"),
      severity: "critical",
      area: "schedule",
      source: "deterministic",
      issue: `Event crosses ${crossedMeals.join(" & ")} window without a dedicated meal/refreshment slot.`,
      fixInstruction: `Add a dedicated break/meal slot during the ${crossedMeals.join("/")} window.`,
    });
  }

  // 5. Outdoor & constraint chip checklist rules
  if (
    input.venueSetting === "Outdoor" &&
    !checklistHasOutdoorBackup(plan.checklist)
  ) {
    issues.push({
      id: nextId("det-outdoor-weather"),
      severity: "critical",
      area: "checklist",
      source: "deterministic",
      issue: `Outdoor venue selected without a weather/rain contingency backup task in the checklist.`,
      fixInstruction: `Add a critical checklist task securing rain canopy/tenting or indoor weather backup.`,
    });
  }

  if (
    input.constraints.includes("veg_dietary") &&
    !checklistHasVegDietary(plan.checklist)
  ) {
    issues.push({
      id: nextId("det-chip-veg"),
      severity: "critical",
      area: "checklist",
      source: "deterministic",
      issue: `"Veg / Dietary" constraint is active, but no checklist task verifies vegetarian/dietary labeling.`,
      fixInstruction: `Add a checklist item confirming strict vegetarian kitchen separation and allergen/dietary labeling.`,
    });
  }

  if (
    input.constraints.includes("av_heavy") &&
    !checklistHasAvCheck(plan.checklist)
  ) {
    issues.push({
      id: nextId("det-chip-av"),
      severity: "critical",
      area: "checklist",
      source: "deterministic",
      issue: `"AV Heavy" constraint is active, but no checklist task covers AV soundcheck/power redundancy.`,
      fixInstruction: `Add a checklist item covering microphone/projector soundcheck and backup power/Wi-Fi.`,
    });
  }

  // 6. Checklist date integrity
  for (const task of plan.checklist) {
    if (!isValidISODate(task.dueDate)) {
      issues.push({
        id: nextId("det-checklist-date"),
        severity: "critical",
        area: "checklist",
        source: "deterministic",
        issue: `Checklist task "${task.task}" (${task.id}) has an invalid dueDate "${task.dueDate}".`,
        fixInstruction: `Set a valid YYYY-MM-DD dueDate between ${todayDate} and ${input.date}.`,
      });
      continue;
    }

    if (task.dueDate < todayDate) {
      issues.push({
        id: nextId("det-checklist-date"),
        severity: "critical",
        area: "checklist",
        source: "deterministic",
        issue: `Checklist task "${task.task}" has dueDate ${task.dueDate} earlier than today (${todayDate}).`,
        fixInstruction: `Move dueDate of "${task.task}" to >= ${todayDate} and <= ${input.date}.`,
      });
    } else if (task.dueDate > input.date) {
      issues.push({
        id: nextId("det-checklist-date"),
        severity: "critical",
        area: "checklist",
        source: "deterministic",
        issue: `Checklist task "${task.task}" has dueDate ${task.dueDate} after the event date (${input.date}).`,
        fixInstruction: `Move dueDate of "${task.task}" to <= ${input.date}.`,
      });
    }
  }

  // 7. Completeness checks
  if (plan.schedule.length < 3) {
    issues.push({
      id: nextId("det-complete-schedule"),
      severity: "critical",
      area: "schedule",
      source: "deterministic",
      issue: `Schedule is incomplete: found ${plan.schedule.length} items, minimum required is 3.`,
      fixInstruction:
        "Expand the schedule to at least 3 distinct, non-overlapping items.",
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
        "Expand the budget to at least 3 realistic line items including a protected contingency reserve.",
    });
  }

  if (plan.checklist.length < 4) {
    issues.push({
      id: nextId("det-complete-checklist"),
      severity: "critical",
      area: "checklist",
      source: "deterministic",
      issue: `Checklist is incomplete: found ${plan.checklist.length} items, minimum required is 4.`,
      fixInstruction: `Expand the checklist to at least 4 actionable tasks within [${todayDate}, ${input.date}].`,
    });
  }

  return issues;
}

/**
 * Deterministic post-revision safety net & normalizer:
 * 1) Snaps timestamps to 5-minute increments, injects missing meal slot if crossed,
 *    anchors main schedule strictly to [startTime, startTime + durationHours] (with T-45m setup before startTime)
 *    with ZERO overlaps and ZERO gaps.
 * 2) Clamps checklist dueDates cleanly inside [todayDate, input.date] and enforces Outdoor / Veg / AV tasks.
 * 3) Reconciles integer budget costs to sum EXACTLY to input.budget while protecting Contingency Reserve (>=5% or >=10% Outdoor).
 */
export function enforceZeroOverlapsAndMath(
  input: EventInput,
  plan: EventPlan,
  todayDate: string = getTodayISODate()
): { plan: EventPlan; autoRepairs: string[] } {
  const autoRepairs: string[] = [];
  const { anchorStartMin, anchorEndMin, setupFloorMin } =
    getEventWindowMinutes(input);
  const programDuration = Math.max(30, anchorEndMin - anchorStartMin);

  // 1. Schedule normalization: separate optional leading setup from main program slots
  const workingSchedule = plan.schedule.map((slot, idx) => ({ ...slot, _idx: idx }));

  const crossedMeals = getCrossedMealWindows(input.startTime, input.durationHours);
  if (crossedMeals.length > 0 && !scheduleHasMealSlot(workingSchedule)) {
    const mealLabel = crossedMeals.includes("lunch")
      ? "Lunch & Refreshment Break"
      : "Dinner & Refreshment Break";
    workingSchedule.splice(Math.floor(workingSchedule.length / 2), 0, {
      id: `sch-meal-auto`,
      startTime: crossedMeals.includes("lunch") ? "13:00" : "20:00",
      endTime: crossedMeals.includes("lunch") ? "13:45" : "20:45",
      title: mealLabel,
      owner: "Catering Lead",
      category: "break",
      notes: "Dedicated service break with veg & allergen-labeled stations.",
      _idx: 999,
    });
    autoRepairs.push(
      `Injected "${mealLabel}" because event crosses the ${crossedMeals.join("/")} meal window.`
    );
  }

  // Sort chronologically first
  workingSchedule.sort((a, b) => {
    const aStart = parseTimeToMinutes(a.startTime) ?? 9999;
    const bStart = parseTimeToMinutes(b.startTime) ?? 9999;
    return aStart - bStart || a._idx - b._idx;
  });

  // Allow at most 45 min total of leading "setup" before anchorStartMin if anchorStartMin >= 15
  const leadingSetup: typeof workingSchedule = [];
  const mainProgram: typeof workingSchedule = [];

  let seenNonSetup = false;
  for (const item of workingSchedule) {
    if (!seenNonSetup && item.category === "setup" && anchorStartMin >= 15) {
      leadingSetup.push(item);
    } else {
      seenNonSetup = true;
      mainProgram.push(item);
    }
  }

  if (mainProgram.length === 0 && leadingSetup.length > 0) {
    mainProgram.push(leadingSetup.pop()!);
  }

  const repairedSchedule: ScheduleItem[] = [];

  // Pack leading setup right before anchorStartMin (capped to T-45m max, 5-min increments)
  if (leadingSetup.length > 0) {
    const maxSetupAvailable = Math.min(45, anchorStartMin - setupFloorMin);
    const totalRequestedSetup = leadingSetup.reduce((sum, s) => {
      const st = parseTimeToMinutes(s.startTime);
      const en = parseTimeToMinutes(s.endTime);
      const rawDur = st !== null && en !== null && en > st ? en - st : 30;
      return sum + Math.max(15, snapMinutesToFive(rawDur));
    }, 0);
    const actualSetupTotal = Math.max(
      15,
      Math.min(maxSetupAvailable, snapMinutesToFive(totalRequestedSetup))
    );
    let setupCursor = snapMinutesToFive(anchorStartMin - actualSetupTotal);
    leadingSetup.forEach((slot, idx) => {
      const endCursor =
        idx === leadingSetup.length - 1
          ? anchorStartMin
          : Math.min(
              anchorStartMin,
              setupCursor +
                Math.max(
                  15,
                  snapMinutesToFive(actualSetupTotal / leadingSetup.length)
                )
            );
      const newStart = minutesToTime(setupCursor);
      const newEnd = minutesToTime(endCursor);
      if (slot.startTime !== newStart || slot.endTime !== newEnd) {
        autoRepairs.push(
          `Anchored setup "${slot.title}" to T-buffer (${newStart}–${newEnd}).`
        );
      }
      const { _idx: _omit, ...cleanSlot } = slot;
      void _omit;
      repairedSchedule.push({
        ...cleanSlot,
        startTime: newStart,
        endTime: newEnd,
      });
      setupCursor = endCursor;
    });
  }

  // Pack main program slots strictly inside [anchorStartMin, anchorEndMin] in 5-min units with ZERO gaps/overlaps
  const minSlotDur = programDuration >= mainProgram.length * 15 ? 15 : 5;
  const rawDurations = mainProgram.map((slot) => {
    const st = parseTimeToMinutes(slot.startTime);
    const en = parseTimeToMinutes(slot.endTime);
    const d = st !== null && en !== null && en > st ? en - st : 45;
    return Math.max(minSlotDur, snapMinutesToFive(d));
  });

  const rawSum = rawDurations.reduce((s, d) => s + d, 0);
  const scaledDurations = rawDurations.map((d) =>
    Math.max(minSlotDur, snapMinutesToFive((d / rawSum) * programDuration))
  );

  // Adjust remainder in 5-min steps on the largest main slot (or last slot)
  let scaledSum = scaledDurations.reduce((s, d) => s + d, 0);
  let targetIdx = mainProgram.findIndex((s) => s.category === "main");
  if (targetIdx < 0) targetIdx = 0;

  while (scaledSum !== programDuration) {
    const diff = programDuration - scaledSum;
    if (diff > 0) {
      scaledDurations[targetIdx] += 5;
      scaledSum += 5;
    } else {
      // Find largest slot > minSlotDur to reduce by 5m
      const reducibleIdx = scaledDurations.reduce(
        (bestIdx, dur, i) =>
          dur > minSlotDur && dur >= scaledDurations[bestIdx] ? i : bestIdx,
        0
      );
      if (scaledDurations[reducibleIdx] <= minSlotDur) break;
      scaledDurations[reducibleIdx] -= 5;
      scaledSum -= 5;
    }
  }

  let cursor = anchorStartMin;
  mainProgram.forEach((slot, idx) => {
    const dur =
      idx === mainProgram.length - 1
        ? Math.max(5, anchorEndMin - cursor)
        : scaledDurations[idx];
    const nextEnd = Math.min(anchorEndMin, cursor + dur);
    const newStart = minutesToTime(cursor);
    const newEnd = minutesToTime(nextEnd);

    if (slot.startTime !== newStart || slot.endTime !== newEnd) {
      autoRepairs.push(
        `Aligned "${slot.title}" to 5-min grid (${newStart}–${newEnd}) within ${input.startTime}–${minutesToTime(anchorEndMin)}.`
      );
    }

    const { _idx: _omit, ...cleanSlot } = slot;
    void _omit;
    repairedSchedule.push({
      ...cleanSlot,
      startTime: newStart,
      endTime: newEnd,
    });
    cursor = nextEnd;
  });

  // 2. Checklist date bounds clamping + Outdoor / Veg / AV enforcement
  const safeMinDate = todayDate <= input.date ? todayDate : input.date;
  const repairedChecklist: ChecklistItem[] = plan.checklist.map((task) => {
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

  if (
    input.venueSetting === "Outdoor" &&
    !checklistHasOutdoorBackup(repairedChecklist)
  ) {
    repairedChecklist.push({
      id: "chk-outdoor-weather-auto",
      task: "Confirm rain shelter canopy / indoor backup hall for Outdoor weather risk",
      phase: "week-of",
      dueDate: safeMinDate,
      owner: "Venue Ops Lead",
      priority: "critical",
    });
    autoRepairs.push(
      "Added Outdoor weather/rain backup task to checklist."
    );
  }

  if (
    input.constraints.includes("veg_dietary") &&
    !checklistHasVegDietary(repairedChecklist)
  ) {
    repairedChecklist.push({
      id: "chk-veg-dietary-auto",
      task: "Verify strict vegetarian catering prep and allergen/dietary food labels",
      phase: "day-before",
      dueDate: input.date,
      owner: "Catering Lead",
      priority: "critical",
    });
    autoRepairs.push(
      "Added Veg/Dietary kitchen & labeling verification task to checklist."
    );
  }

  if (
    input.constraints.includes("av_heavy") &&
    !checklistHasAvCheck(repairedChecklist)
  ) {
    repairedChecklist.push({
      id: "chk-av-check-auto",
      task: "Run full AV, mic, projector soundcheck and test backup power/Wi-Fi",
      phase: "event-day",
      dueDate: input.date,
      owner: "AV Tech Lead",
      priority: "critical",
    });
    autoRepairs.push(
      "Added AV/soundcheck and backup power verification task to checklist."
    );
  }

  // 3. Budget integer enforcement + Contingency reserve + Exact 100% cap reconciliation
  const repairedBudget: BudgetItem[] = plan.budget.map((item) => {
    if (!Number.isFinite(item.estimatedCost) || item.estimatedCost <= 0) {
      const fallbackCost = Math.max(1, Math.round(input.budget * 0.03));
      autoRepairs.push(
        `Replaced invalid cost (${item.estimatedCost}) on "${item.item}" with ${fallbackCost} ${input.currency}.`
      );
      return { ...item, estimatedCost: fallbackCost };
    }
    return { ...item, estimatedCost: Math.round(item.estimatedCost) };
  });

  const requiredReservePct = getRequiredReservePct(input);
  const minReserve = Math.ceil(input.budget * (requiredReservePct / 100));
  let reserveItem = findContingencyReserveItem(repairedBudget);

  if (!reserveItem) {
    repairedBudget.push({
      id: "bud-reserve-auto",
      category: "Contingency",
      item: "Protected Contingency Reserve",
      estimatedCost: minReserve,
      basis: `${requiredReservePct}% ${input.venueSetting === "Outdoor" ? "Outdoor weather " : ""}buffer`,
      priority: "must-have",
    });
    reserveItem = repairedBudget[repairedBudget.length - 1];
    autoRepairs.push(
      `Added protected ${requiredReservePct}% Contingency Reserve (${minReserve} ${input.currency}).`
    );
  } else if (reserveItem.estimatedCost < minReserve) {
    const oldRes = reserveItem.estimatedCost;
    reserveItem.estimatedCost = minReserve;
    autoRepairs.push(
      `Raised contingency reserve from ${oldRes} to ${minReserve} ${input.currency} (${requiredReservePct}% rule).`
    );
  }

  const reserveId = reserveItem.id;
  let currentSum = repairedBudget.reduce((s, b) => s + b.estimatedCost, 0);

  if (currentSum !== input.budget && repairedBudget.length > 0) {
    const delta = input.budget - currentSum;
    if (delta > 0) {
      // Under budget -> reconcile exact remainder into Contingency Reserve (or largest item)
      const targetIdxCap = repairedBudget.findIndex((b) => b.id === reserveId);
      const idxToBump = targetIdxCap >= 0 ? targetIdxCap : 0;
      repairedBudget[idxToBump] = {
        ...repairedBudget[idxToBump],
        estimatedCost: repairedBudget[idxToBump].estimatedCost + delta,
      };
      autoRepairs.push(
        `Reconciled unallocated ${delta} ${input.currency} into "${repairedBudget[idxToBump].item}" for exact 100% cap parity.`
      );
    } else {
      // Over budget -> trim non-reserve items proportionally first while respecting reserve minimum
      const excess = Math.abs(delta);
      const nonReserve = repairedBudget
        .map((b, idx) => ({ idx, cost: b.estimatedCost }))
        .filter((c) => repairedBudget[c.idx].id !== reserveId && c.cost > 1)
        .sort((a, b) => b.cost - a.cost);

      const nonReservePool = nonReserve.reduce((s, c) => s + (c.cost - 1), 0);
      let remainingTrim = excess;

      if (nonReservePool > 0) {
        for (const c of nonReserve) {
          if (remainingTrim <= 0) break;
          const avail = repairedBudget[c.idx].estimatedCost - 1;
          const share = Math.min(
            avail,
            Math.max(1, Math.round((avail / nonReservePool) * excess))
          );
          const applied = Math.min(remainingTrim, share);
          repairedBudget[c.idx] = {
            ...repairedBudget[c.idx],
            estimatedCost: repairedBudget[c.idx].estimatedCost - applied,
          };
          remainingTrim -= applied;
        }
        // Second sweep on non-reserve if rounding left remainder
        for (const c of nonReserve) {
          if (remainingTrim <= 0) break;
          const avail = repairedBudget[c.idx].estimatedCost - 1;
          const applied = Math.min(remainingTrim, avail);
          if (applied > 0) {
            repairedBudget[c.idx] = {
              ...repairedBudget[c.idx],
              estimatedCost: repairedBudget[c.idx].estimatedCost - applied,
            };
            remainingTrim -= applied;
          }
        }
      }

      // If still over (extreme edge case where reserve alone > budget), trim reserve cleanly to fit
      if (remainingTrim > 0) {
        const resIdx = repairedBudget.findIndex((b) => b.id === reserveId);
        if (resIdx >= 0) {
          const applied = Math.min(
            remainingTrim,
            Math.max(0, repairedBudget[resIdx].estimatedCost - 1)
          );
          repairedBudget[resIdx] = {
            ...repairedBudget[resIdx],
            estimatedCost: repairedBudget[resIdx].estimatedCost - applied,
          };
        }
      }

      currentSum = repairedBudget.reduce((s, b) => s + b.estimatedCost, 0);
      autoRepairs.push(
        `Rebalanced ${excess} ${input.currency} excess so exact allocated total equals ${currentSum} ${input.currency}.`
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
 * Computes a transparent 4-Pillar Deterministic Confidence Score (0-100):
 * 1. Budget Math & Reserve (30%)
 * 2. Schedule Feasibility (25%)
 * 3. Task Completeness (25%)
 * 4. Risk & Audit Clearance (20%)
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
  const hasUnreconciled = remainingDeterministicIssues.some(
    (i) => i.area === "budget" && i.issue.includes("unallocated")
  );
  const hasInvalidCost = remainingDeterministicIssues.some(
    (i) => i.area === "budget" && i.issue.includes("invalid cost")
  );
  const hasContingencyGap = remainingDeterministicIssues.some(
    (i) => i.area === "budget" && i.issue.includes("contingency reserve")
  );
  const reserveItem = findContingencyReserveItem(plan.budget);

  if (hasBudgetOverflow) budgetScore -= 55;
  if (hasInvalidCost) budgetScore -= 35;
  if (hasUnreconciled) budgetScore -= 10;
  if (hasContingencyGap) budgetScore -= 18;
  if (plan.budget.length < 3) budgetScore -= 25;
  budgetScore = Math.max(0, Math.min(100, budgetScore));

  const budgetDetail = hasBudgetOverflow
    ? `Over cap (${plan.totalBudgetAllocated} > ${input.budget})`
    : hasContingencyGap
    ? `Reserve below ${getRequiredReservePct(input)}% target`
    : reserveItem
    ? `100% cap match · reserve ${reserveItem.estimatedCost} ${input.currency}`
    : `100% cap match`;

  // 2. Schedule Feasibility (25%)
  let scheduleScore = 100;
  const scheduleErrors = remainingDeterministicIssues.filter(
    (i) => i.area === "schedule"
  );
  scheduleScore -= scheduleErrors.length * 40;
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
      ? `${scheduleErrors.length} schedule check(s) remaining`
      : `0 overlaps · 5-min grid across ${plan.schedule.length} blocks`;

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
      ? `${checklistErrors.length} checklist rule issue(s)`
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
