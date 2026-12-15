"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  CheckSquare,
  Code2,
  Compass,
  Cpu,
  FileText,
  Menu,
  MessageSquareText,
  PanelLeftClose,
  PanelLeftOpen,
  Sparkles,
  Ticket,
  X,
} from "lucide-react";
import { EditorialCrest } from "@/components/EditorialIllustrations";
import { PromptInspectorModal } from "@/components/PromptInspectorModal";
import { useEventKit } from "@/context/EventKitContext";
import { formatCurrency } from "@/lib/export";

interface NavItem {
  href: string;
  serial: string;
  label: string;
  sublabel: string;
  Icon: typeof Compass;
}

const NAV_ITEMS: NavItem[] = [
  {
    href: "/",
    serial: "01",
    label: "Overview",
    sublabel: "Dashboard & Hero",
    Icon: Compass,
  },
  {
    href: "/brief",
    serial: "02",
    label: "Event Brief",
    sublabel: "Conditions & Ticket",
    Icon: Ticket,
  },
  {
    href: "/war-room",
    serial: "03",
    label: "War Room",
    sublabel: "AI Debate & Log",
    Icon: MessageSquareText,
  },
  {
    href: "/checklist",
    serial: "04",
    label: "Task Slips",
    sublabel: "Checklist & Prep",
    Icon: CheckSquare,
  },
  {
    href: "/report",
    serial: "05",
    label: "Final Kit",
    sublabel: "Schedule & Audit",
    Icon: FileText,
  },
];

const SIDEBAR_STORAGE_KEY = "trioplan:sidebar:collapsed";

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [sidebarPrefsLoaded, setSidebarPrefsLoaded] = useState(false);

  const {
    activeInput,
    agentStreamState,
    finalPlan,
    promptModalOpen,
    setPromptModalOpen,
  } = useEventKit();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = window.localStorage.getItem(SIDEBAR_STORAGE_KEY);
        if (saved === "true") {
          setSidebarCollapsed(true);
        }
      } catch {
        // Ignore storage read errors
      }
      setSidebarPrefsLoaded(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (!sidebarPrefsLoaded) return;
    try {
      window.localStorage.setItem(
        SIDEBAR_STORAGE_KEY,
        String(sidebarCollapsed)
      );
    } catch {
      // Ignore storage write errors
    }
  }, [sidebarCollapsed, sidebarPrefsLoaded]);

  const totalChecklist =
    finalPlan.plan.checklist.length + finalPlan.customTasks.length;
  const doneChecklist = [
    ...finalPlan.plan.checklist,
    ...finalPlan.customTasks,
  ].filter((t) => Boolean(finalPlan.checkedIds[t.id])).length;

  const isLiveGemini = agentStreamState.engineMode === "live-gemini";

  const renderSidebarContent = (
    collapsed: boolean,
    onNavigate?: () => void
  ) => {
    if (collapsed) {
      return (
        <div className="flex flex-col h-full justify-between items-center py-4 px-2 gap-5">
          <div className="flex flex-col items-center gap-4 w-full">
            <Link
              href="/"
              title="TrioPlan — Event Kit Studio"
              className="p-1 rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264638]"
            >
              <EditorialCrest className="w-9 h-9 shrink-0" />
            </Link>

            <button
              type="button"
              onClick={() => setSidebarCollapsed(false)}
              title="Expand sidebar"
              aria-label="Expand sidebar"
              className="ed-press w-9 h-9 rounded-lg border border-[#CFC4B0] bg-[#F7F2E8] hover:bg-[#EFE8DC] text-[#1E241E] flex items-center justify-center cursor-pointer"
            >
              <PanelLeftOpen className="w-4 h-4" aria-hidden="true" />
            </button>

            <div className="w-8 border-t border-dashed border-[#CFC4B0]" />

            <nav
              className="flex flex-col items-center gap-2 w-full"
              aria-label="Primary Workspace"
            >
              {NAV_ITEMS.map((item) => {
                const isActive =
                  item.href === "/"
                    ? pathname === "/"
                    : pathname.startsWith(item.href);
                const Icon = item.Icon;

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={`${item.serial} · ${item.label}`}
                    aria-label={item.label}
                    aria-current={isActive ? "page" : undefined}
                    className={`ed-press relative w-11 h-11 rounded-xl border flex items-center justify-center transition-colors ${
                      isActive
                        ? "bg-[#264638] border-[#264638] text-[#F7F2E8] shadow-[0_2px_8px_-3px_rgba(30,36,30,0.18)]"
                        : "bg-transparent border-transparent text-[#4F574E] hover:bg-[#EFE8DC]/80 hover:text-[#1E241E]"
                    }`}
                  >
                    <Icon className="w-4 h-4" aria-hidden="true" />
                    {item.href === "/war-room" &&
                      agentStreamState.isStreaming && (
                        <span
                          className="ed-pulse-dot absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-[#B4563F]"
                          title="Agents collaborating live"
                        />
                      )}
                  </Link>
                );
              })}
            </nav>
          </div>

          <div className="flex flex-col items-center gap-2.5 w-full">
            <div
              title={
                isLiveGemini
                  ? "Live Gemini AI"
                  : "Fallback Engine"
              }
              className={`w-9 h-9 rounded-lg border flex items-center justify-center ${
                isLiveGemini
                  ? "bg-[#D9E4DD] text-[#3A5F4D] border-[#3A5F4D]/30"
                  : "bg-[#EFE2C4] text-[#AE8228] border-[#AE8228]/35"
              }`}
            >
              {isLiveGemini ? (
                <Sparkles className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Cpu className="w-4 h-4" aria-hidden="true" />
              )}
            </div>

            <button
              type="button"
              onClick={() => setPromptModalOpen(true)}
              title="Open Prompt Blueprint"
              aria-label="Open Prompt Blueprint"
              className="ed-press w-10 h-10 rounded-xl border border-[#CFC4B0] bg-[#F7F2E8] hover:bg-[#EFE8DC] text-[#264638] flex items-center justify-center cursor-pointer"
            >
              <Code2 className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="flex flex-col h-full justify-between p-5 gap-6">
        <div className="space-y-6">
          {/* Brand Header + Desktop Collapse Toggle */}
          <div className="flex items-center justify-between gap-2">
            <Link
              href="/"
              onClick={onNavigate}
              className="flex items-center gap-3 group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#264638] rounded-xl min-w-0"
            >
              <EditorialCrest className="w-10 h-10 shrink-0 transition-transform duration-200 group-hover:scale-[1.03]" />
              <div className="min-w-0">
                <div className="font-serif-display text-xl font-semibold tracking-tight text-[#1E241E] leading-none">
                  TrioPlan
                </div>
                <div className="mt-1 text-[11px] font-mono uppercase tracking-[0.14em] text-[#4F574E] truncate">
                  Event Kit Studio
                </div>
              </div>
            </Link>

            {!onNavigate && (
              <button
                type="button"
                onClick={() => setSidebarCollapsed(true)}
                title="Collapse sidebar"
                aria-label="Collapse sidebar"
                className="ed-press p-1.5 rounded-lg border border-[#CFC4B0] bg-[#EFE8DC] hover:bg-[#F7F2E8] text-[#4F574E] hover:text-[#1E241E] cursor-pointer shrink-0"
              >
                <PanelLeftClose className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Hairline Divider */}
          <div className="border-t border-dashed border-[#CFC4B0]" />

          {/* Primary Workspace Navigation */}
          <nav className="space-y-1.5" aria-label="Primary Workspace">
            <div className="px-2.5 pb-1 text-[10px] font-mono uppercase tracking-[0.16em] text-[#4F574E]">
              Studio Index
            </div>
            {NAV_ITEMS.map((item) => {
              const isActive =
                item.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(item.href);
              const Icon = item.Icon;

              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={onNavigate}
                  aria-current={isActive ? "page" : undefined}
                  className={`ed-press flex items-center justify-between gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-colors ${
                    isActive
                      ? "bg-[#F7F2E8] border-[#CFC4B0] text-[#1E241E] shadow-[0_2px_8px_-3px_rgba(30,36,30,0.08)]"
                      : "bg-transparent border-transparent text-[#4F574E] hover:bg-[#EFE8DC]/70 hover:text-[#1E241E]"
                  }`}
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span
                      className={`w-7 h-7 rounded-lg flex items-center justify-center shrink-0 border ${
                        isActive
                          ? "bg-[#264638] border-[#264638] text-[#F7F2E8]"
                          : "bg-[#EFE8DC] border-[#CFC4B0] text-[#4F574E]"
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                    </span>
                    <div className="min-w-0">
                      <div className="text-[14px] font-semibold leading-tight truncate">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-[#4F574E] truncate">
                        {item.sublabel}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {item.href === "/war-room" &&
                      agentStreamState.isStreaming && (
                        <span
                          className="ed-pulse-dot w-2 h-2 rounded-full bg-[#B4563F]"
                          title="Agents collaborating live"
                        />
                      )}
                    {item.href === "/checklist" && totalChecklist > 0 && (
                      <span className="font-mono tabular-nums text-[11px] font-semibold px-1.5 py-0.5 rounded bg-[#D8E3DA] text-[#264638]">
                        {doneChecklist}/{totalChecklist}
                      </span>
                    )}
                    <span className="font-mono text-[10px] text-[#4F574E]">
                      {item.serial}
                    </span>
                  </div>
                </Link>
              );
            })}
          </nav>
        </div>

        {/* Sidebar Footer Status & Quote Card */}
        <div className="ed-ticket rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#4F574E]">
              Active Folio
            </span>
            <span
              className={`inline-flex items-center gap-1 text-[10px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                isLiveGemini
                  ? "bg-[#D9E4DD] text-[#3A5F4D] border-[#3A5F4D]/30"
                  : "bg-[#EFE2C4] text-[#AE8228] border-[#AE8228]/35"
              }`}
            >
              {isLiveGemini ? (
                <Sparkles className="w-2.5 h-2.5" aria-hidden="true" />
              ) : (
                <Cpu className="w-2.5 h-2.5" aria-hidden="true" />
              )}
              <span>
                {isLiveGemini ? "Live Gemini AI" : "Fallback Engine"}
              </span>
            </span>
          </div>

          <div>
            <div className="font-serif-display text-[15px] font-semibold text-[#1E241E] leading-snug truncate">
              {activeInput.eventType}
            </div>
            <div className="mt-1 flex items-center justify-between text-[12px] font-mono tabular-nums text-[#4F574E]">
              <span>{activeInput.guests} guests</span>
              <span className="font-semibold text-[#264638]">
                {formatCurrency(activeInput.budget, activeInput.currency)}
              </span>
            </div>
          </div>

          <div className="border-t border-dashed border-[#CFC4B0] pt-2.5 space-y-2.5">
            {agentStreamState.isStreaming ? (
              <p className="text-[12px] text-[#B4563F] font-medium leading-snug">
                Live run · {(agentStreamState.elapsedMs / 1000).toFixed(1)}s
              </p>
            ) : (
              <p className="font-serif-display italic text-[12.5px] text-[#4F574E] leading-snug">
                &ldquo;Every great event starts with a plan—and an audit.&rdquo;
              </p>
            )}

            <button
              type="button"
              onClick={() => {
                onNavigate?.();
                setPromptModalOpen(true);
              }}
              className="ed-press w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-[#CFC4B0] bg-[#EFE8DC] hover:bg-[#E5DCCB] text-[12px] font-semibold text-[#1E241E] cursor-pointer"
            >
              <Code2
                className="w-3.5 h-3.5 text-[#264638]"
                aria-hidden="true"
              />
              <span>Prompt Blueprint</span>
            </button>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[#EFE8DC] text-[#1E241E]">
      {/* Desktop Persistent Collapsible Deep Parchment Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 bg-[#E5DCCB] border-r border-[#CFC4B0] sticky top-0 h-screen overflow-y-auto overflow-x-hidden transition-[width] duration-200 ease-out no-print ${
          sidebarCollapsed ? "w-[68px]" : "w-[276px]"
        }`}
      >
        {renderSidebarContent(sidebarCollapsed)}
      </aside>

      {/* Mobile Top Header */}
      <header className="lg:hidden sticky top-0 z-30 bg-[#E5DCCB]/95 backdrop-blur-sm border-b border-[#CFC4B0] px-4 h-14 flex items-center justify-between gap-3 no-print">
        <Link href="/" className="flex items-center gap-2.5 min-w-0">
          <EditorialCrest className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <span className="font-serif-display text-lg font-semibold text-[#1E241E]">
              TrioPlan
            </span>
          </div>
        </Link>

        <div className="flex items-center gap-2">
          {agentStreamState.isStreaming && (
            <Link
              href="/war-room"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EEDAD3] border border-[#B4563F]/35 text-[#B4563F] text-[11px] font-mono font-semibold"
            >
              <span className="ed-pulse-dot w-1.5 h-1.5 rounded-full bg-[#B4563F]" />
              <span>{(agentStreamState.elapsedMs / 1000).toFixed(1)}s</span>
            </Link>
          )}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            aria-label="Open workspace navigation"
            className="ed-press p-2 rounded-lg border border-[#CFC4B0] bg-[#F7F2E8] text-[#1E241E] cursor-pointer"
          >
            <Menu className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>
      </header>

      {/* Mobile Slide-Over Drawer */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 z-50 flex no-print"
          role="dialog"
          aria-modal="true"
          aria-label="Mobile navigation drawer"
        >
          <div
            className="fixed inset-0 bg-[#1E241E]/45"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-[285px] max-w-[85vw] h-full bg-[#E5DCCB] border-r border-[#CFC4B0] overflow-y-auto">
            <button
              type="button"
              onClick={() => setMobileOpen(false)}
              aria-label="Close navigation drawer"
              className="absolute top-4 right-4 p-1.5 rounded-lg border border-[#CFC4B0] bg-[#F7F2E8] text-[#1E241E] cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
            {renderSidebarContent(false, () => setMobileOpen(false))}
          </div>
        </div>
      )}

      {/* Main Content Canvas */}
      <main className="flex-1 min-w-0 px-4 sm:px-8 lg:px-10 py-6 sm:py-8">
        <div className="max-w-[1280px] mx-auto">{children}</div>
      </main>

      <PromptInspectorModal
        open={promptModalOpen}
        onClose={() => setPromptModalOpen(false)}
      />
    </div>
  );
}
