"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Code2, ShieldCheck, X } from "lucide-react";
import { AgentAvatar } from "@/components/AgentAvatar";
import { AGENT_SYSTEM_INSTRUCTIONS } from "@/lib/prompts";

interface PromptInspectorModalProps {
  open: boolean;
  onClose: () => void;
}

type InspectorTab = "mastermind" | "workhorse" | "advocate" | "deterministic";

const TAB_CONTENT: Record<
  InspectorTab,
  {
    title: string;
    subtitle: string;
    modelBadge: string;
    systemPrompt: string;
    contractJson: string;
  }
> = {
  mastermind: {
    title: "Stage 01 · Aarav (Mastermind — The Strategist)",
    subtitle:
      "Locks timeline bounds (startTime + durationHours), venue setting rules, meal windows, and per-guest economics.",
    modelBadge: "gemini-3.5-flash-lite · ThinkingLevel.MINIMAL · temp 0.3",
    systemPrompt: AGENT_SYSTEM_INSTRUCTIONS.mastermind,
    contractJson: `{
  "eventSummary": "string",
  "hardConstraints": ["Exact budget == cap", "Reserve >= 5% (10% Outdoor)", "5-min timestamps, 0 overlaps"],
  "budgetStrategy": "string",
  "taskAssignments": [
    {
      "id": "task-schedule | task-budget | task-checklist",
      "area": "schedule | budget | checklist",
      "objective": "string",
      "mandatoryRules": ["string"]
    }
  ]
}`,
  },
  workhorse: {
    title: "Stage 02 & 04 · Maya (Workhorse — The Builder)",
    subtitle:
      "Executes Aarav's brief into Draft 1, then enters Revision Mode to patch Vikram's tickets and emit beforeAfterDiff[].",
    modelBadge: "gemini-3.5-flash-lite · temp 0.35 (draft) / 0.2 (revision)",
    systemPrompt: `[DRAFT MODE]\n${AGENT_SYSTEM_INSTRUCTIONS.workhorseDraft}\n\n[REVISION MODE]\n${AGENT_SYSTEM_INSTRUCTIONS.workhorseRevision}`,
    contractJson: `{
  "plan": {
    "title": "string",
    "summary": "string",
    "schedule": [{ "id", "startTime", "endTime", "title", "owner", "category", "notes" }],
    "budget": [{ "id", "category", "item", "estimatedCost", "basis", "priority" }],
    "checklist": [{ "id", "task", "phase", "dueDate", "owner", "priority" }],
    "totalBudgetAllocated": number
  },
  "changesMade": ["string"],
  "resolutions": [{ "issueId": "ISS-01", "status": "RESOLVED | NEEDS REVIEW", "actionTaken": "string" }],
  "beforeAfterDiff": [{ "metric": "string", "draftValue": "string", "finalValue": "string" }]
}`,
  },
  advocate: {
    title: "Stage 03 · Vikram (Devil's Advocate — The Auditor)",
    subtitle:
      "Combines 100% of deterministic code violations with real-world operational flaws tagged CRITICAL vs ADVISORY.",
    modelBadge: "gemini-3.5-flash-lite (fallback: gemini-3.8-flash LOW) · temp 0.25",
    systemPrompt: AGENT_SYSTEM_INSTRUCTIONS.advocate,
    contractJson: `{
  "passed": false,
  "score": 0..100,
  "verdict": "string",
  "issues": [
    {
      "id": "ISS-01",
      "severity": "critical | advisory",
      "area": "schedule | budget | checklist",
      "source": "deterministic | devils-advocate",
      "issue": "string",
      "fixInstruction": "string"
    }
  ]
}`,
  },
  deterministic: {
    title: "Pure TypeScript Validator & Auto-Repair Gate",
    subtitle:
      "Zero-LLM deterministic audit engine snapping 5-min timestamps, anchoring windows, and guaranteeing exact 100% budget math.",
    modelBadge: "Pure Deterministic Code · src/lib/validator.ts · 0ms",
    systemPrompt: `1. Clean 5-Minute Timestamps: snap every startTime/endTime to 5-min increments (10:00, 10:25, 12:30).
2. Strict Window & Zero Overlaps/Gaps: pack main schedule inside [startTime, startTime + durationHours] (optional T-45m Setup buffer before startTime).
3. Exact 100% Budget Parity: integer budget sums == exact cap; category & line percentages sum to exact 100% via Largest Remainder method.
4. Hard Rule Checks: meal/refreshment slot if crossing 12:30-14:00 or 19:30-21:30; Outdoor requires weather backup + >=10% reserve; veg_dietary / av_heavy checklist verification.`,
    contractJson: `enforceZeroOverlapsAndMath(input, plan, todayDate) -> {
  plan: EventPlan,        // 5-min snapped, 0 overlaps/gaps, exact cap
  autoRepairs: string[]   // appended transparently to changesMade[]
}
verifyExactBudgetParity(input, budget) -> {
  exactCapMatch: boolean,
  exactPercentParity: boolean, // largest-remainder sum === 100
  categoryShares: Array<{ category, amount, sharePct }>
}`,
  },
};

export function PromptInspectorModal({
  open,
  onClose,
}: PromptInspectorModalProps) {
  const [activeTab, setActiveTab] = useState<InspectorTab>("mastermind");

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  if (!open) return null;

  const current = TAB_CONTENT[activeTab];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#1E241E]/55 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-blueprint-title"
      onClick={onClose}
    >
      <div
        className="ed-modal-enter ed-paper w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 sm:p-8 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-dashed border-[#CFC4B0] pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[#264638]">
              <Code2 className="w-4 h-4" aria-hidden="true" />
              <span>Multi-Agent Architecture &amp; Live System Prompts</span>
            </div>
            <h2
              id="prompt-blueprint-title"
              className="font-serif-display text-2xl sm:text-3xl font-semibold text-[#1E241E] mt-1"
            >
              Prompt Blueprint
            </h2>
            <p className="text-[15px] text-[#4F574E] mt-1">
              Dynamically bound to the live system instructions, JSON schemas,
              and deterministic validator powering TrioPlan.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Prompt Blueprint"
            className="ed-press p-2 rounded-lg border border-[#CFC4B0] bg-[#EFE8DC] hover:bg-[#E5DCCB] text-[#1E241E] cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-stretch">
          <div className="rounded-xl p-3.5 flex items-center gap-3 bg-[#D8E3DA]/55 border border-[#264638]/25">
            <AgentAvatar agent="mastermind" mood="proud" size="sm" />
            <div className="min-w-0">
              <div className="text-[11px] font-mono font-bold uppercase text-[#264638]">
                01 · Aarav · Event Director
              </div>
              <div className="text-sm font-semibold text-[#1E241E]">
                Strategy Brief
              </div>
            </div>
          </div>

          <div className="rounded-xl p-3.5 flex items-center gap-3 bg-[#EEDAD3]/55 border border-[#B4563F]/25">
            <AgentAvatar agent="workhorse" mood="working" size="sm" />
            <div className="min-w-0">
              <div className="text-[11px] font-mono font-bold uppercase text-[#B4563F]">
                02 · Maya · Lead Producer
              </div>
              <div className="text-sm font-semibold text-[#1E241E]">
                Draft &amp; Patch
              </div>
            </div>
          </div>

          <div className="rounded-xl p-3.5 flex items-center gap-3 bg-[#EFE2C4]/65 border border-[#AE8228]/30">
            <AgentAvatar agent="advocate" mood="alert" size="sm" />
            <div className="min-w-0">
              <div className="text-[11px] font-mono font-bold uppercase text-[#AE8228]">
                03 · Vikram · Risk Hawk
              </div>
              <div className="text-sm font-semibold text-[#1E241E]">
                Audit &amp; Ticket
              </div>
            </div>
          </div>

          <div className="rounded-xl p-3.5 flex items-center gap-3 bg-[#D9E4DD]/70 border border-[#3A5F4D]/30">
            <ShieldCheck
              className="w-6 h-6 text-[#3A5F4D] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-[11px] font-mono font-bold uppercase text-[#3A5F4D]">
                04–05 · Verified
              </div>
              <div className="text-sm font-semibold text-[#1E241E]">
                Math &amp; Grid Gate
              </div>
            </div>
          </div>
        </div>

        <div
          className="flex flex-wrap gap-2 border-b border-[#CFC4B0] pb-3.5"
          role="tablist"
          aria-label="Prompt Stages"
        >
          {(
            [
              { id: "mastermind", label: "01 · Aarav (Mastermind)" },
              { id: "workhorse", label: "02/04 · Maya (Workhorse)" },
              { id: "advocate", label: "03 · Vikram (Devil's Advocate)" },
              { id: "deterministic", label: "Deterministic Gate" },
            ] as const
          ).map((t) => {
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(t.id)}
                className={`ed-press px-3.5 py-2 rounded-lg text-[13px] font-semibold border cursor-pointer ${
                  active
                    ? "bg-[#264638] text-[#F7F2E8] border-[#264638]"
                    : "bg-[#EFE8DC] text-[#4F574E] border-[#CFC4B0] hover:text-[#1E241E] hover:bg-[#E5DCCB]"
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        <div className="space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <h3 className="text-lg font-bold text-[#1E241E]">
                {current.title}
              </h3>
              <p className="text-[15px] text-[#4F574E] mt-0.5">
                {current.subtitle}
              </p>
            </div>
            <span className="text-xs font-mono font-medium px-3 py-1 rounded-full bg-[#E5DCCB] border border-[#CFC4B0] text-[#1E241E]">
              {current.modelBadge}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="rounded-xl bg-[#EFE8DC]/75 border border-[#CFC4B0] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#4F574E]">
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Exact System Instruction</span>
              </div>
              <pre className="text-[12.5px] font-mono text-[#1E241E] whitespace-pre-wrap leading-relaxed">
                {current.systemPrompt}
              </pre>
            </div>

            <div className="rounded-xl bg-[#EFE8DC]/75 border border-[#CFC4B0] p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#4F574E]">
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Strict JSON Contract</span>
              </div>
              <pre className="text-[12.5px] font-mono text-[#264638] whitespace-pre-wrap leading-relaxed">
                {current.contractJson}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
