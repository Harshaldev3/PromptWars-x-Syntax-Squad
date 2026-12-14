"use client";

import { Code2, Cpu, Plus, Sparkles } from "lucide-react";
import type { EngineMode, StreamStage } from "@/lib/types";

interface HeaderBarProps {
  stage: StreamStage | "idle";
  isStreaming: boolean;
  isCrisisActive: boolean;
  elapsedMs: number;
  hasPlan: boolean;
  isVerified: boolean;
  engineMode: EngineMode | null;
  onReset: () => void;
  onOpenPromptBlueprint: () => void;
}

const STAGE_BEACON: Record<
  StreamStage | "idle",
  { label: string; dotClass: string; pillClass: string }
> = {
  idle: {
    label: "Crew Ready · Standby",
    dotClass: "bg-[#22D3EE]",
    pillClass: "bg-white/5 text-white border-white/15",
  },
  mastermind: {
    label: "Aarav · Sizing Up Brief",
    dotClass: "bg-[#22D3EE] shadow-[0_0_10px_#22D3EE] animate-pulse",
    pillClass: "bg-cyan-400/12 text-[#22D3EE] border-cyan-400/35",
  },
  workhorse_draft: {
    label: "Maya · Drafting Plan",
    dotClass: "bg-[#34D399] shadow-[0_0_10px_#34D399] animate-pulse",
    pillClass: "bg-emerald-400/12 text-[#34D399] border-emerald-400/35",
  },
  advocate_audit: {
    label: "Vikram · Auditing Draft",
    dotClass: "bg-[#FF2E63] shadow-[0_0_10px_#FF2E63] animate-pulse",
    pillClass: "bg-rose-500/15 text-[#FB7185] border-rose-400/40",
  },
  workhorse_revision: {
    label: "Maya · Patching Fixes",
    dotClass: "bg-[#34D399] shadow-[0_0_10px_#34D399] animate-pulse",
    pillClass: "bg-emerald-400/12 text-[#34D399] border-emerald-400/35",
  },
  verified: {
    label: "Crew Verified · Ready",
    dotClass: "bg-[#00FFA3] shadow-[0_0_10px_#00FFA3]",
    pillClass: "bg-emerald-400/12 text-[#34D399] border-emerald-400/35",
  },
  error: {
    label: "Pipeline Halted",
    dotClass: "bg-[#FF2E63]",
    pillClass: "bg-rose-500/15 text-[#FB7185] border-rose-400/40",
  },
};

export function HeaderBar({
  stage,
  isStreaming,
  isCrisisActive,
  elapsedMs,
  hasPlan,
  isVerified,
  engineMode,
  onReset,
  onOpenPromptBlueprint,
}: HeaderBarProps) {
  let beacon = STAGE_BEACON[stage];
  if (isStreaming && isCrisisActive) {
    beacon = {
      label: "CRISIS WAVE ACTIVE",
      dotClass: "bg-[#FF2E63] shadow-[0_0_12px_#FF2E63] animate-pulse",
      pillClass: "bg-rose-500/25 text-white border-rose-400/60",
    };
  } else if (stage === "verified" && !isVerified) {
    beacon = {
      label: "Needs Human Approval",
      dotClass: "bg-amber-400",
      pillClass: "bg-amber-500/15 text-amber-200 border-amber-400/40",
    };
  }

  return (
    <header className="sticky top-0 z-30 bg-[#070816]/75 backdrop-blur-xl border-b border-white/15 text-white no-print">
      <div className="max-w-[1560px] mx-auto px-6 lg:px-10 h-16 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5"
            aria-hidden="true"
          >
            <span className="w-2.5 h-2.5 rounded-full bg-[#22D3EE]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#34D399]" />
            <span className="w-2.5 h-2.5 rounded-full bg-[#FB7185]" />
          </div>
          <div className="min-w-0 flex items-baseline gap-2.5">
            <span className="text-xl font-extrabold tracking-tight bg-gradient-to-r from-white via-cyan-100 to-violet-200 bg-clip-text text-transparent">
              TrioPlan
            </span>
            <span className="hidden sm:inline text-xs font-mono uppercase tracking-[0.12em] text-[#CBD5E1] font-semibold">
              Aurora Studio
            </span>
          </div>

          {engineMode && (
            <span
              className={`hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-mono font-semibold ${
                engineMode === "live-gemini"
                  ? "bg-cyan-400/10 border-cyan-400/30 text-[#22D3EE]"
                  : "bg-amber-400/12 border-amber-400/35 text-amber-200"
              }`}
              title={
                engineMode === "live-gemini"
                  ? "Generated using Live Google Gemini AI"
                  : "Generated using Deterministic Demo Fallback Engine"
              }
            >
              {engineMode === "live-gemini" ? (
                <Sparkles className="w-3 h-3" aria-hidden="true" />
              ) : (
                <Cpu className="w-3 h-3" aria-hidden="true" />
              )}
              <span>
                {engineMode === "live-gemini"
                  ? "Live Gemini AI"
                  : "Demo Fallback Engine"}
              </span>
            </span>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div
            className={`inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full border text-[13px] font-semibold ${beacon.pillClass}`}
            role="status"
            aria-live="polite"
          >
            <span className={`w-2 h-2 rounded-full ${beacon.dotClass}`} />
            <span className="truncate max-w-[160px] sm:max-w-none">
              {beacon.label}
            </span>
            {(isStreaming || elapsedMs > 0) && (
              <span className="font-mono tabular-nums text-[13px] opacity-90 border-l border-white/20 pl-2">
                {(elapsedMs / 1000).toFixed(1)}s
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenPromptBlueprint}
            className="tp-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 hover:border-cyan-400/40 text-[13px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] cursor-pointer"
          >
            <Code2 className="w-4 h-4 text-[#22D3EE]" aria-hidden="true" />
            <span className="hidden md:inline">Prompt Blueprint</span>
            <span className="md:hidden">Prompts</span>
          </button>

          {(hasPlan || isStreaming || stage === "error") && (
            <button
              type="button"
              onClick={onReset}
              className="tp-press inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#34D399] hover:brightness-110 text-[13px] font-bold text-[#070816] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              <span>New Brief</span>
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
