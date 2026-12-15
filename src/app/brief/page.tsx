"use client";

import { useRouter } from "next/navigation";
import {
  Building2,
  Play,
  RotateCcw,
  Scissors,
  Sparkles,
  Square,
  Trees,
  Users,
  X,
  Zap,
  ZapOff,
} from "lucide-react";
import { StationeryBarcode } from "@/components/EditorialIllustrations";
import { useEventKit } from "@/context/EventKitContext";
import { formatCurrency } from "@/lib/export";
import {
  addDaysISO,
  CONSTRAINT_CHIPS,
  CURRENCY_OPTIONS,
  JUDGE_PRESETS,
  type ShockKind,
  VENUE_OPTIONS,
} from "@/lib/presets";
import type {
  EventConstraint,
  SupportedCurrency,
  VenueSetting,
} from "@/lib/types";
import { formatDisplayTime12h, getRequiredReservePct } from "@/lib/validator";

function diffDaysBetweenIso(fromIso: string, toIso: string): number | null {
  if (!fromIso || !toIso) return null;
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return null;
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86_400_000);
}

function VenueIcon({ setting }: { setting: VenueSetting }) {
  if (setting === "Indoor") {
    return <Building2 className="w-4 h-4" aria-hidden="true" />;
  }
  if (setting === "Outdoor") {
    return <Trees className="w-4 h-4" aria-hidden="true" />;
  }
  return <Sparkles className="w-4 h-4" aria-hidden="true" />;
}

export default function EventBriefPage() {
  const router = useRouter();
  const {
    todayIso,
    eventInputs,
    activeInput,
    setEventInputs,
    agentStreamState,
    runPlanningCrew,
    applyCrisisScenario,
    cancelRun,
    resetPlan,
  } = useEventKit();

  const budgetPerGuest =
    eventInputs.guests > 0 && eventInputs.budget > 0
      ? eventInputs.budget / eventInputs.guests
      : 0;
  const daysRemaining = diffDaysBetweenIso(todayIso, eventInputs.date);
  const requiredReservePct = getRequiredReservePct(eventInputs);
  const minReserveAmount = Math.ceil(
    eventInputs.budget * (requiredReservePct / 100)
  );

  const toggleConstraint = (constraint: EventConstraint) => {
    setEventInputs((prev) => {
      const exists = prev.constraints.includes(constraint);
      return {
        ...prev,
        constraints: exists
          ? prev.constraints.filter((c) => c !== constraint)
          : [...prev.constraints, constraint],
      };
    });
  };

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    void runPlanningCrew(eventInputs);
    router.push("/war-room");
  };

  const handleStressTest = (shock: ShockKind) => {
    void applyCrisisScenario(shock);
    router.push("/war-room");
  };

  const cutBudget = Math.max(1000, Math.round(activeInput.budget * 0.8));
  const surgedGuests = Math.max(
    activeInput.guests + 10,
    Math.round(activeInput.guests * 1.5)
  );

  return (
    <div className="space-y-8">
      {/* Page Header */}
      <header className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-dashed border-[#CFC4B0] pb-5">
        <div>
          <div className="font-mono text-[11px] uppercase tracking-[0.16em] text-[#264638] font-semibold">
            02 · Requisition &amp; Registration
          </div>
          <h1 className="font-serif-display text-3xl sm:text-4xl font-semibold text-[#1E241E] mt-1">
            Event Brief &amp;{" "}
            <em className="italic font-normal text-[#B4563F]">Conditions</em>
          </h1>
          <p className="text-[15px] text-[#4F574E] mt-1 max-w-2xl">
            Configure your event parameters on the requisition slip below.
            Launching sends the brief live to Aarav, Maya, and Vikram in the
            War Room.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-mono uppercase tracking-wider text-[#4F574E] mr-1">
            Prefill:
          </span>
          {JUDGE_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() =>
                setEventInputs({
                  eventType: preset.eventType,
                  date: addDaysISO(todayIso, preset.daysAhead),
                  startTime: preset.startTime,
                  durationHours: preset.durationHours,
                  venueSetting: preset.venueSetting,
                  budget: preset.budget,
                  currency: preset.currency,
                  guests: preset.guests,
                  constraints: [...preset.constraints],
                  context: preset.context,
                })
              }
              className="ed-press px-2.5 py-1 rounded-lg border border-[#CFC4B0] bg-[#F7F2E8] hover:bg-[#E5DCCB] text-[12px] font-medium text-[#1E241E] cursor-pointer"
            >
              {preset.label}
            </button>
          ))}
        </div>
      </header>

      {/* Asymmetric 2-Column Editorial Composition: 7-col Form Ticket + 5-col Live Preview Stub */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start">
        {/* LEFT (7 cols): Production Requisition Form */}
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-7 ed-ticket ed-notch-left ed-notch-right rounded-2xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#CFC4B0] pb-4">
            <div>
              <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#4F574E]">
                SERIAL · REQ-01
              </span>
              <h2 className="font-serif-display text-xl font-semibold text-[#1E241E]">
                Production Parameters
              </h2>
            </div>
            <button
              type="button"
              onClick={resetPlan}
              className="ed-press inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-[#CFC4B0] bg-[#EFE8DC] hover:bg-[#E5DCCB] text-[12px] font-semibold text-[#4F574E] hover:text-[#1E241E] cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Reset Sample</span>
            </button>
          </div>

          {/* Event Type */}
          <div>
            <label
              htmlFor="brief-event-type"
              className="block text-[13px] font-semibold text-[#1E241E] mb-1.5"
            >
              Event Type / Title
            </label>
            <input
              id="brief-event-type"
              type="text"
              required
              value={eventInputs.eventType}
              onChange={(e) =>
                setEventInputs((prev) => ({
                  ...prev,
                  eventType: e.target.value,
                }))
              }
              placeholder="e.g. College Tech Fest, Design Summit, Milestone Birthday"
              className="w-full h-11 px-3.5 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[15px] text-[#1E241E] placeholder:text-[#4F574E]/60 focus:outline-none focus:border-[#264638] focus:bg-[#F7F2E8]"
            />
          </div>

          {/* Date & Guest Count */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="brief-date"
                className="block text-[13px] font-semibold text-[#1E241E] mb-1.5"
              >
                Event Date
              </label>
              <input
                id="brief-date"
                type="date"
                required
                min={todayIso || undefined}
                value={eventInputs.date}
                onChange={(e) =>
                  setEventInputs((prev) => ({ ...prev, date: e.target.value }))
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[15px] font-mono tabular-nums text-[#1E241E] focus:outline-none focus:border-[#264638] focus:bg-[#F7F2E8]"
              />
            </div>

            <div>
              <label
                htmlFor="brief-guests"
                className="block text-[13px] font-semibold text-[#1E241E] mb-1.5"
              >
                Expected Guests
              </label>
              <input
                id="brief-guests"
                type="number"
                required
                min={1}
                step={1}
                value={eventInputs.guests || ""}
                onChange={(e) =>
                  setEventInputs((prev) => ({
                    ...prev,
                    guests: Math.max(
                      0,
                      Math.round(Number(e.target.value) || 0)
                    ),
                  }))
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[15px] font-mono tabular-nums text-[#1E241E] focus:outline-none focus:border-[#264638] focus:bg-[#F7F2E8]"
              />
            </div>
          </div>

          {/* Start Time & Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label
                htmlFor="brief-start-time"
                className="block text-[13px] font-semibold text-[#1E241E] mb-1.5"
              >
                Start Time (24-Hour)
              </label>
              <input
                id="brief-start-time"
                type="time"
                required
                value={eventInputs.startTime}
                onChange={(e) =>
                  setEventInputs((prev) => ({
                    ...prev,
                    startTime: e.target.value || "10:00",
                  }))
                }
                className="w-full h-11 px-3.5 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[15px] font-mono tabular-nums text-[#1E241E] focus:outline-none focus:border-[#264638] focus:bg-[#F7F2E8]"
              />
            </div>

            <div>
              <label
                htmlFor="brief-duration"
                className="block text-[13px] font-semibold text-[#1E241E] mb-1.5"
              >
                Duration (Hours)
              </label>
              <input
                id="brief-duration"
                type="number"
                required
                min={0.5}
                max={24}
                step={0.5}
                value={eventInputs.durationHours}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  const clamped = Number.isFinite(val)
                    ? Math.max(0.5, Math.min(24, Math.round(val * 2) / 2))
                    : 6;
                  setEventInputs((prev) => ({
                    ...prev,
                    durationHours: clamped,
                  }));
                }}
                className="w-full h-11 px-3.5 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[15px] font-mono tabular-nums text-[#1E241E] focus:outline-none focus:border-[#264638] focus:bg-[#F7F2E8]"
              />
            </div>
          </div>

          {/* Hard Budget Cap + Currency */}
          <div>
            <label
              htmlFor="brief-budget"
              className="block text-[13px] font-semibold text-[#1E241E] mb-1.5"
            >
              Hard Budget Cap &amp; Currency
            </label>
            <div className="flex">
              <select
                aria-label="Currency"
                value={eventInputs.currency}
                onChange={(e) =>
                  setEventInputs((prev) => ({
                    ...prev,
                    currency: e.target.value as SupportedCurrency,
                  }))
                }
                className="h-11 px-3.5 rounded-l-xl border border-r-0 border-[#CFC4B0] bg-[#E5DCCB] text-[13px] font-mono font-bold text-[#1E241E] focus:outline-none focus:border-[#264638]"
              >
                {CURRENCY_OPTIONS.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
              <input
                id="brief-budget"
                type="number"
                required
                min={1}
                step={1}
                value={eventInputs.budget || ""}
                onChange={(e) =>
                  setEventInputs((prev) => ({
                    ...prev,
                    budget: Math.max(
                      0,
                      Math.round(Number(e.target.value) || 0)
                    ),
                  }))
                }
                className="w-full h-11 px-3.5 rounded-r-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[15px] font-mono tabular-nums text-[#1E241E] focus:outline-none focus:border-[#264638] focus:bg-[#F7F2E8]"
              />
            </div>
          </div>

          {/* Venue Setting */}
          <div>
            <span className="block text-[13px] font-semibold text-[#1E241E] mb-1.5">
              Venue Setting
            </span>
            <div
              className="grid grid-cols-3 gap-2.5"
              role="group"
              aria-label="Venue Setting"
            >
              {VENUE_OPTIONS.map((opt) => {
                const active = eventInputs.venueSetting === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      setEventInputs((prev) => ({
                        ...prev,
                        venueSetting: opt.value,
                      }))
                    }
                    className={`ed-press px-3 py-2.5 rounded-xl border text-left cursor-pointer ${
                      active
                        ? "bg-[#D8E3DA] border-[#264638] text-[#264638]"
                        : "bg-[#EFE8DC]/60 border-[#CFC4B0] text-[#4F574E] hover:bg-[#E5DCCB] hover:text-[#1E241E]"
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-[13px] font-bold">
                      <VenueIcon setting={opt.value} />
                      <span>{opt.label}</span>
                    </div>
                    <div className="text-[11px] opacity-80 mt-0.5 truncate">
                      {opt.note}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Operational Constraint Chips */}
          <div>
            <span className="block text-[13px] font-semibold text-[#1E241E] mb-1.5">
              Hard Operational Constraints
            </span>
            <div className="flex flex-wrap gap-2">
              {CONSTRAINT_CHIPS.map((chip) => {
                const active = eventInputs.constraints.includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleConstraint(chip.id)}
                    className={`ed-press px-3.5 py-1.5 rounded-full border text-[13px] font-semibold cursor-pointer ${
                      active
                        ? "bg-[#D9E4DD] border-[#3A5F4D] text-[#264638]"
                        : "bg-[#EFE8DC]/70 border-[#CFC4B0] text-[#4F574E] hover:bg-[#E5DCCB] hover:text-[#1E241E]"
                    }`}
                  >
                    {active ? `✓ ${chip.label}` : `+ ${chip.label}`}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Venue & Vibe Notes */}
          <div>
            <label
              htmlFor="brief-context"
              className="block text-[13px] font-semibold text-[#1E241E] mb-1.5"
            >
              Venue &amp; Vibe Notes (Optional)
            </label>
            <div className="relative">
              <input
                id="brief-context"
                type="text"
                value={eventInputs.context ?? ""}
                onChange={(e) =>
                  setEventInputs((prev) => ({
                    ...prev,
                    context: e.target.value,
                  }))
                }
                placeholder="e.g. Campus auditorium + courtyard demos, acoustic set, dietary booths"
                className="w-full h-11 pl-3.5 pr-20 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC]/60 text-[15px] text-[#1E241E] placeholder:text-[#4F574E]/60 focus:outline-none focus:border-[#264638] focus:bg-[#F7F2E8]"
              />
              {eventInputs.context && eventInputs.context.length > 0 && (
                <button
                  type="button"
                  onClick={() =>
                    setEventInputs((prev) => ({ ...prev, context: "" }))
                  }
                  aria-label="Clear venue and vibe notes"
                  className="ed-press absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded-md bg-[#E5DCCB] hover:bg-[#CFC4B0]/60 text-xs font-semibold text-[#1E241E] cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          {/* Form Footer CTA */}
          <div className="border-t border-dashed border-[#CFC4B0] pt-5 flex flex-wrap items-center justify-between gap-3">
            <div className="text-[13px] font-mono text-[#4F574E]">
              5-min grid · Exact 100% math · {requiredReservePct}% reserve floor
            </div>

            {agentStreamState.isStreaming ? (
              <button
                type="button"
                onClick={cancelRun}
                className="ed-press inline-flex items-center gap-2 h-11 px-5 rounded-xl bg-[#F2D6D3] border border-[#9E332B]/45 text-[#9E332B] text-[14px] font-bold cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>
                  Cancel Run ({(agentStreamState.elapsedMs / 1000).toFixed(1)}s)
                </span>
              </button>
            ) : (
              <button
                type="submit"
                className="ed-press inline-flex items-center gap-2 h-11 px-6 rounded-xl bg-[#264638] hover:bg-[#1E392D] text-[#F7F2E8] text-[14px] font-semibold cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Launch Crew → War Room</span>
              </button>
            )}
          </div>
        </form>

        {/* RIGHT (5 cols): Live Ticket Preview Stub */}
        <aside className="lg:col-span-5 space-y-5">
          <div className="ed-ticket rounded-2xl overflow-hidden">
            {/* Ticket Top Band */}
            <div className="bg-[#264638] text-[#F7F2E8] px-6 py-4 flex items-center justify-between">
              <div>
                <div className="font-mono text-[10px] uppercase tracking-[0.18em] opacity-80">
                  ADMISSION &amp; REQUISITION STUB
                </div>
                <div className="font-serif-display text-lg font-semibold mt-0.5 truncate max-w-[260px]">
                  {eventInputs.eventType || "Untitled Event"}
                </div>
              </div>
              <span className="font-mono text-xs px-2.5 py-1 rounded bg-[#F7F2E8]/15 border border-[#F7F2E8]/25">
                {eventInputs.venueSetting.toUpperCase()}
              </span>
            </div>

            {/* Ticket Body */}
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-2 gap-4 font-mono">
                <div>
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#4F574E]">
                    Date
                  </div>
                  <div className="text-[14px] font-bold text-[#1E241E] tabular-nums mt-0.5">
                    {eventInputs.date || "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#4F574E]">
                    Program Window
                  </div>
                  <div className="text-[14px] font-bold text-[#1E241E] tabular-nums mt-0.5">
                    {formatDisplayTime12h(eventInputs.startTime)} ·{" "}
                    {eventInputs.durationHours}h
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#4F574E]">
                    Cost / Guest
                  </div>
                  <div className="text-[16px] font-bold text-[#264638] tabular-nums mt-0.5">
                    {budgetPerGuest > 0
                      ? formatCurrency(budgetPerGuest, eventInputs.currency)
                      : "—"}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-[0.14em] text-[#4F574E]">
                    Prep Window
                  </div>
                  <div
                    className={`text-[16px] font-bold tabular-nums mt-0.5 ${
                      daysRemaining !== null && daysRemaining < 0
                        ? "text-[#9E332B]"
                        : "text-[#3A5F4D]"
                    }`}
                  >
                    {daysRemaining !== null ? `${daysRemaining} days` : "—"}
                  </div>
                </div>
              </div>

              <div className="border-t border-dashed border-[#CFC4B0] pt-4 space-y-2.5">
                <div className="flex items-center justify-between text-[12px] font-mono">
                  <span className="text-[#4F574E]">Budget Cap</span>
                  <span className="font-bold text-[#1E241E] tabular-nums">
                    {formatCurrency(eventInputs.budget, eventInputs.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12px] font-mono">
                  <span className="text-[#4F574E]">
                    Protected Reserve ({requiredReservePct}%)
                  </span>
                  <span className="font-semibold text-[#AE8228] tabular-nums">
                    ≥ {formatCurrency(minReserveAmount, eventInputs.currency)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[12px] font-mono">
                  <span className="text-[#4F574E]">Attendance</span>
                  <span className="font-semibold text-[#1E241E] tabular-nums">
                    {eventInputs.guests} guests
                  </span>
                </div>
              </div>

              <div className="border-t border-dashed border-[#CFC4B0] pt-4 space-y-2">
                <div className="text-[10px] font-mono uppercase tracking-[0.14em] text-[#4F574E]">
                  Active Guardrail Chips
                </div>
                {eventInputs.constraints.length === 0 ? (
                  <p className="text-[13px] text-[#4F574E] italic">
                    Standard constraints only (no special chips toggled).
                  </p>
                ) : (
                  <div className="flex flex-wrap gap-1.5">
                    {eventInputs.constraints.map((c) => {
                      const label =
                        CONSTRAINT_CHIPS.find((ch) => ch.id === c)?.label ?? c;
                      return (
                        <span
                          key={c}
                          className="font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full bg-[#D8E3DA] text-[#264638] border border-[#264638]/25"
                        >
                          {label}
                        </span>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="border-t border-dashed border-[#CFC4B0] pt-4 flex items-center justify-between gap-3">
                <StationeryBarcode
                  serial={`ADMIT-${eventInputs.guests}-${eventInputs.currency}`}
                />
                <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#4F574E] border border-[#CFC4B0] px-2 py-1 rounded">
                  VERIFIED STUB
                </span>
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* Stress-Test Current Conditions Crisis Bar */}
      <section
        className="ed-paper rounded-2xl p-6 space-y-4 border-[#9E332B]/30"
        aria-label="Stress-Test Current Conditions"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#CFC4B0] pb-3.5">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[11px] font-mono font-bold uppercase tracking-[0.14em] text-[#9E332B]">
              <Zap className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Stress-Test Current Conditions</span>
            </div>
            <h2 className="font-serif-display text-xl font-semibold text-[#1E241E] mt-0.5">
              Inject a Live Crisis Scenario
            </h2>
          </div>
          <p className="text-[13.5px] text-[#4F574E]">
            Mutates the active brief and re-runs Vikram &amp; Maya in the War
            Room.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3.5">
          <button
            type="button"
            disabled={agentStreamState.isStreaming}
            onClick={() => handleStressTest("budget_cut")}
            className="ed-press text-left p-4 rounded-xl border border-[#9E332B]/30 bg-[#F2D6D3]/45 hover:bg-[#F2D6D3]/80 cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#9E332B]">
                <Scissors className="w-4 h-4" aria-hidden="true" />
                <span>-20% Budget Cut</span>
              </span>
              <span className="font-mono text-[11px] text-[#9E332B]">SHK-01</span>
            </div>
            <p className="mt-1.5 font-mono text-[12px] text-[#4F574E] tabular-nums">
              {formatCurrency(activeInput.budget, activeInput.currency)} →{" "}
              {formatCurrency(cutBudget, activeInput.currency)}
            </p>
          </button>

          <button
            type="button"
            disabled={agentStreamState.isStreaming}
            onClick={() => handleStressTest("guest_surge")}
            className="ed-press text-left p-4 rounded-xl border border-[#B4563F]/35 bg-[#EEDAD3]/55 hover:bg-[#EEDAD3]/90 cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#B4563F]">
                <Users className="w-4 h-4" aria-hidden="true" />
                <span>+50% Guest Surge</span>
              </span>
              <span className="font-mono text-[11px] text-[#B4563F]">SHK-02</span>
            </div>
            <p className="mt-1.5 font-mono text-[12px] text-[#4F574E] tabular-nums">
              {activeInput.guests} → {surgedGuests} guests
            </p>
          </button>

          <button
            type="button"
            disabled={agentStreamState.isStreaming}
            onClick={() => handleStressTest("switch_outdoor")}
            className="ed-press text-left p-4 rounded-xl border border-[#AE8228]/40 bg-[#EFE2C4]/55 hover:bg-[#EFE2C4]/90 cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#AE8228]">
                <Trees className="w-4 h-4" aria-hidden="true" />
                <span>Switch to Outdoor</span>
              </span>
              <span className="font-mono text-[11px] text-[#AE8228]">SHK-03</span>
            </div>
            <p className="mt-1.5 font-mono text-[12px] text-[#4F574E]">
              Weather backup + ≥10% reserve
            </p>
          </button>

          <button
            type="button"
            disabled={agentStreamState.isStreaming}
            onClick={() => handleStressTest("av_failure")}
            className="ed-press text-left p-4 rounded-xl border border-[#264638]/35 bg-[#D8E3DA]/55 hover:bg-[#D8E3DA]/90 cursor-pointer disabled:opacity-50"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[14px] font-bold text-[#264638]">
                <ZapOff className="w-4 h-4" aria-hidden="true" />
                <span>AV / Power Failure</span>
              </span>
              <span className="font-mono text-[11px] text-[#264638]">SHK-04</span>
            </div>
            <p className="mt-1.5 font-mono text-[12px] text-[#4F574E]">
              Lock UPS, soundcheck &amp; acoustic plan
            </p>
          </button>
        </div>
      </section>
    </div>
  );
}
