"use client";

import {
  ArrowRight,
  Building2,
  Cake,
  Clock,
  Cpu,
  Laptop,
  PencilLine,
  Play,
  Sparkles,
  Square,
  Trees,
  Users,
  X,
} from "lucide-react";
import {
  AGENT_PERSONAS,
  AgentAvatar,
  type AgentRole,
} from "@/components/AgentAvatar";
import { formatCurrency } from "@/lib/export";
import type {
  EventConstraint,
  EventInput,
  SupportedCurrency,
  VenueSetting,
} from "@/lib/types";

export interface JudgePreset {
  id: string;
  label: string;
  story: string;
  difficultyStamp: string;
  stampTone: "tight" | "balanced" | "sprint";
  eventType: string;
  daysAhead: number;
  startTime: string;
  durationHours: number;
  venueSetting: VenueSetting;
  budget: number;
  currency: SupportedCurrency;
  guests: number;
  constraints: EventConstraint[];
  context: string;
}

export const JUDGE_PRESETS: JudgePreset[] = [
  {
    id: "tech-fest",
    label: "College Tech Fest",
    story:
      "300 students across auditorium & courtyard for a 9-hour hackathon—stretch every rupee for AV, lunch break, and stage ops.",
    difficultyStamp: "TIGHT · ₹133/GUEST",
    stampTone: "tight",
    eventType: "College Tech Fest",
    daysAhead: 14,
    startTime: "09:00",
    durationHours: 9,
    venueSetting: "Hybrid",
    budget: 40000,
    currency: "INR",
    guests: 300,
    constraints: ["tight_budget", "av_heavy"],
    context:
      "Campus auditorium + courtyard demos, 1-day hackathon & tech talks",
  },
  {
    id: "ai-workshop",
    label: "AI Hands-On Workshop",
    story:
      "60 builders bringing laptops into a college lab—requires extension boards, Wi-Fi failover, lunch break, and clear runbook.",
    difficultyStamp: "MODERATE · ₹250/GUEST",
    stampTone: "balanced",
    eventType: "AI Hands-On Workshop",
    daysAhead: 10,
    startTime: "10:00",
    durationHours: 5,
    venueSetting: "Indoor",
    budget: 15000,
    currency: "INR",
    guests: 60,
    constraints: ["av_heavy", "first_time_organizers"],
    context:
      "College computer lab, heavy laptop power & projector setup, working lunch",
  },
  {
    id: "birthday",
    label: "Tight-Budget Birthday",
    story:
      "40 guests on an outdoor home terrace in 5 days flat—strict veg dinner, fairy lights, weather backup, and zero overrun.",
    difficultyStamp: "OUTDOOR · 5D · ₹200/GUEST",
    stampTone: "sprint",
    eventType: "Tight-Budget Birthday",
    daysAhead: 5,
    startTime: "18:00",
    durationHours: 4.5,
    venueSetting: "Outdoor",
    budget: 8000,
    currency: "INR",
    guests: 40,
    constraints: ["veg_dietary", "tight_budget"],
    context: "Home terrace evening celebration with acoustic playlist & veg dinner",
  },
];

const VENUE_OPTIONS: Array<{
  value: VenueSetting;
  label: string;
  Icon: typeof Building2;
}> = [
  { value: "Indoor", label: "Indoor", Icon: Building2 },
  { value: "Outdoor", label: "Outdoor", Icon: Trees },
  { value: "Hybrid", label: "Hybrid", Icon: Sparkles },
];

const CONSTRAINT_CHIPS: Array<{
  id: EventConstraint;
  label: string;
}> = [
  { id: "veg_dietary", label: "Veg / Dietary" },
  { id: "tight_budget", label: "Tight Budget" },
  { id: "av_heavy", label: "AV Heavy" },
  { id: "first_time_organizers", label: "First-Time Organizers" },
];

interface CommandPanelProps {
  formState: EventInput;
  activeInput: EventInput | null;
  todayIso: string;
  isStreaming: boolean;
  isCollapsed: boolean;
  isPresetContext: boolean;
  elapsedMs: number;
  onChange: (next: EventInput, nextIsPresetContext?: boolean) => void;
  onSubmit: (input: EventInput) => void;
  onSelectPreset: (preset: JudgePreset) => void;
  onToggleCollapse: () => void;
  onCancel: () => void;
}

function diffDaysBetweenIso(fromIso: string, toIso: string): number | null {
  if (!fromIso || !toIso) return null;
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return null;
  const fromMs = Date.UTC(fy, fm - 1, fd);
  const toMs = Date.UTC(ty, tm - 1, td);
  return Math.round((toMs - fromMs) / 86_400_000);
}

function PresetIcon({ id }: { id: string }) {
  if (id === "tech-fest") {
    return <Cpu className="w-5 h-5 text-[#22D3EE]" aria-hidden="true" />;
  }
  if (id === "ai-workshop") {
    return <Laptop className="w-5 h-5 text-[#34D399]" aria-hidden="true" />;
  }
  return <Cake className="w-5 h-5 text-[#FF2E93]" aria-hidden="true" />;
}

const CREW_ORDER: AgentRole[] = ["mastermind", "workhorse", "advocate"];

export function CommandPanel({
  formState,
  activeInput,
  todayIso,
  isStreaming,
  isCollapsed,
  isPresetContext,
  elapsedMs,
  onChange,
  onSubmit,
  onSelectPreset,
  onToggleCollapse,
  onCancel,
}: CommandPanelProps) {
  const budgetPerGuest =
    formState.guests > 0 && formState.budget > 0
      ? formState.budget / formState.guests
      : 0;
  const daysRemaining = diffDaysBetweenIso(todayIso, formState.date);
  const ribbonInput = activeInput ?? formState;

  const handleFormSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    onSubmit(formState);
  };

  const handleEventTypeChange = (value: string) => {
    if (isPresetContext) {
      onChange({ ...formState, eventType: value, context: "" }, false);
    } else {
      onChange({ ...formState, eventType: value });
    }
  };

  const handleContextChange = (value: string) => {
    onChange({ ...formState, context: value }, false);
  };

  const handleClearContext = () => {
    onChange({ ...formState, context: "" }, false);
  };

  const toggleConstraint = (constraint: EventConstraint) => {
    const exists = formState.constraints.includes(constraint);
    const nextConstraints = exists
      ? formState.constraints.filter((c) => c !== constraint)
      : [...formState.constraints, constraint];
    onChange({ ...formState, constraints: nextConstraints });
  };

  if (isCollapsed) {
    return (
      <section
        className="tp-glass rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
        aria-label="Active Event Context Ribbon"
      >
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[15px]">
          <span className="inline-flex items-center px-2.5 py-0.5 rounded-md text-xs font-mono font-bold uppercase tracking-wider bg-cyan-400/12 text-[#22D3EE] border border-cyan-400/30">
            Active Brief
          </span>
          <span className="font-bold text-white">{ribbonInput.eventType}</span>
          <span className="text-white/25" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-[14px] text-[#CBD5E1]">
            {ribbonInput.date} @ {ribbonInput.startTime} ({ribbonInput.durationHours}h)
          </span>
          <span className="text-white/25" aria-hidden="true">
            ·
          </span>
          <span className="text-[13px] font-mono font-semibold px-2 py-0.5 rounded bg-white/10 text-white border border-white/15">
            {ribbonInput.venueSetting}
          </span>
          <span className="text-white/25" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-[14px] font-semibold text-white">
            {ribbonInput.guests} Guests
          </span>
          <span className="text-white/25" aria-hidden="true">
            ·
          </span>
          <span className="font-mono tabular-nums text-[14px] font-bold text-[#34D399]">
            {formatCurrency(ribbonInput.budget, ribbonInput.currency)}
          </span>
        </div>

        <div className="flex items-center gap-2.5">
          {isStreaming && (
            <button
              type="button"
              onClick={onCancel}
              className="tp-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-400/40 bg-rose-500/15 text-[#FB7185] hover:bg-rose-500/25 text-[13px] font-semibold cursor-pointer"
            >
              <Square className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
              <span>Stop ({(elapsedMs / 1000).toFixed(1)}s)</span>
            </button>
          )}
          <button
            type="button"
            onClick={onToggleCollapse}
            className="tp-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 hover:border-cyan-400/40 text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] cursor-pointer"
          >
            <PencilLine className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
            <span>Edit Brief</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-start"
      aria-labelledby="command-panel-heading"
    >
      {/* LEFT (7 cols): Bold Hero + 3 One-Click Scenario Cards */}
      <div className="lg:col-span-7 space-y-6">
        <div className="space-y-3.5">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/5 border border-cyan-400/30 text-[#22D3EE] text-xs font-mono font-bold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span>3-Agent Live Debate Room</span>
          </div>

          <h1
            id="command-panel-heading"
            className="text-4xl sm:text-5xl font-extrabold tracking-tight text-white leading-[1.08]"
          >
            Don&apos;t trust one AI with your event.{" "}
            <span className="bg-gradient-to-r from-[#00E5FF] via-[#8B5CF6] to-[#FF2E93] bg-clip-text text-transparent">
              Put three in a room.
            </span>
          </h1>

          <p className="text-base text-[#CBD5E1] leading-relaxed max-w-2xl">
            Most planners invent fantasy budgets and overlapping schedules.{" "}
            <strong className="text-[#22D3EE]">Aarav</strong> sets the rules,{" "}
            <strong className="text-[#34D399]">Maya</strong> builds the flow,
            and <strong className="text-[#FB7185]">Vikram</strong> stress-tests
            every rupee before you ship.
          </p>
        </div>

        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
              One-Click Live Scenarios
            </h2>
            {activeInput && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="text-sm font-semibold text-[#22D3EE] hover:underline cursor-pointer"
              >
                Return to Active Studio ↑
              </button>
            )}
          </div>

          <div className="space-y-3">
            {JUDGE_PRESETS.map((preset) => {
              const stampClass =
                preset.stampTone === "tight"
                  ? "bg-rose-500/15 text-[#FB7185] border-rose-400/40"
                  : preset.stampTone === "sprint"
                  ? "bg-fuchsia-500/15 text-fuchsia-300 border-fuchsia-400/40"
                  : "bg-cyan-400/12 text-[#22D3EE] border-cyan-400/35";

              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => onSelectPreset(preset)}
                  className="tp-press tp-glass group w-full text-left rounded-2xl p-5 hover:-translate-y-0.5 hover:border-cyan-400/45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] cursor-pointer relative overflow-hidden"
                >
                  <div
                    className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#00E5FF]/60 via-[#8B5CF6]/60 to-[#FF2E93]/60 opacity-0 group-hover:opacity-100 transition-opacity"
                    aria-hidden="true"
                  />
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="flex items-center gap-3.5">
                      <span className="p-2.5 rounded-xl bg-white/5 border border-white/15">
                        <PresetIcon id={preset.id} />
                      </span>
                      <div>
                        <h3 className="text-lg font-bold text-white">
                          {preset.label}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2.5 mt-0.5 font-mono tabular-nums text-[14px]">
                          <span className="inline-flex items-center gap-1.5 text-white font-medium">
                            <Users
                              className="w-4 h-4 text-[#CBD5E1]"
                              aria-hidden="true"
                            />
                            {preset.guests} guests
                          </span>
                          <span className="text-white/25">·</span>
                          <span className="font-bold text-[#34D399]">
                            {formatCurrency(preset.budget, preset.currency)}
                          </span>
                          <span className="text-white/25">·</span>
                          <span className="inline-flex items-center gap-1 text-[#CBD5E1]">
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                            {preset.startTime} ({preset.durationHours}h · {preset.venueSetting})
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <span
                        className={`text-xs font-mono font-bold px-2.5 py-1 rounded-md border ${stampClass}`}
                      >
                        {preset.difficultyStamp}
                      </span>
                      <ArrowRight
                        className="w-5 h-5 text-[#CBD5E1] group-hover:text-[#22D3EE] group-hover:translate-x-0.5 transition-transform"
                        aria-hidden="true"
                      />
                    </div>
                  </div>

                  <p className="mt-3 text-[15px] text-[#CBD5E1] leading-relaxed">
                    {preset.story}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* RIGHT (5 cols): Crew Showcase + Structured Event Brief Form */}
      <div className="lg:col-span-5 space-y-5">
        <div className="tp-glass rounded-2xl p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
              Meet Your Crew
            </h2>
            <span className="text-xs font-mono font-bold text-[#34D399]">
              SELF-HOSTED STUDIO
            </span>
          </div>

          <div className="space-y-3">
            {CREW_ORDER.map((role) => {
              const p = AGENT_PERSONAS[role];
              return (
                <div
                  key={role}
                  className="tp-glass-nested flex items-start gap-3.5 p-3.5 rounded-xl"
                >
                  <AgentAvatar agent={role} mood="idle" size="md" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-base font-bold text-white">
                        {p.name}
                      </span>
                      <span
                        className={`text-xs font-mono font-bold px-2 py-0.5 rounded border ${p.badgeClass}`}
                      >
                        {p.role}
                      </span>
                    </div>
                    <p className="mt-1 text-[15px] text-[#CBD5E1] leading-snug">
                      &ldquo;{p.quote}&rdquo;
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <form
          onSubmit={handleFormSubmit}
          className="tp-glass rounded-2xl p-5 sm:p-6 space-y-4"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-bold text-white">
              Plan a Custom Event
            </h2>
            <span className="text-xs font-mono font-bold text-[#22D3EE]">
              STRUCTURED BRIEF
            </span>
          </div>

          <div>
            <label
              htmlFor="event-type"
              className="block text-[13px] font-semibold text-[#CBD5E1] mb-1.5"
            >
              Event Type
            </label>
            <input
              id="event-type"
              type="text"
              required
              value={formState.eventType}
              onChange={(e) => handleEventTypeChange(e.target.value)}
              placeholder="e.g. Mega Wedding, Product Launch, Tech Fest"
              className="w-full h-11 px-3.5 rounded-lg border border-white/15 bg-[#070816]/75 text-[15px] text-white placeholder:text-slate-400 focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-cyan-400/20"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="event-date"
                className="block text-[13px] font-semibold text-[#CBD5E1] mb-1.5"
              >
                Event Date
              </label>
              <input
                id="event-date"
                type="date"
                required
                min={todayIso || undefined}
                value={formState.date}
                onChange={(e) =>
                  onChange({ ...formState, date: e.target.value })
                }
                className="w-full h-11 px-3 rounded-lg border border-white/15 bg-[#070816]/75 text-[15px] font-mono tabular-nums text-white focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>

            <div>
              <label
                htmlFor="event-guests"
                className="block text-[13px] font-semibold text-[#CBD5E1] mb-1.5"
              >
                Guest Count
              </label>
              <input
                id="event-guests"
                type="number"
                required
                min={1}
                step={1}
                value={formState.guests || ""}
                onChange={(e) =>
                  onChange({
                    ...formState,
                    guests: Math.max(0, Math.round(Number(e.target.value) || 0)),
                  })
                }
                className="w-full h-11 px-3.5 rounded-lg border border-white/15 bg-[#070816]/75 text-[15px] font-mono tabular-nums text-white focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>
          </div>

          {/* Start Time & Duration Hours */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label
                htmlFor="event-start-time"
                className="block text-[13px] font-semibold text-[#CBD5E1] mb-1.5"
              >
                Start Time (24h)
              </label>
              <input
                id="event-start-time"
                type="time"
                required
                value={formState.startTime}
                onChange={(e) =>
                  onChange({ ...formState, startTime: e.target.value || "10:00" })
                }
                className="w-full h-11 px-3 rounded-lg border border-white/15 bg-[#070816]/75 text-[15px] font-mono tabular-nums text-white focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>

            <div>
              <label
                htmlFor="event-duration"
                className="block text-[13px] font-semibold text-[#CBD5E1] mb-1.5"
              >
                Duration (Hours)
              </label>
              <input
                id="event-duration"
                type="number"
                required
                min={0.5}
                max={24}
                step={0.5}
                value={formState.durationHours}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  const clamped = Number.isFinite(val)
                    ? Math.max(0.5, Math.min(24, Math.round(val * 2) / 2))
                    : 6;
                  onChange({ ...formState, durationHours: clamped });
                }}
                className="w-full h-11 px-3.5 rounded-lg border border-white/15 bg-[#070816]/75 text-[15px] font-mono tabular-nums text-white focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>
          </div>

          {/* Venue Setting */}
          <div>
            <span className="block text-[13px] font-semibold text-[#CBD5E1] mb-1.5">
              Venue Setting
            </span>
            <div
              className="grid grid-cols-3 gap-2"
              role="group"
              aria-label="Venue Setting"
            >
              {VENUE_OPTIONS.map(({ value, label, Icon }) => {
                const active = formState.venueSetting === value;
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={active}
                    onClick={() =>
                      onChange({ ...formState, venueSetting: value })
                    }
                    className={`tp-press h-10 px-3 rounded-lg border inline-flex items-center justify-center gap-1.5 text-[13px] font-semibold cursor-pointer ${
                      active
                        ? "border-[#22D3EE] bg-cyan-400/18 text-white shadow-[0_0_14px_rgba(34,211,238,0.2)]"
                        : "border-white/15 bg-[#070816]/75 text-[#CBD5E1] hover:border-white/30 hover:text-white"
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    <span>{label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Budget Cap & Currency (INR | USD | EUR) */}
          <div>
            <label
              htmlFor="event-budget"
              className="block text-[13px] font-semibold text-[#CBD5E1] mb-1.5"
            >
              Hard Budget Cap
            </label>
            <div className="flex">
              <select
                aria-label="Currency"
                value={formState.currency}
                onChange={(e) =>
                  onChange({
                    ...formState,
                    currency: e.target.value as SupportedCurrency,
                  })
                }
                className="h-11 px-3 rounded-l-lg border border-r-0 border-white/15 bg-white/10 text-[13px] font-mono font-bold text-white focus:outline-none focus:border-[#22D3EE]"
              >
                <option value="INR" className="bg-[#070816]">
                  INR (₹)
                </option>
                <option value="USD" className="bg-[#070816]">
                  USD ($)
                </option>
                <option value="EUR" className="bg-[#070816]">
                  EUR (€)
                </option>
              </select>
              <input
                id="event-budget"
                type="number"
                required
                min={1}
                step={1}
                value={formState.budget || ""}
                onChange={(e) =>
                  onChange({
                    ...formState,
                    budget: Math.max(0, Math.round(Number(e.target.value) || 0)),
                  })
                }
                className="w-full h-11 px-3.5 rounded-r-lg border border-white/15 bg-[#070816]/75 text-[15px] font-mono tabular-nums text-white focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-cyan-400/20"
              />
            </div>
          </div>

          {/* Operational Constraint Toggle Chips */}
          <div>
            <span className="block text-[13px] font-semibold text-[#CBD5E1] mb-1.5">
              Hard Operational Constraints
            </span>
            <div className="flex flex-wrap gap-2">
              {CONSTRAINT_CHIPS.map((chip) => {
                const active = formState.constraints.includes(chip.id);
                return (
                  <button
                    key={chip.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => toggleConstraint(chip.id)}
                    className={`tp-press px-3 py-1.5 rounded-full border text-[13px] font-semibold cursor-pointer ${
                      active
                        ? "border-[#34D399] bg-emerald-400/18 text-[#34D399] shadow-[0_0_12px_rgba(52,211,153,0.2)]"
                        : "border-white/15 bg-white/5 text-[#CBD5E1] hover:border-white/30 hover:text-white"
                    }`}
                  >
                    {active ? `✓ ${chip.label}` : `+ ${chip.label}`}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label
              htmlFor="event-context"
              className="block text-[13px] font-semibold text-[#CBD5E1] mb-1.5"
            >
              Venue &amp; Vibe Notes (Optional)
            </label>
            <div className="relative">
              <input
                id="event-context"
                type="text"
                value={formState.context ?? ""}
                onChange={(e) => handleContextChange(e.target.value)}
                placeholder="e.g. Rooftop terrace, acoustic set, sponsor booths"
                className="w-full h-11 pl-3.5 pr-20 rounded-lg border border-white/15 bg-[#070816]/75 text-[15px] text-white placeholder:text-slate-400 focus:outline-none focus:border-[#22D3EE] focus:ring-2 focus:ring-cyan-400/20"
              />
              {formState.context && formState.context.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearContext}
                  aria-label="Clear optional context notes"
                  className="tp-press absolute right-2 top-1/2 -translate-y-1/2 inline-flex items-center gap-1 px-2 py-1 rounded bg-white/10 hover:bg-white/20 text-xs font-semibold text-[#CBD5E1] hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Clear</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="inline-flex items-center gap-3 px-3 py-2 rounded-lg border border-white/15 bg-white/5 text-[14px]">
              <span>
                <span className="text-[#CBD5E1]">Per Guest: </span>
                <strong className="font-mono tabular-nums text-white">
                  {budgetPerGuest > 0
                    ? formatCurrency(budgetPerGuest, formState.currency)
                    : "—"}
                </strong>
              </span>
              <span className="text-white/20">|</span>
              <span>
                <span className="text-[#CBD5E1]">Prep: </span>
                <strong
                  className={`font-mono tabular-nums ${
                    daysRemaining !== null && daysRemaining < 0
                      ? "text-[#FB7185]"
                      : "text-[#34D399]"
                  }`}
                >
                  {daysRemaining !== null ? `${daysRemaining}d` : "—"}
                </strong>
              </span>
            </div>

            {isStreaming ? (
              <button
                type="button"
                onClick={onCancel}
                className="tp-press inline-flex items-center gap-2 h-11 px-4 rounded-lg border border-rose-400/45 bg-rose-500/20 text-[#FB7185] hover:bg-rose-500/30 text-[14px] font-bold cursor-pointer"
              >
                <Square className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Cancel ({(elapsedMs / 1000).toFixed(1)}s)</span>
              </button>
            ) : (
              <button
                type="submit"
                className="tp-press inline-flex items-center gap-2 h-11 px-5 rounded-lg bg-gradient-to-r from-[#00E5FF] via-[#34D399] to-[#00FFA3] hover:brightness-110 text-[#070816] text-[14px] font-extrabold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current" aria-hidden="true" />
                <span>Launch Crew</span>
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
