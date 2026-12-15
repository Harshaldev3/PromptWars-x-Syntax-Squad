"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Clock,
  Info,
  MapPin,
  ShieldCheck,
  Users,
} from "lucide-react";
import { AGENT_PERSONAS, AgentAvatar } from "@/components/AgentAvatar";
import {
  EditorialEventScene,
  StationeryBarcode,
} from "@/components/EditorialIllustrations";
import { useEventKit } from "@/context/EventKitContext";
import { formatCurrency } from "@/lib/export";
import { inferEventCategory, JUDGE_PRESETS, type JudgePreset } from "@/lib/presets";
import { formatDisplayTime12h } from "@/lib/validator";

export default function OverviewPage() {
  const router = useRouter();
  const { activeInput, agentStreamState, finalPlan, launchPreset } =
    useEventKit();

  const combinedChecklist = [
    ...finalPlan.plan.checklist,
    ...finalPlan.customTasks,
  ];
  const doneCount = combinedChecklist.filter((t) =>
    Boolean(finalPlan.checkedIds[t.id])
  ).length;
  const totalCount = combinedChecklist.length;
  const exactMatch =
    finalPlan.budgetParity.exactCapMatch &&
    finalPlan.budgetParity.exactPercentParity;

  const sceneCategory = inferEventCategory(activeInput.eventType);

  const handleLaunchPreset = (preset: JudgePreset) => {
    void launchPreset(preset);
    router.push("/war-room");
  };

  const mastermindLine = agentStreamState.brief
    ? `Locked ${agentStreamState.brief.hardConstraints.length} guardrails & ${
        activeInput.venueSetting === "Outdoor" ? "10%" : "5%"
      } reserve floor.`
    : "Sizes crowd throughput, meal windows & budget weights.";

  const workhorseLine = agentStreamState.draft
    ? `Drafted ${agentStreamState.draft.schedule.length} slots & ${agentStreamState.draft.budget.length} budget lines; patched ${finalPlan.changesMade.length} updates.`
    : "Translates brief into run-of-show, budget & task slips.";

  const advocateLine = agentStreamState.auditReport
    ? `Audited Draft 1 (${agentStreamState.auditReport.score}/100) & flagged ${agentStreamState.auditReport.issues.length} risk tickets.`
    : "Stress-tests catering math, overlaps & weather exposure.";

  const verifiedLine = finalPlan.finalAudit.passed
    ? `Score ${finalPlan.finalAudit.finalScore}/100 · 0 overlaps · 100% cap parity.`
    : `${finalPlan.finalAudit.remainingDeterministicIssues.length} item(s) flagged for review.`;

  return (
    <div className="space-y-8">
      {/* Sample Kit vs. Fresh Plan Notice Banner */}
      {finalPlan.isSampleKit && (
        <div className="ed-paper rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 bg-[#EFE2C4]/45 border-[#AE8228]/35">
          <div className="flex items-center gap-2.5 text-[14px] text-[#1E241E]">
            <Info className="w-4 h-4 text-[#AE8228] shrink-0" aria-hidden="true" />
            <span>
              <strong>Sample Kit Preview:</strong> Inspecting{" "}
              <span className="font-semibold">{activeInput.eventType}</span>.
              Customize parameters or launch a fresh kit below.
            </span>
          </div>
          <Link
            href="/brief"
            className="text-[13px] font-semibold text-[#264638] hover:underline inline-flex items-center gap-1"
          >
            <span>Open Event Brief</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>
      )}

      {/* Top Hero Panel — Asymmetric 2-Column Editorial Composition */}
      <section
        className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch"
        aria-labelledby="overview-hero-heading"
      >
        {/* Left (7 cols): Expressive Serif Headline + Primary CTAs */}
        <div className="lg:col-span-7 ed-paper rounded-2xl p-6 sm:p-8 flex flex-col justify-between gap-6">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#D8E3DA] border border-[#264638]/25 text-[#264638] text-[11px] font-mono font-semibold uppercase tracking-[0.14em]">
                Issue No. 01 · Three-Agent Event Desk
              </span>
              <span className="font-mono text-[11px] text-[#4F574E] uppercase tracking-wider">
                FOLIO · {activeInput.date}
              </span>
            </div>

            <h1
              id="overview-hero-heading"
              className="font-serif-display text-3xl sm:text-5xl font-semibold tracking-tight text-[#1E241E] leading-[1.1]"
            >
              Every great event starts with{" "}
              <em className="italic font-normal text-[#264638]">
                a verified plan.
              </em>
            </h1>

            <p className="text-[15.5px] text-[#4F574E] leading-relaxed max-w-xl">
              Single-model plans invent optimistic math and colliding slots.
              TrioPlan puts <strong className="text-[#264638]">Aarav</strong>{" "}
              (Strategy), <strong className="text-[#B4563F]">Maya</strong>{" "}
              (Execution), and{" "}
              <strong className="text-[#AE8228]">Vikram</strong> (Audit) in one
              studio—reconciled by deterministic code before you print.
            </p>
          </div>

          <div className="pt-4 border-t border-dashed border-[#CFC4B0] flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-3">
              <Link
                href="/brief"
                className="ed-press inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#264638] hover:bg-[#1E392D] text-[#F7F2E8] text-[14px] font-semibold"
              >
                <span>Plan an event</span>
                <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
              </Link>
              <Link
                href="/report"
                className="ed-press inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-[#CFC4B0] bg-[#EFE8DC] hover:bg-[#E5DCCB] text-[#1E241E] text-[14px] font-semibold"
              >
                <span>Inspect Final Kit</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </Link>
            </div>

            <StationeryBarcode
              serial={`TP-${activeInput.venueSetting.slice(0, 3).toUpperCase()}-${activeInput.guests}`}
            />
          </div>
        </div>

        {/* Right (5 cols): 3 Illustrated Agent Medallions + Adaptive Event Scene */}
        <div className="lg:col-span-5 ed-ticket rounded-2xl p-6 flex flex-col justify-between gap-5">
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#4F574E]">
              Editorial Crew Roster
            </span>
            <span className="font-mono text-[11px] font-semibold text-[#3A5F4D]">
              3 Voices · 1 Gate
            </span>
          </div>

          {/* 3 Medallions linked by subtle stationery orbital line */}
          <div className="relative py-2">
            <svg
              viewBox="0 0 300 44"
              fill="none"
              className="absolute left-6 right-6 top-7 w-[calc(100%-3rem)] h-11 pointer-events-none"
              aria-hidden="true"
            >
              <path
                d="M24 22C78 4 122 4 150 22C178 40 222 40 276 22"
                stroke="#CFC4B0"
                strokeWidth="1.4"
                strokeDasharray="4 4"
              />
            </svg>

            <div className="relative z-10 grid grid-cols-3 gap-2 text-center">
              {(["mastermind", "workhorse", "advocate"] as const).map(
                (role) => {
                  const p = AGENT_PERSONAS[role];
                  return (
                    <div key={role} className="flex flex-col items-center gap-1.5">
                      <AgentAvatar agent={role} mood="idle" size="lg" />
                      <div className="mt-1">
                        <div className="text-[14px] font-bold text-[#1E241E]">
                          {p.name}
                        </div>
                        <div className="text-[11px] font-mono text-[#4F574E]">
                          {p.role}
                        </div>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          </div>

          <div className="border-t border-dashed border-[#CFC4B0] pt-4">
            <EditorialEventScene
              category={sceneCategory}
              className="w-full h-28"
            />
            <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-[#4F574E]">
              <span>MOTIF: {sceneCategory.toUpperCase()}</span>
              <span>{activeInput.venueSetting.toUpperCase()} EDITION</span>
            </div>
          </div>
        </div>
      </section>

      {/* Executive Summary Strip — 4 High-Level KPI Blocks */}
      <section aria-label="Executive Summary">
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <div className="ed-paper rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.12em] text-[#4F574E]">
              <span>Event &amp; Venue</span>
              <MapPin className="w-3.5 h-3.5 text-[#264638]" aria-hidden="true" />
            </div>
            <div className="font-serif-display text-lg font-semibold text-[#1E241E] truncate">
              {activeInput.eventType}
            </div>
            <div className="flex items-center gap-2 text-[13px] font-mono text-[#4F574E]">
              <span>{activeInput.venueSetting}</span>
              <span>·</span>
              <span className="inline-flex items-center gap-1">
                <Users className="w-3.5 h-3.5" aria-hidden="true" />
                {activeInput.guests} guests
              </span>
            </div>
          </div>

          <div className="ed-paper rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.12em] text-[#4F574E]">
              <span>Time Window</span>
              <Clock className="w-3.5 h-3.5 text-[#B4563F]" aria-hidden="true" />
            </div>
            <div className="font-mono tabular-nums text-lg font-bold text-[#1E241E]">
              {formatDisplayTime12h(activeInput.startTime)} ·{" "}
              {activeInput.durationHours}h
            </div>
            <div className="flex items-center gap-1.5 text-[13px] font-mono text-[#4F574E]">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{activeInput.date}</span>
            </div>
          </div>

          <div className="ed-paper rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.12em] text-[#4F574E]">
              <span>Verified Budget</span>
              {exactMatch && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#D9E4DD] text-[#3A5F4D] text-[10px] font-semibold">
                  <CheckCircle2 className="w-3 h-3" aria-hidden="true" />
                  Exact Match
                </span>
              )}
            </div>
            <div className="font-mono tabular-nums text-lg font-bold text-[#1E241E]">
              {formatCurrency(
                finalPlan.plan.totalBudgetAllocated,
                activeInput.currency
              )}
            </div>
            <div className="text-[13px] font-mono text-[#4F574E]">
              Cap: {formatCurrency(activeInput.budget, activeInput.currency)}
            </div>
          </div>

          <div className="ed-paper rounded-xl p-4 space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-[0.12em] text-[#4F574E]">
              <span>Checklist Progress</span>
              <ShieldCheck
                className="w-3.5 h-3.5 text-[#3A5F4D]"
                aria-hidden="true"
              />
            </div>
            <div className="font-mono tabular-nums text-lg font-bold text-[#1E241E]">
              {doneCount} / {totalCount} Slips
            </div>
            <div className="h-1.5 w-full rounded-full bg-[#E5DCCB] overflow-hidden">
              <div
                style={{
                  width: `${
                    totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0
                  }%`,
                }}
                className="h-full bg-[#3A5F4D] rounded-full transition-all duration-300"
              />
            </div>
          </div>
        </div>
      </section>

      {/* Planning Crew Status Strip — 4 Editorial Stage Cards */}
      <section className="space-y-3.5" aria-labelledby="crew-status-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              id="crew-status-heading"
              className="font-serif-display text-2xl font-semibold text-[#1E241E]"
            >
              Planning Crew Ledger
            </h2>
            <p className="text-[14px] text-[#4F574E]">
              Where each specialist stands on the current Event Kit.
            </p>
          </div>
          <Link
            href="/war-room"
            className="text-[13px] font-semibold text-[#264638] hover:underline inline-flex items-center gap-1"
          >
            <span>Open Full War Room</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </Link>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* 01 Mastermind */}
          <Link
            href="/war-room"
            className="ed-press ed-paper rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#264638]/50"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-[#D8E3DA] text-[#264638]">
                  01 · MASTERMIND
                </span>
                <AgentAvatar agent="mastermind" mood="proud" size="sm" />
              </div>
              <div className="font-serif-display text-lg font-semibold text-[#1E241E]">
                Aarav&apos;s Guardrails
              </div>
              <p className="text-[14px] text-[#4F574E] leading-snug">
                {mastermindLine}
              </p>
            </div>
            <span className="text-[12.5px] font-semibold text-[#264638] inline-flex items-center gap-1">
              <span>Inspect strategy</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </Link>

          {/* 02 Workhorse */}
          <Link
            href="/checklist"
            className="ed-press ed-paper rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#B4563F]/50"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EEDAD3] text-[#B4563F]">
                  02 · WORKHORSE
                </span>
                <AgentAvatar agent="workhorse" mood="proud" size="sm" />
              </div>
              <div className="font-serif-display text-lg font-semibold text-[#1E241E]">
                Maya&apos;s Operations
              </div>
              <p className="text-[14px] text-[#4F574E] leading-snug">
                {workhorseLine}
              </p>
            </div>
            <span className="text-[12.5px] font-semibold text-[#B4563F] inline-flex items-center gap-1">
              <span>View task slips</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </Link>

          {/* 03 Devil's Advocate */}
          <Link
            href="/war-room"
            className="ed-press ed-paper rounded-xl p-5 flex flex-col justify-between gap-4 hover:border-[#AE8228]/60"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-[#EFE2C4] text-[#AE8228]">
                  03 · AUDITOR
                </span>
                <AgentAvatar agent="advocate" mood="proud" size="sm" />
              </div>
              <div className="font-serif-display text-lg font-semibold text-[#1E241E]">
                Vikram&apos;s Red Pen
              </div>
              <p className="text-[14px] text-[#4F574E] leading-snug">
                {advocateLine}
              </p>
            </div>
            <span className="text-[12.5px] font-semibold text-[#AE8228] inline-flex items-center gap-1">
              <span>Read audit diffs</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </Link>

          {/* 04 Verified Plan */}
          <Link
            href="/report"
            className="ed-press ed-paper rounded-xl p-5 flex flex-col justify-between gap-4 bg-[#D9E4DD]/45 border-[#3A5F4D]/35 hover:border-[#3A5F4D]"
          >
            <div className="space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[11px] font-semibold px-2 py-0.5 rounded bg-[#D9E4DD] text-[#3A5F4D]">
                  04 · VERIFIED KIT
                </span>
                <span className="w-9 h-9 rounded-full bg-[#3A5F4D] text-[#F7F2E8] flex items-center justify-center">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </span>
              </div>
              <div className="font-serif-display text-lg font-semibold text-[#1E241E]">
                Final Event Kit
              </div>
              <p className="text-[14px] text-[#4F574E] leading-snug">
                {verifiedLine}
              </p>
            </div>
            <span className="text-[12.5px] font-semibold text-[#3A5F4D] inline-flex items-center gap-1">
              <span>Open print-ready report</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </span>
          </Link>
        </div>
      </section>

      {/* Quick-Launch One-Click Event Kits */}
      <section className="space-y-4" aria-labelledby="quick-kits-heading">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <h2
              id="quick-kits-heading"
              className="font-serif-display text-2xl font-semibold text-[#1E241E]"
            >
              One-Click Event Kits
            </h2>
            <p className="text-[14px] text-[#4F574E]">
              Pick a curated stationery preset to launch the live 3-agent debate
              in the War Room.
            </p>
          </div>
          <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#4F574E]">
            Streams Live SSE →
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {JUDGE_PRESETS.map((preset) => {
            const stampClass =
              preset.stampTone === "tight"
                ? "bg-[#F2D6D3] text-[#9E332B] border-[#9E332B]/30"
                : preset.stampTone === "sprint"
                ? "bg-[#EFE2C4] text-[#AE8228] border-[#AE8228]/35"
                : "bg-[#D8E3DA] text-[#264638] border-[#264638]/30";

            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleLaunchPreset(preset)}
                className="ed-press ed-ticket ed-notch-left ed-notch-right group text-left rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-[#264638]/55 cursor-pointer"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-bold tracking-[0.14em] text-[#4F574E]">
                      {preset.serial}
                    </span>
                    <span
                      className={`font-mono text-[11px] font-semibold px-2.5 py-0.5 rounded-full border ${stampClass}`}
                    >
                      {preset.difficultyStamp}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif-display text-xl font-semibold text-[#1E241E] group-hover:text-[#264638] transition-colors">
                      {preset.label}
                    </h3>
                    <p className="mt-1.5 text-[14px] text-[#4F574E] leading-relaxed">
                      {preset.story}
                    </p>
                  </div>
                </div>

                <div className="border-t border-dashed border-[#CFC4B0] pt-3 flex items-center justify-between gap-2 text-[12.5px] font-mono text-[#1E241E]">
                  <span>
                    {preset.guests} guests ·{" "}
                    {formatCurrency(preset.budget, preset.currency)} ·{" "}
                    {preset.venueSetting}
                  </span>
                  <ArrowUpRight
                    className="w-4 h-4 text-[#264638] group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform shrink-0"
                    aria-hidden="true"
                  />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
