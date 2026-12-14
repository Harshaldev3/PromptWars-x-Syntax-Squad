"use client";

import { Scissors, Trees, Users, Zap, ZapOff } from "lucide-react";
import { formatCurrency } from "@/lib/export";
import type { EventInput } from "@/lib/types";

export type ShockKind =
  | "budget_cut"
  | "guest_surge"
  | "switch_outdoor"
  | "av_failure";

interface CrisisBarProps {
  input: EventInput;
  disabled: boolean;
  activeCrisis: ShockKind | null;
  onTriggerCrisis: (type: ShockKind) => void;
}

export function CrisisBar({
  input,
  disabled,
  activeCrisis,
  onTriggerCrisis,
}: CrisisBarProps) {
  const cutBudget = Math.max(1000, Math.round(input.budget * 0.8));
  const cutPerGuest =
    input.guests > 0 ? Math.round(cutBudget / input.guests) : 0;

  const surgedGuests = Math.max(input.guests + 10, Math.round(input.guests * 1.5));
  const surgedPerGuest = Math.round(input.budget / surgedGuests);

  const outdoorMinReserve = Math.ceil(input.budget * 0.1);

  return (
    <section
      className="tp-glass rounded-2xl overflow-hidden border border-rose-500/40 relative no-print"
      aria-label="Live Chaos Simulator"
    >
      <div
        className="h-[3px] w-full bg-gradient-to-r from-[#FF2E93] via-[#FF2E63] to-amber-400"
        aria-hidden="true"
      />

      <div className="p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#FB7185]">
              <Zap
                className={`w-3.5 h-3.5 text-[#FF2E93] ${
                  activeCrisis ? "animate-ping" : "animate-pulse"
                }`}
                aria-hidden="true"
              />
              <span>Live Stress-Test Triggers</span>
            </div>
            <h2 className="text-xl font-bold text-white mt-0.5">
              Crisis Simulator
            </h2>
          </div>
          <p className="text-[14px] text-[#CBD5E1]">
            Updates constraints and immediately re-runs the 3-agent SSE debate.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
          {/* Trigger 1: -20% Budget Cut */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onTriggerCrisis("budget_cut")}
            className={`tp-press w-full text-left p-4 rounded-xl border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              activeCrisis === "budget_cut"
                ? "border-[#FF2E93] bg-rose-500/25 shadow-[0_0_24px_rgba(255,46,147,0.35)]"
                : "border-rose-500/35 bg-[#181024]/75 hover:-translate-y-0.5 hover:border-[#FF2E93] hover:bg-rose-500/15 hover:shadow-[0_0_20px_rgba(255,46,147,0.25)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-bold text-white">
                <Scissors
                  className="w-4 h-4 text-[#FF2E93]"
                  aria-hidden="true"
                />
                {activeCrisis === "budget_cut"
                  ? "REBALANCING..."
                  : "-20% Budget Cut"}
              </span>
              <span className="text-xs font-mono font-bold uppercase text-[#FB7185]">
                01
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-mono tabular-nums text-[#CBD5E1]">
              {formatCurrency(input.budget, input.currency)} →{" "}
              {formatCurrency(cutBudget, input.currency)} (
              {formatCurrency(cutPerGuest, input.currency)}/guest)
            </p>
          </button>

          {/* Trigger 2: +50% Guest Surge */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onTriggerCrisis("guest_surge")}
            className={`tp-press w-full text-left p-4 rounded-xl border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              activeCrisis === "guest_surge"
                ? "border-[#FF2E93] bg-rose-500/25 shadow-[0_0_24px_rgba(255,46,147,0.35)]"
                : "border-rose-500/35 bg-[#181024]/75 hover:-translate-y-0.5 hover:border-[#FF2E93] hover:bg-rose-500/15 hover:shadow-[0_0_20px_rgba(255,46,147,0.25)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-bold text-white">
                <Users className="w-4 h-4 text-[#FF2E93]" aria-hidden="true" />
                {activeCrisis === "guest_surge"
                  ? "SCALING CROWD..."
                  : "+50% Guest Surge"}
              </span>
              <span className="text-xs font-mono font-bold uppercase text-[#FB7185]">
                02
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-mono tabular-nums text-[#CBD5E1]">
              {input.guests} → {surgedGuests} guests (
              {formatCurrency(surgedPerGuest, input.currency)}/guest)
            </p>
          </button>

          {/* Trigger 3: Switch to Outdoor */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onTriggerCrisis("switch_outdoor")}
            className={`tp-press w-full text-left p-4 rounded-xl border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              activeCrisis === "switch_outdoor"
                ? "border-[#FF2E93] bg-rose-500/25 shadow-[0_0_24px_rgba(255,46,147,0.35)]"
                : "border-rose-500/35 bg-[#181024]/75 hover:-translate-y-0.5 hover:border-[#FF2E93] hover:bg-rose-500/15 hover:shadow-[0_0_20px_rgba(255,46,147,0.25)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-bold text-white">
                <Trees className="w-4 h-4 text-amber-400" aria-hidden="true" />
                {activeCrisis === "switch_outdoor"
                  ? "ADDING WEATHER PLAN..."
                  : "Switch to Outdoor"}
              </span>
              <span className="text-xs font-mono font-bold uppercase text-amber-300">
                03
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-mono tabular-nums text-[#CBD5E1]">
              {input.venueSetting} → Outdoor · Reserve ≥{" "}
              {formatCurrency(outdoorMinReserve, input.currency)}
            </p>
          </button>

          {/* Trigger 4: AV / Power Failure */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onTriggerCrisis("av_failure")}
            className={`tp-press w-full text-left p-4 rounded-xl border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              activeCrisis === "av_failure"
                ? "border-[#FF2E93] bg-gradient-to-r from-rose-600/30 to-fuchsia-600/25 shadow-[0_0_26px_rgba(255,46,147,0.45)]"
                : "border-fuchsia-400/45 bg-gradient-to-r from-[#241029]/85 to-[#181024]/85 hover:-translate-y-0.5 hover:border-[#FF2E93] hover:shadow-[0_0_22px_rgba(255,46,147,0.3)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-bold text-white">
                <ZapOff
                  className="w-4 h-4 text-amber-400"
                  aria-hidden="true"
                />
                {activeCrisis === "av_failure"
                  ? "REROUTING AV & POWER..."
                  : "AV / Power Failure"}
              </span>
              <span className="text-xs font-mono font-bold uppercase text-amber-300">
                04
              </span>
            </div>
            <p className="mt-1.5 text-[13px] font-mono tabular-nums text-[#CBD5E1]">
              Lock UPS/generator, AV check &amp; acoustic fallback
            </p>
          </button>
        </div>
      </div>
    </section>
  );
}
