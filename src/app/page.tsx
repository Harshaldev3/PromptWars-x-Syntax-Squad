"use client";

import {
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  AlertCircle,
  AlertTriangle,
  ArrowDown,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  Download,
  FileDown,
  FileText,
  RotateCcw,
} from "lucide-react";
import { AuditDiffTab } from "@/components/AuditDiffTab";
import { BudgetTab } from "@/components/BudgetTab";
import { ChecklistTab } from "@/components/ChecklistTab";
import {
  CommandPanel,
  JUDGE_PRESETS,
  type JudgePreset,
} from "@/components/CommandPanel";
import { CrisisBar, type ShockKind } from "@/components/CrisisBar";
import { HeaderBar } from "@/components/HeaderBar";
import { KpiBar } from "@/components/KpiBar";
import { PromptInspectorModal } from "@/components/PromptInspectorModal";
import { ScheduleTab } from "@/components/ScheduleTab";
import { WarRoomStrip } from "@/components/WarRoomStrip";
import {
  downloadFile,
  exportPlanDossierPDF,
  formatCurrency,
  planToCSV,
  planToMarkdown,
} from "@/lib/export";
import type {
  AuditIssue,
  AuditReport,
  BeforeAfterDiffItem,
  BudgetParitySummary,
  ChecklistItem,
  EngineMode,
  EventInput,
  EventPlan,
  MastermindBrief,
  StreamEvent,
  StreamStage,
} from "@/lib/types";
import { verifyExactBudgetParity } from "@/lib/validator";

type VerifiedPayload = Extract<StreamEvent, { type: "verified" }>["data"];
type RevisionPayload = Extract<
  StreamEvent,
  { type: "workhorse_revision" }
>["data"];

type WorkspaceTab = "schedule" | "budget" | "audit";

interface PlanSnapshot {
  input: EventInput;
  draft: EventPlan | null;
  auditReport: AuditReport | null;
  revision: RevisionPayload;
  verifiedData: VerifiedPayload | null;
}

function getClientTodayISO(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function addDaysISO(baseIso: string, deltaDays: number): string {
  const [y, m, d] = baseIso.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const dd = String(dt.getUTCDate()).padStart(2, "0");
  return `${yy}-${mm}-${dd}`;
}

function slugifyFilename(title: string): string {
  return (
    title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 48) || "trioplan"
  );
}

function makeChecklistStorageKey(title: string, eventDate: string): string {
  return `trioplan:checklist:${slugifyFilename(title)}:${eventDate}`;
}

function makeCustomTasksStorageKey(title: string, eventDate: string): string {
  return `trioplan:custom_tasks:${slugifyFilename(title)}:${eventDate}`;
}

function readStoredJson<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const saved = window.localStorage.getItem(key);
    return saved ? (JSON.parse(saved) as T) : fallback;
  } catch {
    return fallback;
  }
}

const emptySubscribe = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

const DEFAULT_INPUT: EventInput = {
  eventType: JUDGE_PRESETS[0].eventType,
  date: "",
  startTime: JUDGE_PRESETS[0].startTime,
  durationHours: JUDGE_PRESETS[0].durationHours,
  venueSetting: JUDGE_PRESETS[0].venueSetting,
  budget: JUDGE_PRESETS[0].budget,
  currency: JUDGE_PRESETS[0].currency,
  guests: JUDGE_PRESETS[0].guests,
  constraints: [...JUDGE_PRESETS[0].constraints],
  context: JUDGE_PRESETS[0].context,
};

export default function TrioPlanWorkspacePage() {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    getClientMounted,
    getServerMounted
  );
  const todayIso = useMemo(
    () => (isMounted ? getClientTodayISO() : ""),
    [isMounted]
  );

  const [formState, setFormState] = useState<EventInput>(DEFAULT_INPUT);
  const [isPresetContext, setIsPresetContext] = useState(true);
  const [activeInput, setActiveInput] = useState<EventInput | null>(null);
  const [briefExpanded, setBriefExpanded] = useState(true);
  const [promptModalOpen, setPromptModalOpen] = useState(false);

  const [stage, setStage] = useState<StreamStage | "idle">("idle");
  const [statusMessage, setStatusMessage] = useState<string>("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [isCrisisMode, setIsCrisisMode] = useState(false);
  const [activeCrisis, setActiveCrisis] = useState<ShockKind | null>(null);
  const [crisisLabel, setCrisisLabel] = useState<string>("");
  const [lastShockTitle, setLastShockTitle] = useState<string>("");
  const [previousPlanSnapshot, setPreviousPlanSnapshot] =
    useState<PlanSnapshot | null>(null);
  const [diffExpanded, setDiffExpanded] = useState(true);
  const [shakeActive, setShakeActive] = useState(false);
  const [elapsedMs, setElapsedMs] = useState(0);

  const [engineMode, setEngineMode] = useState<EngineMode | null>(null);
  const [brief, setBrief] = useState<MastermindBrief | null>(null);
  const [draft, setDraft] = useState<EventPlan | null>(null);
  const [auditReport, setAuditReport] = useState<AuditReport | null>(null);
  const [revision, setRevision] = useState<RevisionPayload | null>(null);
  const [verifiedData, setVerifiedData] = useState<VerifiedPayload | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>("schedule");
  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [customTasks, setCustomTasks] = useState<ChecklistItem[]>([]);
  const [copiedMarkdown, setCopiedMarkdown] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const tabRefs = useRef<Record<WorkspaceTab, HTMLButtonElement | null>>({
    schedule: null,
    budget: null,
    audit: null,
  });
  const tabIndicatorRef = useRef<HTMLSpanElement | null>(null);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  const effectiveFormState = useMemo<EventInput>(
    () => ({
      ...formState,
      date: formState.date || (todayIso ? addDaysISO(todayIso, 14) : ""),
    }),
    [formState, todayIso]
  );

  const activePlan = verifiedData?.plan ?? revision?.plan ?? null;
  const activeChangesMade =
    verifiedData?.changesMade ?? revision?.changesMade ?? [];
  const activeResolutions =
    verifiedData?.resolutions ?? revision?.resolutions;
  const activeBeforeAfterDiff =
    verifiedData?.beforeAfterDiff ?? revision?.beforeAfterDiff;
  const activeFinalAudit =
    verifiedData?.finalAudit ?? revision?.finalAudit ?? null;

  const computedParity = useMemo<BudgetParitySummary | undefined>(() => {
    if (verifiedData?.budgetParity) return verifiedData.budgetParity;
    if (activePlan && activeInput) {
      return verifyExactBudgetParity(activeInput, activePlan.budget);
    }
    return undefined;
  }, [verifiedData, activePlan, activeInput]);

  const checklistStorageKey = useMemo(() => {
    if (!activePlan || !activeInput) return null;
    return makeChecklistStorageKey(activePlan.title, activeInput.date);
  }, [activePlan, activeInput]);

  const customTasksStorageKey = useMemo(() => {
    if (!activePlan || !activeInput) return null;
    return makeCustomTasksStorageKey(activePlan.title, activeInput.date);
  }, [activePlan, activeInput]);

  useLayoutEffect(() => {
    const activeEl = tabRefs.current[activeTab];
    const indicatorEl = tabIndicatorRef.current;
    if (!activeEl || !indicatorEl) return;
    indicatorEl.style.transform = `translateX(${activeEl.offsetLeft}px)`;
    indicatorEl.style.width = `${activeEl.offsetWidth}px`;
  }, [activeTab, activePlan, previousPlanSnapshot]);

  const toggleChecklistItem = (id: string) => {
    setCheckedIds((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      if (checklistStorageKey && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            checklistStorageKey,
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      return next;
    });
  };

  const handleAddCustomTask = (newItem: {
    task: string;
    phase: ChecklistItem["phase"];
    dueDate: string;
  }) => {
    const created: ChecklistItem = {
      id: `custom-${Date.now()}`,
      task: newItem.task,
      phase: newItem.phase,
      dueDate: newItem.dueDate,
      owner: "Organizer",
      priority: "normal",
    };

    setCustomTasks((prev) => {
      const next = [...prev, created];
      if (customTasksStorageKey && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            customTasksStorageKey,
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      return next;
    });
  };

  const handleRemoveCustomTask = (id: string) => {
    setCustomTasks((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (customTasksStorageKey && typeof window !== "undefined") {
        try {
          window.localStorage.setItem(
            customTasksStorageKey,
            JSON.stringify(next)
          );
        } catch {
          // Ignore storage quota errors
        }
      }
      return next;
    });
  };

  const stopTimer = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  };

  const cancelInFlight = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopTimer();
    setIsStreaming(false);
    setActiveCrisis(null);
  };

  const handleReset = () => {
    cancelInFlight();
    setStage("idle");
    setStatusMessage("");
    setErrorMessage(null);
    setIsCrisisMode(false);
    setCrisisLabel("");
    setLastShockTitle("");
    setPreviousPlanSnapshot(null);
    setEngineMode(null);
    setElapsedMs(0);
    setBrief(null);
    setDraft(null);
    setAuditReport(null);
    setRevision(null);
    setVerifiedData(null);
    setCheckedIds({});
    setCustomTasks([]);
    setActiveInput(null);
    setBriefExpanded(true);
    setActiveTab("schedule");
  };

  async function executeStream(
    targetInput: EventInput,
    crisisFlag: boolean,
    shockKind: ShockKind | null,
    crisisHeadline = ""
  ) {
    cancelInFlight();

    const controller = new AbortController();
    abortRef.current = controller;

    setErrorMessage(null);
    setIsStreaming(true);
    setIsCrisisMode(crisisFlag);
    setActiveCrisis(shockKind);
    setCrisisLabel(crisisHeadline);
    setActiveInput(targetInput);
    setBriefExpanded(false);
    setElapsedMs(0);
    setEngineMode(null);

    if (crisisFlag) {
      setStage("mastermind");
      setStatusMessage(
        "Crisis shock injected—re-running 3-agent streaming debate..."
      );
      setBrief(null);
      setDraft(null);
      setAuditReport(null);
      setRevision(null);
      setVerifiedData(null);
      setShakeActive(true);
      setTimeout(() => setShakeActive(false), 320);
    } else {
      setPreviousPlanSnapshot(null);
      setLastShockTitle("");
      setStage("mastermind");
      setStatusMessage("Aarav, Maya, and Vikram are entering the room...");
      setBrief(null);
      setDraft(null);
      setAuditReport(null);
      setRevision(null);
      setVerifiedData(null);
      setCustomTasks([]);
      setActiveTab("schedule");
    }

    const startedAt = Date.now();
    timerRef.current = setInterval(() => {
      setElapsedMs(Date.now() - startedAt);
    }, 100);

    try {
      const response = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "plan", input: targetInput }),
        signal: controller.signal,
      });

      if (!response.ok) {
        let errDetail = `Request failed (${response.status})`;
        try {
          const parsed = (await response.json()) as { error?: string };
          if (parsed.error) errDetail = parsed.error;
        } catch {
          const txt = await response.text();
          if (txt) errDetail = txt;
        }
        throw new Error(errDetail);
      }

      if (!response.body) {
        throw new Error("Empty SSE stream received from /api/plan.");
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      const applyEvent = (event: StreamEvent) => {
        switch (event.type) {
          case "status":
            setStage(event.stage);
            setStatusMessage(event.message);
            break;
          case "mastermind":
            setBrief(event.data);
            break;
          case "workhorse_draft":
            setDraft(event.data);
            break;
          case "advocate_audit":
            setAuditReport(event.data);
            break;
          case "workhorse_revision":
            setRevision(event.data);
            break;
          case "verified": {
            setVerifiedData(event.data);
            setEngineMode(event.engineMode);
            setDiffExpanded(true);
            setCheckedIds(
              readStoredJson<Record<string, boolean>>(
                makeChecklistStorageKey(event.data.plan.title, targetInput.date),
                {}
              )
            );
            setCustomTasks(
              readStoredJson<ChecklistItem[]>(
                makeCustomTasksStorageKey(
                  event.data.plan.title,
                  targetInput.date
                ),
                []
              )
            );
            if (crisisFlag) {
              setActiveTab("audit");
            }
            break;
          }
          case "error":
            setErrorMessage(event.message);
            setStage("error");
            break;
          case "metrics":
            break;
        }
      };

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const chunks = buffer.split("\n\n");
        buffer = chunks.pop() ?? "";

        for (const chunk of chunks) {
          const dataLines = chunk
            .split("\n")
            .filter((line) => line.startsWith("data:"))
            .map((line) => line.slice(5).trim());
          if (dataLines.length === 0) continue;
          const parsed = JSON.parse(dataLines.join("\n")) as StreamEvent;
          applyEvent(parsed);
        }
      }

      if (buffer.trim().startsWith("data:")) {
        const parsed = JSON.parse(
          buffer.trim().slice(5).trim()
        ) as StreamEvent;
        applyEvent(parsed);
      }
    } catch (err) {
      if (err instanceof DOMException && err.name === "AbortError") {
        setStage("idle");
        setStatusMessage("Run cancelled.");
        return;
      }
      const msg = err instanceof Error ? err.message : String(err);
      setErrorMessage(msg);
      setStage("error");
    } finally {
      stopTimer();
      setElapsedMs(Date.now() - startedAt);
      setIsStreaming(false);
      setActiveCrisis(null);
      if (abortRef.current === controller) {
        abortRef.current = null;
      }
    }
  }

  const handleFormChange = (
    next: EventInput,
    nextIsPresetContext?: boolean
  ) => {
    setFormState(next);
    if (typeof nextIsPresetContext === "boolean") {
      setIsPresetContext(nextIsPresetContext);
    }
  };

  const handleDeployPlan = (input: EventInput) => {
    const cleanInput: EventInput = {
      ...input,
      date: input.date || addDaysISO(todayIso || getClientTodayISO(), 14),
      context: input.context?.trim() || undefined,
    };
    setFormState(cleanInput);
    void executeStream(cleanInput, false, null);
  };

  const handleSelectPreset = (preset: JudgePreset) => {
    const baseToday = todayIso || getClientTodayISO();
    const nextInput: EventInput = {
      eventType: preset.eventType,
      date: addDaysISO(baseToday, preset.daysAhead),
      startTime: preset.startTime,
      durationHours: preset.durationHours,
      venueSetting: preset.venueSetting,
      budget: preset.budget,
      currency: preset.currency,
      guests: preset.guests,
      constraints: [...preset.constraints],
      context: preset.context,
    };
    setFormState(nextInput);
    setIsPresetContext(true);
    void executeStream(nextInput, false, null);
  };

  const handleTriggerCrisis = (shockKind: ShockKind) => {
    if (!revision || !activeInput) return;

    if (!previousPlanSnapshot) {
      setPreviousPlanSnapshot({
        input: activeInput,
        draft,
        auditReport,
        revision,
        verifiedData,
      });
    }

    let updatedInput: EventInput = { ...activeInput };
    let headline = "";
    let shockTitle = "";

    if (shockKind === "budget_cut") {
      const reduced = Math.max(1000, Math.round(activeInput.budget * 0.8));
      updatedInput = {
        ...activeInput,
        budget: reduced,
        constraints: activeInput.constraints.includes("tight_budget")
          ? activeInput.constraints
          : [...activeInput.constraints, "tight_budget"],
      };
      headline = `-20% BUDGET CUT (${formatCurrency(reduced, activeInput.currency)})`;
      shockTitle = "-20% Budget Cut";
    } else if (shockKind === "guest_surge") {
      const surged = Math.max(
        activeInput.guests + 10,
        Math.round(activeInput.guests * 1.5)
      );
      updatedInput = { ...activeInput, guests: surged };
      headline = `+50% GUEST SURGE (${surged} GUESTS)`;
      shockTitle = "+50% Guest Surge";
    } else if (shockKind === "switch_outdoor") {
      updatedInput = {
        ...activeInput,
        venueSetting: "Outdoor",
        context: [
          activeInput.context,
          "CRISIS: Relocated to Outdoor venue; requires rain shelter backup & >=10% contingency.",
        ]
          .filter(Boolean)
          .join(" | "),
      };
      headline = "SWITCHED TO OUTDOOR VENUE (WEATHER & 10% RESERVE)";
      shockTitle = "Switch to Outdoor";
    } else {
      updatedInput = {
        ...activeInput,
        constraints: activeInput.constraints.includes("av_heavy")
          ? activeInput.constraints
          : [...activeInput.constraints, "av_heavy"],
        context: [
          activeInput.context,
          "CRISIS: AV / Power failure risk — require UPS/generator backup, soundcheck & acoustic fallback.",
        ]
          .filter(Boolean)
          .join(" | "),
      };
      headline = "AV / POWER FAILURE SIMULATION (REDUNDANCY LOCKED)";
      shockTitle = "AV / Power Failure";
    }

    setLastShockTitle(shockTitle);
    setFormState(updatedInput);
    void executeStream(updatedInput, true, shockKind, headline);
  };

  const handleRevertToOriginal = () => {
    if (!previousPlanSnapshot) return;
    cancelInFlight();
    setActiveInput(previousPlanSnapshot.input);
    setFormState(previousPlanSnapshot.input);
    setDraft(previousPlanSnapshot.draft);
    setAuditReport(previousPlanSnapshot.auditReport);
    setRevision(previousPlanSnapshot.revision);
    setVerifiedData(previousPlanSnapshot.verifiedData);
    setPreviousPlanSnapshot(null);
    setIsCrisisMode(false);
    setLastShockTitle("");
    setStage("verified");
  };

  const handleCopyMarkdown = async () => {
    if (!activePlan || !activeInput) return;
    const planWithCustom: EventPlan = {
      ...activePlan,
      checklist: [...activePlan.checklist, ...customTasks],
    };
    const md = planToMarkdown(planWithCustom, activeInput, auditReport);
    try {
      await navigator.clipboard.writeText(md);
      setCopiedMarkdown(true);
      setTimeout(() => setCopiedMarkdown(false), 2000);
    } catch {
      downloadFile(
        md,
        `${slugifyFilename(activePlan.title)}.md`,
        "text/markdown;charset=utf-8"
      );
    }
  };

  const handleDownloadMarkdown = () => {
    if (!activePlan || !activeInput) return;
    const planWithCustom: EventPlan = {
      ...activePlan,
      checklist: [...activePlan.checklist, ...customTasks],
    };
    const md = planToMarkdown(planWithCustom, activeInput, auditReport);
    downloadFile(
      md,
      `${slugifyFilename(activePlan.title)}.md`,
      "text/markdown;charset=utf-8"
    );
  };

  const handleDownloadCSV = () => {
    if (!activePlan) return;
    const planWithCustom: EventPlan = {
      ...activePlan,
      checklist: [...activePlan.checklist, ...customTasks],
    };
    const csv = planToCSV(planWithCustom);
    downloadFile(
      csv,
      `${slugifyFilename(activePlan.title)}.csv`,
      "text/csv;charset=utf-8"
    );
  };

  const handlePrintOrSavePDF = () => {
    if (!activePlan || !activeInput) return;
    exportPlanDossierPDF({
      plan: {
        ...activePlan,
        checklist: [...activePlan.checklist, ...customTasks],
      },
      input: activeInput,
      checkedIds,
    });
  };

  const scrollToChecklist = () => {
    const el = document.getElementById("action-checklist");
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  };

  // Compute Category Deltas & Before/After Impact Cards for Crisis Diff
  const crisisCategoryDeltas = useMemo(() => {
    if (!previousPlanSnapshot || !activePlan || !activeInput) return [];
    const oldMap = new Map<string, number>();
    for (const item of previousPlanSnapshot.revision.plan.budget) {
      oldMap.set(
        item.category,
        (oldMap.get(item.category) ?? 0) + item.estimatedCost
      );
    }
    const newMap = new Map<string, number>();
    for (const item of activePlan.budget) {
      newMap.set(
        item.category,
        (newMap.get(item.category) ?? 0) + item.estimatedCost
      );
    }
    const allCats = Array.from(new Set([...oldMap.keys(), ...newMap.keys()]));
    return allCats
      .map((cat) => {
        const prevAmt = oldMap.get(cat) ?? 0;
        const nextAmt = newMap.get(cat) ?? 0;
        return {
          category: cat,
          prevAmt,
          nextAmt,
          delta: nextAmt - prevAmt,
        };
      })
      .filter((d) => d.delta !== 0);
  }, [previousPlanSnapshot, activePlan, activeInput]);

  const crisisDiffCards = useMemo<BeforeAfterDiffItem[]>(() => {
    if (!previousPlanSnapshot || !activePlan || !activeInput) return [];
    const prev = previousPlanSnapshot;
    const prevPerGuest =
      prev.revision.plan.totalBudgetAllocated / Math.max(prev.input.guests, 1);
    const nextPerGuest =
      activePlan.totalBudgetAllocated / Math.max(activeInput.guests, 1);

    return [
      {
        metric: "Budget Cap",
        draftValue: formatCurrency(
          prev.revision.plan.totalBudgetAllocated,
          prev.input.currency
        ),
        finalValue: formatCurrency(
          activePlan.totalBudgetAllocated,
          activeInput.currency
        ),
      },
      {
        metric: "Per-Guest Economics",
        draftValue: `${formatCurrency(prevPerGuest, prev.input.currency)}/guest`,
        finalValue: `${formatCurrency(nextPerGuest, activeInput.currency)}/guest`,
      },
      {
        metric: "Venue & Headcount",
        draftValue: `${prev.input.venueSetting} · ${prev.input.guests} guests`,
        finalValue: `${activeInput.venueSetting} · ${activeInput.guests} guests`,
      },
      {
        metric: "Plan Footprint",
        draftValue: `${prev.revision.plan.schedule.length} slots · ${prev.revision.plan.checklist.length} tasks`,
        finalValue: `${activePlan.schedule.length} slots · ${activePlan.checklist.length} tasks`,
      },
    ];
  }, [previousPlanSnapshot, activePlan, activeInput]);

  const combinedChecklist = useMemo(
    () => (activePlan ? [...activePlan.checklist, ...customTasks] : customTasks),
    [activePlan, customTasks]
  );

  const checklistDoneCount = combinedChecklist.filter((item) =>
    Boolean(checkedIds[item.id])
  ).length;
  const checklistTotalCount = combinedChecklist.length;

  const tabs: Array<{ id: WorkspaceTab; label: string }> = [
    { id: "schedule", label: "Schedule Flow" },
    { id: "budget", label: "Budget Split" },
    {
      id: "audit",
      label: `Redline Audit (${
        activeResolutions
          ? activeResolutions.filter((r) => r.status === "RESOLVED").length
          : auditReport?.issues.length ?? 0
      } Resolved)`,
    },
  ];

  const handleTabKeyDown = (
    e: React.KeyboardEvent<HTMLButtonElement>,
    idx: number
  ) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      setActiveTab(tabs[(idx + 1) % tabs.length].id);
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      setActiveTab(tabs[(idx - 1 + tabs.length) % tabs.length].id);
    }
  };

  const remainingDetIssues: AuditIssue[] =
    activeFinalAudit?.remainingDeterministicIssues ?? [];

  const isStudioActive = Boolean(
    isStreaming || brief || draft || auditReport || activePlan || errorMessage
  );
  const isBriefCollapsed = !briefExpanded && isStudioActive;
  const isVerified = Boolean(
    activeFinalAudit?.passed && remainingDetIssues.length === 0
  );

  return (
    <div className="relative min-h-screen flex flex-col bg-[#070816] overflow-x-hidden">
      {/* Moving Ambient Neon Aurora Background */}
      <div
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden no-print"
        aria-hidden="true"
      >
        <div className="tp-aurora-blob-1 absolute -top-32 -left-24 w-[540px] h-[540px] rounded-full bg-[#00E5FF]/15 blur-[130px]" />
        <div className="tp-aurora-blob-2 absolute top-1/4 -right-32 w-[580px] h-[580px] rounded-full bg-[#FF2E93]/15 blur-[140px]" />
        <div className="tp-aurora-blob-3 absolute -bottom-32 left-1/3 w-[520px] h-[520px] rounded-full bg-[#8B5CF6]/20 blur-[135px]" />
      </div>

      <div className="relative z-10 min-h-screen flex flex-col">
        <HeaderBar
          stage={stage}
          isStreaming={isStreaming}
          isCrisisActive={isCrisisMode}
          elapsedMs={elapsedMs}
          hasPlan={isStudioActive}
          isVerified={isVerified}
          engineMode={engineMode}
          onReset={handleReset}
          onOpenPromptBlueprint={() => setPromptModalOpen(true)}
        />

        <PromptInspectorModal
          open={promptModalOpen}
          onClose={() => setPromptModalOpen(false)}
        />

        <main
          className={`flex-1 max-w-[1560px] w-full mx-auto px-6 lg:px-10 py-8 space-y-8 ${
            shakeActive ? "tp-tension-shake" : ""
          }`}
        >
          <div className="no-print">
            <CommandPanel
              formState={effectiveFormState}
              activeInput={activeInput}
              todayIso={todayIso}
              isStreaming={isStreaming}
              isCollapsed={isBriefCollapsed}
              isPresetContext={isPresetContext}
              elapsedMs={elapsedMs}
              onChange={handleFormChange}
              onSubmit={handleDeployPlan}
              onSelectPreset={handleSelectPreset}
              onToggleCollapse={() => setBriefExpanded((prev) => !prev)}
              onCancel={cancelInFlight}
            />
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="tp-glass border-rose-400/50 border-l-4 border-l-[#FF2E63] rounded-2xl p-5 flex items-start gap-3 text-[15px] text-[#FB7185]"
            >
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div>
                <div className="font-bold">Pipeline Error</div>
                <p className="mt-1 text-white">{errorMessage}</p>
              </div>
            </div>
          )}

          {isStreaming && isCrisisMode && (
            <div
              role="status"
              className="rounded-2xl border border-rose-300/60 bg-gradient-to-r from-[#FF2E63] to-[#FF2E93] text-white px-6 py-4 flex items-center gap-3 shadow-[0_0_28px_rgba(255,46,99,0.45)]"
            >
              <AlertTriangle
                className="w-5 h-5 shrink-0 animate-pulse"
                aria-hidden="true"
              />
              <div className="text-[15px] font-mono font-bold tracking-wide">
                CRISIS WAVE ACTIVE: {crisisLabel} — CREW RE-RUNNING 3-AGENT DEBATE...
              </div>
            </div>
          )}

          {/* FULL-WIDTH TOP SECTION: Event Plan Header + 3-Card KPI Row */}
          {activePlan && activeFinalAudit && activeInput && (
            <div className="space-y-6">
              <section className="tp-glass rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6 relative overflow-hidden">
                <div
                  className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#00E5FF] via-[#8B5CF6] to-[#FF2E93] no-print"
                  aria-hidden="true"
                />
                <div className="max-w-4xl space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span
                      className={`text-xs font-mono font-bold uppercase px-2.5 py-0.5 rounded border ${
                        isVerified
                          ? "bg-emerald-400/12 text-[#34D399] border-emerald-400/35"
                          : "bg-amber-400/15 text-amber-300 border-amber-400/40"
                      }`}
                    >
                      {isVerified
                        ? `Verified · ${activeFinalAudit.finalScore}/100`
                        : `Needs Human Approval · ${remainingDetIssues.length} Flag(s)`}
                    </span>
                    {engineMode && (
                      <span
                        className={`text-xs font-mono font-bold uppercase px-2.5 py-0.5 rounded border ${
                          engineMode === "live-gemini"
                            ? "bg-cyan-400/12 text-[#22D3EE] border-cyan-400/35"
                            : "bg-amber-400/15 text-amber-200 border-amber-400/40"
                        }`}
                      >
                        {engineMode === "live-gemini"
                          ? "Live Gemini AI"
                          : "Demo Fallback Engine"}
                      </span>
                    )}
                    {isCrisisMode && (
                      <span className="text-xs font-mono font-bold uppercase px-2.5 py-0.5 rounded bg-rose-500/15 text-[#FB7185] border border-rose-400/40">
                        Crisis-Rebalanced
                      </span>
                    )}
                  </div>

                  <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white leading-tight">
                    {activePlan.title}
                  </h1>
                  <p className="text-base text-[#CBD5E1] leading-relaxed">
                    {activePlan.summary}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0 no-print">
                  <button
                    type="button"
                    onClick={handleCopyMarkdown}
                    className="tp-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 hover:border-cyan-400/40 text-[14px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] cursor-pointer"
                  >
                    {copiedMarkdown ? (
                      <Check
                        className="w-4 h-4 text-[#34D399]"
                        aria-hidden="true"
                      />
                    ) : (
                      <Copy className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>{copiedMarkdown ? "Copied!" : "Copy Markdown"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadMarkdown}
                    className="tp-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 hover:border-cyan-400/40 text-[14px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] cursor-pointer"
                  >
                    <FileDown className="w-4 h-4" aria-hidden="true" />
                    <span>Download .md</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownloadCSV}
                    className="tp-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 hover:border-cyan-400/40 text-[14px] font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#22D3EE] cursor-pointer"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>CSV</span>
                  </button>

                  <button
                    type="button"
                    onClick={handlePrintOrSavePDF}
                    className="tp-press inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-gradient-to-r from-[#00E5FF] to-[#34D399] hover:brightness-110 text-[14px] font-extrabold text-[#070816] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-cyan-300 cursor-pointer"
                  >
                    <FileText className="w-4 h-4" aria-hidden="true" />
                    <span>Print / Save PDF</span>
                  </button>
                </div>
              </section>

              <KpiBar
                input={activeInput}
                plan={activePlan}
                auditReport={auditReport}
                changesCount={activeChangesMade.length}
                resolutions={activeResolutions}
                budgetParity={computedParity}
                finalAudit={activeFinalAudit}
                onInspectAudit={() => setActiveTab("audit")}
              />
            </div>
          )}

          {/* ONE-CLICK CRISIS BAR DIRECTLY ABOVE DELIVERABLES */}
          {activePlan && activeInput && (
            <CrisisBar
              input={activeInput}
              disabled={isStreaming}
              activeCrisis={activeCrisis}
              onTriggerCrisis={handleTriggerCrisis}
            />
          )}

          {/* 2-COLUMN STUDIO SPLIT */}
          {isStudioActive && (
            <div className="grid grid-cols-1 xl:grid-cols-[380px_1fr] gap-8 items-start">
              <aside className="xl:sticky xl:top-20 space-y-6 no-print">
                <WarRoomStrip
                  currentStage={stage}
                  statusMessage={statusMessage}
                  isCrisisMode={isCrisisMode}
                  engineMode={engineMode}
                  brief={brief}
                  draft={draft}
                  auditReport={auditReport}
                  changesCount={activeChangesMade.length}
                  beforeAfterDiff={activeBeforeAfterDiff}
                  finalBudgetAllocated={activePlan?.totalBudgetAllocated}
                  currency={activeInput?.currency ?? formState.currency}
                  finalAudit={activeFinalAudit}
                />
              </aside>

              <div className="min-w-0 space-y-6">
                {isStreaming && !activePlan && (
                  <section
                    className="space-y-5"
                    aria-label="Building Audited Event Plan"
                  >
                    <div className="tp-glass rounded-2xl p-5 flex items-center justify-between text-[15px] font-mono text-[#CBD5E1]">
                      <span>{statusMessage || "Crew collaborating..."}</span>
                      <span className="tabular-nums font-bold text-[#22D3EE]">
                        {(elapsedMs / 1000).toFixed(1)}s
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                      {[0, 1, 2].map((slot) => (
                        <div
                          key={slot}
                          className="tp-glass h-32 rounded-2xl p-6 animate-pulse"
                        >
                          <div className="h-4 w-28 bg-white/15 rounded" />
                          <div className="h-8 w-40 bg-white/15 rounded mt-4" />
                        </div>
                      ))}
                    </div>
                    <div className="tp-glass h-72 rounded-2xl p-6 animate-pulse space-y-4">
                      <div className="h-6 w-56 bg-white/15 rounded" />
                      <div className="h-4 w-full bg-white/10 rounded" />
                      <div className="h-4 w-5/6 bg-white/10 rounded" />
                      <div className="h-4 w-2/3 bg-white/10 rounded" />
                    </div>
                  </section>
                )}

                {/* Collapsible Crisis Impact Diff: Original vs. Revised */}
                {activePlan &&
                  activeInput &&
                  previousPlanSnapshot &&
                  !isStreaming && (
                    <section
                      className="tp-glass rounded-2xl border border-rose-400/45 overflow-hidden"
                      aria-label="Crisis Impact Diff"
                    >
                      <div className="px-5 py-4 bg-rose-500/12 border-b border-rose-400/30 flex flex-wrap items-center justify-between gap-3">
                        <button
                          type="button"
                          onClick={() => setDiffExpanded((prev) => !prev)}
                          aria-expanded={diffExpanded}
                          className="inline-flex items-center gap-2 text-left text-base font-bold text-white cursor-pointer"
                        >
                          {diffExpanded ? (
                            <ChevronDown className="w-4 h-4 text-[#FB7185]" />
                          ) : (
                            <ChevronRight className="w-4 h-4 text-[#FB7185]" />
                          )}
                          <span>
                            Crisis Impact Diff — Original vs. Revised (
                            {lastShockTitle})
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={handleRevertToOriginal}
                          className="tp-press inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-white/20 bg-white/10 hover:bg-white/20 text-[13px] font-semibold text-white cursor-pointer no-print"
                        >
                          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Revert to Original Plan</span>
                        </button>
                      </div>

                      {diffExpanded && (
                        <div className="p-5 space-y-4">
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {crisisDiffCards.map((card) => (
                              <div
                                key={card.metric}
                                className="tp-glass-nested rounded-xl p-3.5 space-y-1"
                              >
                                <div className="text-[13px] text-[#CBD5E1]">
                                  {card.metric}
                                </div>
                                <div className="font-mono tabular-nums text-[13px] text-[#FB7185] line-through">
                                  {card.draftValue}
                                </div>
                                <div className="font-mono tabular-nums text-[14px] font-bold text-[#34D399]">
                                  → {card.finalValue}
                                </div>
                              </div>
                            ))}
                          </div>

                          {crisisCategoryDeltas.length > 0 && (
                            <div className="space-y-2">
                              <div className="text-xs font-mono font-bold uppercase tracking-wider text-[#CBD5E1]">
                                Rebalanced Categories
                              </div>
                              <div className="flex flex-wrap gap-2">
                                {crisisCategoryDeltas.map((d) => (
                                  <span
                                    key={d.category}
                                    className={`text-[13px] font-mono font-semibold px-3 py-1 rounded-lg border ${
                                      d.delta < 0
                                        ? "bg-rose-500/12 text-[#FB7185] border-rose-400/35"
                                        : "bg-emerald-400/12 text-[#34D399] border-emerald-400/35"
                                    }`}
                                  >
                                    {d.category}:{" "}
                                    {d.delta > 0 ? "+" : ""}
                                    {formatCurrency(
                                      d.delta,
                                      activeInput.currency
                                    )}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </section>
                  )}

                {activePlan && activeFinalAudit && activeInput && (
                  <section className="tp-glass rounded-2xl overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 bg-white/5 px-5 sm:px-6 no-print">
                      <div
                        role="tablist"
                        aria-label="Event Plan Sections"
                        className="relative flex overflow-x-auto gap-2"
                      >
                        {tabs.map((tab, idx) => {
                          const isActive = activeTab === tab.id;
                          return (
                            <button
                              key={tab.id}
                              ref={(el) => {
                                tabRefs.current[tab.id] = el;
                              }}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              onClick={() => setActiveTab(tab.id)}
                              onKeyDown={(e) => handleTabKeyDown(e, idx)}
                              className={`px-4 py-4 text-[15px] font-bold whitespace-nowrap focus-visible:outline-2 focus-visible:outline-inset focus-visible:outline-[#22D3EE] transition-colors cursor-pointer ${
                                isActive
                                  ? "text-white"
                                  : "text-[#CBD5E1] hover:text-white"
                              }`}
                            >
                              {tab.label}
                            </button>
                          );
                        })}
                        <span
                          ref={tabIndicatorRef}
                          aria-hidden="true"
                          className="pointer-events-none absolute bottom-0 left-0 h-[3px] bg-gradient-to-r from-[#00E5FF] to-[#00FFA3] transition-[transform,width] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                        />
                      </div>

                      <button
                        type="button"
                        onClick={scrollToChecklist}
                        className="tp-press my-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border border-emerald-400/35 bg-emerald-400/10 hover:bg-emerald-400/20 text-[13px] font-semibold text-[#34D399] cursor-pointer"
                      >
                        <span>
                          Jump to Checklist ({checklistDoneCount}/
                          {checklistTotalCount})
                        </span>
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>

                    <div role="tabpanel" className="p-6">
                      {activeTab === "schedule" && (
                        <ScheduleTab
                          schedule={activePlan.schedule}
                          remainingDeterministicIssues={remainingDetIssues}
                        />
                      )}
                      {activeTab === "budget" && (
                        <BudgetTab
                          input={activeInput}
                          budget={activePlan.budget}
                          totalBudgetAllocated={activePlan.totalBudgetAllocated}
                          budgetParity={computedParity}
                          remainingDeterministicIssues={remainingDetIssues}
                        />
                      )}
                      {activeTab === "audit" && (
                        <AuditDiffTab
                          input={activeInput}
                          draft={draft}
                          finalPlan={activePlan}
                          auditReport={auditReport}
                          changesMade={activeChangesMade}
                          resolutions={activeResolutions}
                          beforeAfterDiff={activeBeforeAfterDiff}
                          crisisDiff={
                            previousPlanSnapshot ? crisisDiffCards : undefined
                          }
                          crisisTitle={lastShockTitle}
                          finalAudit={activeFinalAudit}
                        />
                      )}
                    </div>
                  </section>
                )}
              </div>
            </div>
          )}

          {/* DEDICATED FULL-WIDTH MASTER ACTION CHECKLIST SECTION */}
          {activePlan && activeInput && (
            <ChecklistTab
              checklist={activePlan.checklist}
              customTasks={customTasks}
              budget={activePlan.budget}
              currency={activeInput.currency}
              defaultDueDate={activeInput.date}
              checkedIds={checkedIds}
              onToggle={toggleChecklistItem}
              onAddCustomTask={handleAddCustomTask}
              onRemoveCustomTask={handleRemoveCustomTask}
            />
          )}
        </main>
      </div>
    </div>
  );
}
