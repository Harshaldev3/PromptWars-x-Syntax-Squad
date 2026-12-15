"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { formatCurrency } from "@/lib/export";
import {
  addDaysISO,
  buildSampleKit,
  getClientTodayISO,
  JUDGE_PRESETS,
  type JudgePreset,
  type ShockKind,
} from "@/lib/presets";
import type {
  AuditReport,
  BeforeAfterDiffItem,
  BudgetParitySummary,
  ChecklistItem,
  EngineMode,
  EventInput,
  EventPlan,
  FinalAuditSummary,
  IssueResolution,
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

export interface AgentLogEntry {
  id: string;
  timestamp: number;
  stage: StreamStage | "system";
  message: string;
}

export interface PlanSnapshot {
  input: EventInput;
  brief: MastermindBrief | null;
  draft: EventPlan | null;
  auditReport: AuditReport | null;
  revision: RevisionPayload | null;
  verifiedData: VerifiedPayload | null;
}

export interface AgentStreamState {
  stage: StreamStage | "idle";
  statusMessage: string;
  errorMessage: string | null;
  isStreaming: boolean;
  isCrisisMode: boolean;
  activeCrisis: ShockKind | null;
  crisisLabel: string;
  lastShockTitle: string;
  elapsedMs: number;
  engineMode: EngineMode | null;
  brief: MastermindBrief | null;
  draft: EventPlan | null;
  auditReport: AuditReport | null;
  revision: RevisionPayload | null;
  verifiedData: VerifiedPayload | null;
  previousPlanSnapshot: PlanSnapshot | null;
  logs: AgentLogEntry[];
}

export interface FinalPlanState {
  plan: EventPlan;
  checkedIds: Record<string, boolean>;
  customTasks: ChecklistItem[];
  finalAudit: FinalAuditSummary;
  budgetParity: BudgetParitySummary;
  changesMade: string[];
  resolutions: IssueResolution[];
  beforeAfterDiff: BeforeAfterDiffItem[];
  isSampleKit: boolean;
}

interface EventKitContextValue {
  todayIso: string;
  isHydrated: boolean;
  hasUnsavedChanges: boolean;
  eventInputs: EventInput;
  activeInput: EventInput;
  setEventInputs: React.Dispatch<React.SetStateAction<EventInput>>;
  agentStreamState: AgentStreamState;
  finalPlan: FinalPlanState;
  promptModalOpen: boolean;
  setPromptModalOpen: (open: boolean) => void;
  runPlanningCrew: (inputs: EventInput) => Promise<void>;
  launchPreset: (preset: JudgePreset) => Promise<void>;
  applyCrisisScenario: (crisisType: ShockKind) => Promise<void>;
  revertToPreCrisis: () => void;
  cancelRun: () => void;
  toggleChecklistItem: (id: string) => void;
  addCustomTask: (
    text: string,
    phase: ChecklistItem["phase"],
    dueDate?: string
  ) => void;
  removeCustomTask: (id: string) => void;
  resetPlan: () => void;
}

const LEGACY_STORAGE_KEYS = ["trioplan:editorial:v1"];
const INITIAL_SAMPLE = buildSampleKit("2026-12-14");

const emptySubscribe = () => () => {};
const getClientMounted = () => true;
const getServerMounted = () => false;

const EventKitContext = createContext<EventKitContextValue | null>(null);

function makeLog(stage: StreamStage | "system", message: string): AgentLogEntry {
  return {
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: Date.now(),
    stage,
    message,
  };
}

export function EventKitProvider({ children }: { children: React.ReactNode }) {
  const isMounted = useSyncExternalStore(
    emptySubscribe,
    getClientMounted,
    getServerMounted
  );
  const todayIso = useMemo(
    () => (isMounted ? getClientTodayISO() : "2026-12-14"),
    [isMounted]
  );
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);

  const [eventInputs, setEventInputsRaw] = useState<EventInput>(
    INITIAL_SAMPLE.input
  );
  const [activeInput, setActiveInput] = useState<EventInput>(
    INITIAL_SAMPLE.input
  );
  const [isSampleKit, setIsSampleKit] = useState<boolean>(true);
  const [promptModalOpen, setPromptModalOpen] = useState<boolean>(false);

  const [stage, setStage] = useState<StreamStage | "idle">("verified");
  const [statusMessage, setStatusMessage] = useState<string>(
    "Sample Event Kit loaded and verified."
  );
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isStreaming, setIsStreaming] = useState<boolean>(false);
  const [isCrisisMode, setIsCrisisMode] = useState<boolean>(false);
  const [activeCrisis, setActiveCrisis] = useState<ShockKind | null>(null);
  const [crisisLabel, setCrisisLabel] = useState<string>("");
  const [lastShockTitle, setLastShockTitle] = useState<string>("");
  const [elapsedMs, setElapsedMs] = useState<number>(0);

  const [engineMode, setEngineMode] = useState<EngineMode | null>(
    "resilience-fallback"
  );
  const [brief, setBrief] = useState<MastermindBrief | null>(
    INITIAL_SAMPLE.brief
  );
  const [draft, setDraft] = useState<EventPlan | null>(INITIAL_SAMPLE.draft);
  const [auditReport, setAuditReport] = useState<AuditReport | null>(
    INITIAL_SAMPLE.auditReport
  );
  const [revision, setRevision] = useState<RevisionPayload | null>({
    plan: INITIAL_SAMPLE.plan,
    changesMade: INITIAL_SAMPLE.changesMade,
    resolutions: INITIAL_SAMPLE.resolutions,
    beforeAfterDiff: INITIAL_SAMPLE.beforeAfterDiff,
    finalAudit: INITIAL_SAMPLE.finalAudit,
  });
  const [verifiedData, setVerifiedData] = useState<VerifiedPayload | null>({
    plan: INITIAL_SAMPLE.plan,
    changesMade: INITIAL_SAMPLE.changesMade,
    resolutions: INITIAL_SAMPLE.resolutions,
    beforeAfterDiff: INITIAL_SAMPLE.beforeAfterDiff,
    finalAudit: INITIAL_SAMPLE.finalAudit,
    budgetParity: INITIAL_SAMPLE.budgetParity,
    engineMode: "resilience-fallback",
  });
  const [previousPlanSnapshot, setPreviousPlanSnapshot] =
    useState<PlanSnapshot | null>(null);
  const [logs, setLogs] = useState<AgentLogEntry[]>([
    {
      id: "sample-1",
      timestamp: 1797240000000,
      stage: "mastermind",
      message: "Aarav locked 6 rules, meal window, and 5% reserve target.",
    },
    {
      id: "sample-2",
      timestamp: 1797240000400,
      stage: "workhorse_draft",
      message: "Maya drafted 6 schedule slots, 6 budget lines, and 6 tasks.",
    },
    {
      id: "sample-3",
      timestamp: 1797240000800,
      stage: "advocate_audit",
      message:
        "Vikram flagged contingency, check-in throughput, and buffer risks.",
    },
    {
      id: "sample-4",
      timestamp: 1797240001200,
      stage: "verified",
      message: "Maya resolved all tickets; deterministic math gate passed.",
    },
  ]);

  const [checkedIds, setCheckedIds] = useState<Record<string, boolean>>({});
  const [customTasks, setCustomTasks] = useState<ChecklistItem[]>([]);

  const abortRef = useRef<AbortController | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const cancelRun = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    stopTimer();
    setIsStreaming(false);
    setActiveCrisis(null);
  }, [stopTimer]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  // One-time cleanup of legacy localStorage plan/checklist keys + date sync on mount
  useEffect(() => {
    let cancelled = false;
    const clientToday = getClientTodayISO();

    const initSession = () => {
      if (cancelled) return;
      try {
        for (const key of LEGACY_STORAGE_KEYS) {
          window.localStorage.removeItem(key);
        }
        const allKeys = Object.keys(window.localStorage);
        for (const key of allKeys) {
          if (
            key.startsWith("trioplan:checklist:") ||
            key.startsWith("trioplan:custom_tasks:") ||
            key.startsWith("trioplan:editorial")
          ) {
            window.localStorage.removeItem(key);
          }
        }
      } catch {
        // Ignore storage errors
      }

      if (clientToday !== "2026-12-14") {
        const freshSample = buildSampleKit(clientToday);
        setEventInputsRaw(freshSample.input);
        setActiveInput(freshSample.input);
        setBrief(freshSample.brief);
        setDraft(freshSample.draft);
        setAuditReport(freshSample.auditReport);
        setRevision({
          plan: freshSample.plan,
          changesMade: freshSample.changesMade,
          resolutions: freshSample.resolutions,
          beforeAfterDiff: freshSample.beforeAfterDiff,
          finalAudit: freshSample.finalAudit,
        });
        setVerifiedData({
          plan: freshSample.plan,
          changesMade: freshSample.changesMade,
          resolutions: freshSample.resolutions,
          beforeAfterDiff: freshSample.beforeAfterDiff,
          finalAudit: freshSample.finalAudit,
          budgetParity: freshSample.budgetParity,
          engineMode: "resilience-fallback",
        });
      }

      setIsHydrated(true);
    };

    const timer = window.setTimeout(initSession, 0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);

  // Native browser refresh / tab-close warning when unsaved work exists
  useEffect(() => {
    if (!hasUnsavedChanges) return;

    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      (event as unknown as { returnValue: string }).returnValue = "";
    };

    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [hasUnsavedChanges]);

  // Mark unsaved work whenever brief inputs are edited by the user
  const setEventInputs: React.Dispatch<React.SetStateAction<EventInput>> =
    useCallback((updater) => {
      setEventInputsRaw(updater);
      setHasUnsavedChanges(true);
    }, []);

  const executePipeline = useCallback(
    async (
      targetInput: EventInput,
      options: {
        crisisFlag: boolean;
        shockKind: ShockKind | null;
        crisisHeadline?: string;
        crisisDescription?: string;
        preCrisisPlan?: EventPlan | null;
      }
    ) => {
      cancelRun();
      const controller = new AbortController();
      abortRef.current = controller;

      const {
        crisisFlag,
        shockKind,
        crisisHeadline = "",
        crisisDescription = "",
        preCrisisPlan = null,
      } = options;

      setErrorMessage(null);
      setIsStreaming(true);
      setIsCrisisMode(crisisFlag);
      setActiveCrisis(shockKind);
      setCrisisLabel(crisisHeadline);
      setActiveInput(targetInput);
      setIsSampleKit(false);
      setHasUnsavedChanges(true);
      setElapsedMs(0);
      setEngineMode(null);

      if (crisisFlag && preCrisisPlan) {
        setStage("advocate_audit");
        setStatusMessage(
          `Crisis injected (${crisisHeadline}) — Vikram is auditing collateral impact...`
        );
        setDraft(preCrisisPlan);
        setAuditReport(null);
        setRevision(null);
        setVerifiedData(null);
        setLogs([
          makeLog(
            "system",
            `Crisis wave triggered: ${crisisHeadline}. Dispatching to Vikram & Maya.`
          ),
        ]);
      } else {
        setPreviousPlanSnapshot(null);
        setLastShockTitle("");
        setStage("mastermind");
        setStatusMessage(
          "Aarav, Maya, and Vikram are entering the editorial room..."
        );
        setBrief(null);
        setDraft(null);
        setAuditReport(null);
        setRevision(null);
        setVerifiedData(null);
        setCheckedIds({});
        setCustomTasks([]);
        setLogs([
          makeLog(
            "mastermind",
            `Commissioned new brief for "${targetInput.eventType}" (${targetInput.guests} guests).`
          ),
        ]);
      }

      const startedAt = Date.now();
      timerRef.current = setInterval(() => {
        setElapsedMs(Date.now() - startedAt);
      }, 100);

      try {
        const requestBody =
          crisisFlag && shockKind && preCrisisPlan
            ? {
                mode: "crisis" as const,
                crisis: {
                  crisisType:
                    shockKind === "budget_cut"
                      ? ("budget_cut" as const)
                      : shockKind === "guest_surge"
                      ? ("guest_surge" as const)
                      : ("custom" as const),
                  description: crisisDescription || crisisHeadline,
                  updatedInput: targetInput,
                  currentPlan: preCrisisPlan,
                },
              }
            : {
                mode: "plan" as const,
                input: targetInput,
              };

        const response = await fetch("/api/plan", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(requestBody),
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
              setLogs((prev) => [...prev, makeLog(event.stage, event.message)]);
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
            case "verified":
              setVerifiedData(event.data);
              setEngineMode(event.engineMode);
              setStage("verified");
              break;
            case "error":
              setErrorMessage(event.message);
              setStage("error");
              setLogs((prev) => [...prev, makeLog("error", event.message)]);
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
          setStatusMessage("Planning run cancelled.");
          setLogs((prev) => [...prev, makeLog("system", "Run cancelled.")]);
          return;
        }
        const msg = err instanceof Error ? err.message : String(err);
        setErrorMessage(msg);
        setStage("error");
        setLogs((prev) => [...prev, makeLog("error", msg)]);
      } finally {
        stopTimer();
        setElapsedMs(Date.now() - startedAt);
        setIsStreaming(false);
        setActiveCrisis(null);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [cancelRun, stopTimer]
  );

  const runPlanningCrew = useCallback(
    async (inputs: EventInput) => {
      const cleanInput: EventInput = {
        ...inputs,
        date: inputs.date || addDaysISO(todayIso || getClientTodayISO(), 14),
        context: inputs.context?.trim() || undefined,
      };
      setEventInputsRaw(cleanInput);
      setHasUnsavedChanges(true);
      await executePipeline(cleanInput, {
        crisisFlag: false,
        shockKind: null,
      });
    },
    [executePipeline, todayIso]
  );

  const launchPreset = useCallback(
    async (preset: JudgePreset) => {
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
      setEventInputsRaw(nextInput);
      setHasUnsavedChanges(true);
      await executePipeline(nextInput, {
        crisisFlag: false,
        shockKind: null,
      });
    },
    [executePipeline, todayIso]
  );

  const currentPlanObject = useMemo<EventPlan>(
    () =>
      verifiedData?.plan ??
      revision?.plan ??
      draft ??
      INITIAL_SAMPLE.plan,
    [verifiedData, revision, draft]
  );

  const applyCrisisScenario = useCallback(
    async (shockKind: ShockKind) => {
      const baseInput = activeInput || eventInputs;
      const basePlan = currentPlanObject;

      if (!previousPlanSnapshot) {
        setPreviousPlanSnapshot({
          input: baseInput,
          brief,
          draft,
          auditReport,
          revision,
          verifiedData,
        });
      }

      let updatedInput: EventInput = { ...baseInput };
      let headline = "";
      let shockTitle = "";
      let description = "";

      if (shockKind === "budget_cut") {
        const reduced = Math.max(1000, Math.round(baseInput.budget * 0.8));
        updatedInput = {
          ...baseInput,
          budget: reduced,
          constraints: baseInput.constraints.includes("tight_budget")
            ? baseInput.constraints
            : [...baseInput.constraints, "tight_budget"],
        };
        headline = `-20% BUDGET CUT (${formatCurrency(reduced, baseInput.currency)})`;
        shockTitle = "-20% Budget Cut";
        description = `Emergency 20% budget reduction from ${baseInput.budget} to ${reduced} ${baseInput.currency}.`;
      } else if (shockKind === "guest_surge") {
        const surged = Math.max(
          baseInput.guests + 10,
          Math.round(baseInput.guests * 1.5)
        );
        updatedInput = { ...baseInput, guests: surged };
        headline = `+50% GUEST SURGE (${surged} GUESTS)`;
        shockTitle = "+50% Guest Surge";
        description = `Attendance surged by 50% from ${baseInput.guests} to ${surged} guests with the same budget cap.`;
      } else if (shockKind === "switch_outdoor") {
        updatedInput = {
          ...baseInput,
          venueSetting: "Outdoor",
          context: [
            baseInput.context,
            "CRISIS: Relocated to Outdoor venue; requires rain shelter backup & >=10% contingency.",
          ]
            .filter(Boolean)
            .join(" | "),
        };
        headline = "SWITCHED TO OUTDOOR VENUE (WEATHER & 10% RESERVE)";
        shockTitle = "Switch to Outdoor";
        description =
          "Venue relocated outdoors; enforce rain shelter backup and >=10% contingency reserve.";
      } else {
        updatedInput = {
          ...baseInput,
          constraints: baseInput.constraints.includes("av_heavy")
            ? baseInput.constraints
            : [...baseInput.constraints, "av_heavy"],
          context: [
            baseInput.context,
            "CRISIS: AV / Power failure risk — require UPS/generator backup, soundcheck & acoustic fallback.",
          ]
            .filter(Boolean)
            .join(" | "),
        };
        headline = "AV / POWER FAILURE SIMULATION (REDUNDANCY LOCKED)";
        shockTitle = "AV / Power Failure";
        description =
          "Main power & AV risk flagged; require UPS/generator backup, soundcheck, and acoustic fallback.";
      }

      setLastShockTitle(shockTitle);
      setEventInputsRaw(updatedInput);
      setHasUnsavedChanges(true);
      await executePipeline(updatedInput, {
        crisisFlag: true,
        shockKind,
        crisisHeadline: headline,
        crisisDescription: description,
        preCrisisPlan: basePlan,
      });
    },
    [
      activeInput,
      eventInputs,
      currentPlanObject,
      previousPlanSnapshot,
      brief,
      draft,
      auditReport,
      revision,
      verifiedData,
      executePipeline,
    ]
  );

  const revertToPreCrisis = useCallback(() => {
    if (!previousPlanSnapshot) return;
    cancelRun();
    setActiveInput(previousPlanSnapshot.input);
    setEventInputsRaw(previousPlanSnapshot.input);
    setBrief(previousPlanSnapshot.brief);
    setDraft(previousPlanSnapshot.draft);
    setAuditReport(previousPlanSnapshot.auditReport);
    setRevision(previousPlanSnapshot.revision);
    setVerifiedData(previousPlanSnapshot.verifiedData);
    setPreviousPlanSnapshot(null);
    setIsCrisisMode(false);
    setLastShockTitle("");
    setStage("verified");
    setStatusMessage("Reverted to pre-crisis verified Event Kit.");
  }, [previousPlanSnapshot, cancelRun]);

  const toggleChecklistItem = useCallback((id: string) => {
    setCheckedIds((prev) => ({ ...prev, [id]: !prev[id] }));
    setHasUnsavedChanges(true);
  }, []);

  const addCustomTask = useCallback(
    (text: string, phase: ChecklistItem["phase"], dueDate?: string) => {
      const trimmed = text.trim();
      if (!trimmed) return;
      const created: ChecklistItem = {
        id: `custom-${Date.now()}`,
        task: trimmed,
        phase,
        dueDate: dueDate || activeInput.date || eventInputs.date,
        owner: "Organizer",
        priority: "normal",
      };
      setCustomTasks((prev) => [...prev, created]);
      setHasUnsavedChanges(true);
    },
    [activeInput.date, eventInputs.date]
  );

  const removeCustomTask = useCallback((id: string) => {
    setCustomTasks((prev) => prev.filter((item) => item.id !== id));
    setHasUnsavedChanges(true);
  }, []);

  const resetPlan = useCallback(() => {
    cancelRun();
    const baseToday = todayIso || getClientTodayISO();
    const fresh = buildSampleKit(baseToday);
    setEventInputsRaw(fresh.input);
    setActiveInput(fresh.input);
    setIsSampleKit(true);
    setHasUnsavedChanges(false);
    setErrorMessage(null);
    setIsCrisisMode(false);
    setActiveCrisis(null);
    setCrisisLabel("");
    setLastShockTitle("");
    setPreviousPlanSnapshot(null);
    setElapsedMs(0);
    setEngineMode("resilience-fallback");
    setBrief(fresh.brief);
    setDraft(fresh.draft);
    setAuditReport(fresh.auditReport);
    setRevision({
      plan: fresh.plan,
      changesMade: fresh.changesMade,
      resolutions: fresh.resolutions,
      beforeAfterDiff: fresh.beforeAfterDiff,
      finalAudit: fresh.finalAudit,
    });
    setVerifiedData({
      plan: fresh.plan,
      changesMade: fresh.changesMade,
      resolutions: fresh.resolutions,
      beforeAfterDiff: fresh.beforeAfterDiff,
      finalAudit: fresh.finalAudit,
      budgetParity: fresh.budgetParity,
      engineMode: "resilience-fallback",
    });
    setCheckedIds({});
    setCustomTasks([]);
    setStage("verified");
    setStatusMessage("Reset to verified sample Event Kit.");
    setLogs([
      makeLog(
        "system",
        `Reset workspace to sample kit (${JUDGE_PRESETS[0].label}).`
      ),
    ]);
  }, [cancelRun, todayIso]);

  const finalPlan = useMemo<FinalPlanState>(() => {
    const plan = currentPlanObject;
    const finalAudit =
      verifiedData?.finalAudit ??
      revision?.finalAudit ??
      INITIAL_SAMPLE.finalAudit;
    const budgetParity =
      verifiedData?.budgetParity ??
      verifyExactBudgetParity(activeInput, plan.budget);

    return {
      plan,
      checkedIds,
      customTasks,
      finalAudit,
      budgetParity,
      changesMade: verifiedData?.changesMade ?? revision?.changesMade ?? [],
      resolutions: verifiedData?.resolutions ?? revision?.resolutions ?? [],
      beforeAfterDiff:
        verifiedData?.beforeAfterDiff ?? revision?.beforeAfterDiff ?? [],
      isSampleKit,
    };
  }, [
    currentPlanObject,
    verifiedData,
    revision,
    activeInput,
    checkedIds,
    customTasks,
    isSampleKit,
  ]);

  const agentStreamState = useMemo<AgentStreamState>(
    () => ({
      stage,
      statusMessage,
      errorMessage,
      isStreaming,
      isCrisisMode,
      activeCrisis,
      crisisLabel,
      lastShockTitle,
      elapsedMs,
      engineMode,
      brief,
      draft,
      auditReport,
      revision,
      verifiedData,
      previousPlanSnapshot,
      logs,
    }),
    [
      stage,
      statusMessage,
      errorMessage,
      isStreaming,
      isCrisisMode,
      activeCrisis,
      crisisLabel,
      lastShockTitle,
      elapsedMs,
      engineMode,
      brief,
      draft,
      auditReport,
      revision,
      verifiedData,
      previousPlanSnapshot,
      logs,
    ]
  );

  const value = useMemo<EventKitContextValue>(
    () => ({
      todayIso,
      isHydrated,
      hasUnsavedChanges,
      eventInputs,
      activeInput,
      setEventInputs,
      agentStreamState,
      finalPlan,
      promptModalOpen,
      setPromptModalOpen,
      runPlanningCrew,
      launchPreset,
      applyCrisisScenario,
      revertToPreCrisis,
      cancelRun,
      toggleChecklistItem,
      addCustomTask,
      removeCustomTask,
      resetPlan,
    }),
    [
      todayIso,
      isHydrated,
      hasUnsavedChanges,
      eventInputs,
      activeInput,
      setEventInputs,
      agentStreamState,
      finalPlan,
      promptModalOpen,
      runPlanningCrew,
      launchPreset,
      applyCrisisScenario,
      revertToPreCrisis,
      cancelRun,
      toggleChecklistItem,
      addCustomTask,
      removeCustomTask,
      resetPlan,
    ]
  );

  return (
    <EventKitContext.Provider value={value}>
      {children}
    </EventKitContext.Provider>
  );
}

export function useEventKit(): EventKitContextValue {
  const ctx = useContext(EventKitContext);
  if (!ctx) {
    throw new Error("useEventKit must be used within an EventKitProvider");
  }
  return ctx;
}
