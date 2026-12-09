"use client";

import { CalendarClock, Flame, Scissors, Users, Zap } from "lucide-react";
import { formatCurrency } from "@/lib/export";
import type { EventInput } from "@/lib/types";

export type ShockKind =
  | "budget_cut"
  | "guest_surge"
  | "timeline_compress"
  | "compound_crisis";

interface CrisisBarProps {
  input: EventInput;
  todayIso: string;
  disabled: boolean;
  activeCrisis: ShockKind | null;
  onTriggerCrisis: (type: ShockKind) => void;
}

function addDaysISO(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function diffDays(fromIso: string, toIso: string): number {
  const [fy, fm, fd] = fromIso.split("-").map(Number);
  const [ty, tm, td] = toIso.split("-").map(Number);
  if (!fy || !fm || !fd || !ty || !tm || !td) return 0;
  return Math.round(
    (Date.UTC(ty, tm - 1, td) - Date.UTC(fy, fm - 1, fd)) / 86_400_000
  );
}

export function CrisisBar({
  input,
  todayIso,
  disabled,
  activeCrisis,
  onTriggerCrisis,
}: CrisisBarProps) {
  const cutBudget = Math.max(1000, Math.round(input.budget * 0.8));
  const cutPerGuest =
    input.guests > 0 ? Math.round(cutBudget / input.guests) : 0;

  const surgedGuests = input.guests + 50;
  const surgedPerGuest = Math.round(input.budget / surgedGuests);
  const compoundPerGuest = Math.round(cutBudget / surgedGuests);

  const shiftedDateRaw = addDaysISO(input.date, -3);
  const clampedDate =
    todayIso && shiftedDateRaw < todayIso ? todayIso : shiftedDateRaw;
  const compressedDays = todayIso
    ? Math.max(0, diffDays(todayIso, clampedDate))
    : 0;

  return (
    <section
      className="tp-glass rounded-2xl overflow-hidden border border-rose-500/40 relative"
      aria-label="Emergency Stress Test Deck"
    >
      <div
        className="h-[3px] w-full bg-gradient-to-r from-[#FF2E93] via-[#FF2E63] to-amber-400"
        aria-hidden="true"
      />

      <div className="p-5 space-y-4">
        <div>
          <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#FB7185]">
            <Zap
              className={`w-3.5 h-3.5 text-[#FF2E93] ${
                activeCrisis ? "animate-ping" : "animate-pulse"
              }`}
              aria-hidden="true"
            />
            <span>Live Chaos Simulator</span>
          </div>
          <h2 className="text-xl font-bold text-white mt-1">
            Stress-Test This Plan
          </h2>
          <p className="text-[15px] text-[#CBD5E1] mt-1 leading-relaxed">
            Throw a real crisis at the crew—Vikram flags what snaps while Maya
            rebalances live.
          </p>
        </div>

        <div className="space-y-2.5">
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
                  ? "SHOCKWAVE ACTIVE..."
                  : "-20% Budget Cut"}
              </span>
              <span className="text-xs font-mono font-bold uppercase text-[#FB7185]">
                SHOCK 01
              </span>
            </div>
            <p className="mt-1.5 text-[14px] font-mono tabular-nums text-[#CBD5E1]">
              {formatCurrency(input.budget, input.currency)} →{" "}
              {formatCurrency(cutBudget, input.currency)} (
              {formatCurrency(cutPerGuest, input.currency)}/guest)
            </p>
          </button>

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
                  ? "SURGE SHOCK ACTIVE..."
                  : "+50 Surprise Guests"}
              </span>
              <span className="text-xs font-mono font-bold uppercase text-[#FB7185]">
                SHOCK 02
              </span>
            </div>
            <p className="mt-1.5 text-[14px] font-mono tabular-nums text-[#CBD5E1]">
              {input.guests} → {surgedGuests} guests (
              {formatCurrency(surgedPerGuest, input.currency)}/guest)
            </p>
          </button>

          <button
            type="button"
            disabled={disabled}
            onClick={() => onTriggerCrisis("timeline_compress")}
            className={`tp-press w-full text-left p-4 rounded-xl border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              activeCrisis === "timeline_compress"
                ? "border-[#FF2E93] bg-rose-500/25 shadow-[0_0_24px_rgba(255,46,147,0.35)]"
                : "border-rose-500/35 bg-[#181024]/75 hover:-translate-y-0.5 hover:border-[#FF2E93] hover:bg-rose-500/15 hover:shadow-[0_0_20px_rgba(255,46,147,0.25)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-bold text-white">
                <CalendarClock
                  className="w-4 h-4 text-[#FF2E93]"
                  aria-hidden="true"
                />
                {activeCrisis === "timeline_compress"
                  ? "CRUNCH SHOCK ACTIVE..."
                  : "3 Days Earlier"}
              </span>
              <span className="text-xs font-mono font-bold uppercase text-[#FB7185]">
                SHOCK 03
              </span>
            </div>
            <p className="mt-1.5 text-[14px] font-mono tabular-nums text-[#CBD5E1]">
              Prep compressed to {compressedDays} days ({clampedDate})
            </p>
          </button>

          {/* SHOCK 04: Compound Crisis */}
          <button
            type="button"
            disabled={disabled}
            onClick={() => onTriggerCrisis("compound_crisis")}
            className={`tp-press w-full text-left p-4 rounded-xl border transition-all cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${
              activeCrisis === "compound_crisis"
                ? "border-[#FF2E93] bg-gradient-to-r from-rose-600/30 to-fuchsia-600/25 shadow-[0_0_26px_rgba(255,46,147,0.45)]"
                : "border-fuchsia-400/45 bg-gradient-to-r from-[#241029]/85 to-[#181024]/85 hover:-translate-y-0.5 hover:border-[#FF2E93] hover:shadow-[0_0_22px_rgba(255,46,147,0.3)]"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 text-[15px] font-bold text-white">
                <Flame
                  className="w-4 h-4 text-amber-400"
                  aria-hidden="true"
                />
                {activeCrisis === "compound_crisis"
                  ? "COMPOUND CRISIS ACTIVE..."
                  : "Compound Crisis (-20% + 50 Guests)"}
              </span>
              <span className="text-xs font-mono font-bold uppercase text-amber-300">
                SHOCK 04
              </span>
            </div>
            <p className="mt-1.5 text-[14px] font-mono tabular-nums text-[#CBD5E1]">
              {formatCurrency(cutBudget, input.currency)} · {surgedGuests}{" "}
              guests ({formatCurrency(compoundPerGuest, input.currency)}/guest)
            </p>
          </button>
        </div>
      </div>
    </section>
  );
}
