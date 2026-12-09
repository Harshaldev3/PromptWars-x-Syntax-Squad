"use client";

import { useEffect, useState } from "react";
import { ArrowRight, Code2, ShieldCheck, X } from "lucide-react";
import { AgentAvatar } from "@/components/AgentAvatar";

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
    title: "Stage 01 · Aarav (Mastermind — Event Director)",
    subtitle:
      "Computes lead-time pressure, per-guest economics, and locks Primary Identity Rule so eventType is never polluted by stale context.",
    modelBadge: "gemini-3.5-flash-lite · ThinkingLevel.MINIMAL · temp 0.3",
    systemPrompt: `PRIMARY IDENTITY RULE: eventType is the PRIMARY identity of this event. Every schedule block, budget category, and checklist item MUST authentically belong to eventType. Ignore leftover or contradictory context notes.
Analyze daysUntilEvent, budgetPerGuest, and eventScale. Output hardConstraints + taskAssignments for schedule, budget, and checklist.`,
    contractJson: `{
  "eventSummary": "string",
  "hardConstraints": ["Total <= budget cap", "5%+ contingency", "0 overlaps"],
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
    title: "Stage 02 & 04 · Maya (Workhorse — Lead Producer)",
    subtitle:
      "Executes Aarav's brief into a draft EventPlan, then enters Revision Mode to resolve every ticket from Vikram.",
    modelBadge: "gemini-3.5-flash-lite · temp 0.35 (draft) / 0.2 (revision)",
    systemPrompt: `Draft Mode: Translate MastermindBrief into 6–10 non-overlapping 24h HH:MM schedule blocks, 6–9 positive-cost budget items (<= cap, >= 5% reserve), and 8–12 checklist tasks within [todayDate, eventDate].
Revision Mode: Resolve EVERY critical and warning ticket raised by the Deterministic Validator and Devil's Advocate. Return revised EventPlan + changesMade[].`,
    contractJson: `{
  "plan": {
    "title": "string",
    "summary": "string",
    "schedule": [{ "id", "startTime", "endTime", "title", "owner", "category", "notes" }],
    "budget": [{ "id", "category", "item", "estimatedCost", "basis", "priority" }],
    "checklist": [{ "id", "task", "phase", "dueDate", "owner", "priority" }],
    "totalBudgetAllocated": number
  },
  "changesMade": ["string (every fix applied)"]
}`,
  },
  advocate: {
    title: "Stage 03 · Vikram (Devil's Advocate — Risk Hawk)",
    subtitle:
      "Merges 100% of deterministic code violations with 2–4 real-world operational flaws and bounces concrete fix tickets back to Maya.",
    modelBadge: "gemini-3.5-flash-lite (fallback: gemini-3.8-flash LOW) · temp 0.25",
    systemPrompt: `Preserve ALL deterministicIssues verbatim (source: "deterministic") and uncover 2–4 real-world operational failures:
• Unrealistic per-guest catering/venue pricing
• Missing setup/teardown buffers or congested registration windows
• Forgotten AV/power backup, Wi-Fi capacity, permits, or first-aid
• Tight checklist lead times. Emit actionable fixInstruction tickets.`,
    contractJson: `{
  "passed": false,
  "score": 0..100,
  "verdict": "string",
  "issues": [
    {
      "id": "string",
      "severity": "critical | warning",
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
      "Zero-LLM deterministic audit engine running before Vikram AND again after Maya's final revision.",
    modelBadge: "Pure Deterministic Code · src/lib/validator.ts · 0ms",
    systemPrompt: `1. Budget Overflow (critical): exact sum(budget.estimatedCost) <= input.budget.
2. Positive Costs (critical): reject <= 0 or NaN line items.
3. Contingency Reserve (warning): >= 5% of input.budget in contingency/reserve/buffer.
4. Schedule Overlaps (critical): strict 24h HH:MM, end > start, zero overlapping ranges.
5. Checklist Date Bounds (critical): real ISO calendar date in [todayDate, input.date].
6. Post-Revision Auto-Repair (enforceZeroOverlapsAndMath): shifts overlaps forward preserving duration, clamps out-of-range dates, and trims proportional cap excess.`,
    contractJson: `enforceZeroOverlapsAndMath(input, plan, todayDate) -> {
  plan: EventPlan,        // 0 overlaps, exact totalBudgetAllocated, clamped dates
  autoRepairs: string[]   // appended transparently to changesMade[]
}
runDeterministicAudit(input, plan, todayDate) -> AuditIssue[]`,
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
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#070816]/80 backdrop-blur-md"
      role="dialog"
      aria-modal="true"
      aria-labelledby="prompt-blueprint-title"
      onClick={onClose}
    >
      <div
        className="tp-modal-enter tp-glass w-full max-w-4xl max-h-[90vh] overflow-y-auto rounded-2xl p-6 sm:p-7 space-y-6"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4 border-b border-white/15 pb-5">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-mono font-bold uppercase tracking-wider text-[#22D3EE]">
              <Code2 className="w-4 h-4" aria-hidden="true" />
              <span>Multi-Agent Architecture &amp; Contracts</span>
            </div>
            <h2
              id="prompt-blueprint-title"
              className="text-2xl sm:text-3xl font-extrabold text-white mt-1"
            >
              Prompt Blueprint
            </h2>
            <p className="text-[15px] text-[#CBD5E1] mt-1">
              Inspect the 4-stage adversarial state machine, JSON contracts, and
              deterministic code checks powering TrioPlan.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Prompt Blueprint"
            className="tp-press p-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/15 text-white cursor-pointer"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 items-stretch">
          <div className="tp-glass-nested rounded-xl p-3.5 flex items-center gap-3">
            <AgentAvatar agent="mastermind" mood="proud" size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-mono font-bold uppercase text-[#22D3EE]">
                01 · Aarav
              </div>
              <div className="text-sm font-semibold text-white">
                Strategy Brief
              </div>
            </div>
          </div>

          <div className="tp-glass-nested rounded-xl p-3.5 flex items-center gap-3">
            <AgentAvatar agent="workhorse" mood="working" size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-mono font-bold uppercase text-[#34D399]">
                02 · Maya
              </div>
              <div className="text-sm font-semibold text-white">
                Initial Draft
              </div>
            </div>
          </div>

          <div className="tp-glass-nested rounded-xl p-3.5 flex items-center gap-3 border-rose-400/40">
            <AgentAvatar agent="advocate" mood="alert" size="sm" />
            <div className="min-w-0">
              <div className="text-xs font-mono font-bold uppercase text-[#FB7185]">
                03 · Vikram + TS
              </div>
              <div className="text-sm font-semibold text-white">
                Reject &amp; Ticket
              </div>
            </div>
          </div>

          <div className="tp-glass-nested rounded-xl p-3.5 flex items-center gap-3 border-emerald-400/40">
            <ShieldCheck
              className="w-6 h-6 text-[#34D399] shrink-0"
              aria-hidden="true"
            />
            <div className="min-w-0">
              <div className="text-xs font-mono font-bold uppercase text-[#34D399]">
                04 · Maya + Gate
              </div>
              <div className="text-sm font-semibold text-white">
                Patch &amp; Verify
              </div>
            </div>
          </div>
        </div>

        <div
          className="flex flex-wrap gap-2 border-b border-white/15 pb-3"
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
                className={`tp-press px-3.5 py-2 rounded-lg text-[13px] font-semibold border cursor-pointer ${
                  active
                    ? "bg-gradient-to-r from-[#00E5FF] to-[#34D399] text-[#070816] border-transparent"
                    : "bg-white/5 text-[#CBD5E1] border-white/15 hover:text-white hover:border-cyan-400/40"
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
              <h3 className="text-lg font-bold text-white">{current.title}</h3>
              <p className="text-[15px] text-[#CBD5E1] mt-0.5">
                {current.subtitle}
              </p>
            </div>
            <span className="text-xs font-mono font-bold px-3 py-1 rounded-full bg-white/10 border border-white/15 text-[#22D3EE]">
              {current.modelBadge}
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="tp-glass-nested rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                <span>System Instruction &amp; Rules</span>
              </div>
              <pre className="text-[13px] font-mono text-white whitespace-pre-wrap leading-relaxed">
                {current.systemPrompt}
              </pre>
            </div>

            <div className="tp-glass-nested rounded-xl p-4 space-y-2">
              <div className="flex items-center gap-1.5 text-xs font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
                <Code2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Strict JSON Contract</span>
              </div>
              <pre className="text-[13px] font-mono text-[#34D399] whitespace-pre-wrap leading-relaxed">
                {current.contractJson}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
