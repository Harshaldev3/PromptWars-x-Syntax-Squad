"use client";

import { useState } from "react";
import { Check } from "lucide-react";

export type AgentRole = "mastermind" | "workhorse" | "advocate";
export type AgentMood = "idle" | "working" | "alert" | "proud";

export const AGENT_PERSONAS: Record<
  AgentRole,
  {
    name: string;
    initials: string;
    codename: string;
    role: string;
    titleLine: string;
    serial: string;
    portraitUrl: string;
    quote: string;
    accentHex: string;
    panelHex: string;
    badgeStyle: string;
    panelStyle: string;
  }
> = {
  mastermind: {
    name: "Aarav",
    initials: "AA",
    codename: "Mastermind",
    role: "Event Director",
    titleLine: "Aarav · Event Director",
    serial: "AGT-01",
    portraitUrl: "/avatars/aarav.jpg",
    quote:
      "I size up the crowd and lock timeline & budget guardrails before a rupee is spent.",
    accentHex: "#264638",
    panelHex: "#D8E3DA",
    badgeStyle: "bg-[#D8E3DA] text-[#264638] border-[#264638]/30",
    panelStyle: "bg-[#D8E3DA]/65 border-[#264638]/25",
  },
  workhorse: {
    name: "Maya",
    initials: "MA",
    codename: "Workhorse",
    role: "Lead Producer",
    titleLine: "Maya · Lead Producer",
    serial: "AGT-02",
    portraitUrl: "/avatars/maya.jpg",
    quote:
      "I draft the complete run-of-show, itemized ledger, and tasks—and patch every flaw.",
    accentHex: "#B4563F",
    panelHex: "#EEDAD3",
    badgeStyle: "bg-[#EEDAD3] text-[#B4563F] border-[#B4563F]/30",
    panelStyle: "bg-[#EEDAD3]/65 border-[#B4563F]/25",
  },
  advocate: {
    name: "Vikram",
    initials: "VK",
    codename: "Devil's Advocate",
    role: "Risk Hawk",
    titleLine: "Vikram · Risk Hawk",
    serial: "AGT-03",
    portraitUrl: "/avatars/vikram.jpg",
    quote:
      "I inspect every slot, portion, and reserve margin—nothing ships past my red pen.",
    accentHex: "#AE8228",
    panelHex: "#EFE2C4",
    badgeStyle: "bg-[#EFE2C4] text-[#AE8228] border-[#AE8228]/35",
    panelStyle: "bg-[#EFE2C4]/65 border-[#AE8228]/30",
  },
};

interface AgentAvatarProps {
  agent: AgentRole;
  mood?: AgentMood;
  size?: "sm" | "md" | "lg" | "xl";
  className?: string;
}

const SIZE_MAP: Record<
  NonNullable<AgentAvatarProps["size"]>,
  { box: string; text: string }
> = {
  sm: { box: "w-10 h-10", text: "text-xs" },
  md: { box: "w-14 h-14", text: "text-sm" },
  lg: { box: "w-[72px] h-[72px]", text: "text-base" },
  xl: { box: "w-20 h-20", text: "text-lg" },
};

export function AgentAvatar({
  agent,
  mood = "idle",
  size = "md",
  className = "",
}: AgentAvatarProps) {
  const persona = AGENT_PERSONAS[agent];
  const [imgFailed, setImgFailed] = useState(false);
  const { box, text } = SIZE_MAP[size];

  const isWorking = mood === "working";
  const isAlert = mood === "alert";
  const isProud = mood === "proud";
  const ringHex = isAlert ? "#9E332B" : persona.accentHex;

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${box} ${className}`}
      title={`${persona.titleLine} (${persona.codename})`}
    >
      {/* Outer dashed vintage stamp ring when actively speaking/working */}
      {isWorking && (
        <span
          aria-hidden="true"
          style={{ borderColor: ringHex }}
          className="ed-stamp-spin absolute -inset-1.5 rounded-full border-[1.5px] border-dashed opacity-90"
        />
      )}

      {/* Editorial Circular Portrait Frame with 2px Role-Colored Ring */}
      <div
        style={{
          borderColor: ringHex,
          backgroundColor: persona.panelHex,
        }}
        className="relative w-full h-full rounded-full border-2 overflow-hidden shadow-[0_2px_8px_-2px_rgba(30,36,30,0.14)]"
      >
        {!imgFailed ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={persona.portraitUrl}
            alt={persona.titleLine}
            width={160}
            height={160}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover object-top contrast-[1.03] saturate-[0.9] sepia-[0.06]"
          />
        ) : (
          <div
            style={{
              backgroundColor: persona.panelHex,
              color: persona.accentHex,
            }}
            className={`w-full h-full flex items-center justify-center font-serif-display font-bold ${text}`}
          >
            {persona.initials}
          </div>
        )}
      </div>

      {/* Sage Verified Stamp Seal when Done */}
      {isProud && (
        <span
          aria-hidden="true"
          className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-[#3A5F4D] border-2 border-[#F7F2E8] text-[#F7F2E8] flex items-center justify-center"
        >
          <Check className="w-3 h-3 stroke-[2.5]" />
        </span>
      )}

      {/* Active / Alert Status Dot */}
      {(isWorking || isAlert) && (
        <span
          aria-hidden="true"
          style={{ backgroundColor: ringHex }}
          className="ed-pulse-dot absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#F7F2E8]"
        />
      )}
    </div>
  );
}
