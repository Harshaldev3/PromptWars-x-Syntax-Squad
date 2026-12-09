"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";

export type AgentRole = "mastermind" | "workhorse" | "advocate";
export type AgentMood = "idle" | "working" | "alert" | "proud";

export const AGENT_PERSONAS: Record<
  AgentRole,
  {
    name: string;
    initials: string;
    codename: string;
    role: string;
    quote: string;
    portraitUrl: string;
    accentHex: string;
    badgeClass: string;
    gradientClass: string;
  }
> = {
  mastermind: {
    name: "Aarav",
    initials: "AA",
    codename: "Mastermind",
    role: "Event Director",
    quote:
      "I size up the crowd and lock the budget rules before anyone spends a rupee.",
    portraitUrl: "https://randomuser.me/api/portraits/men/32.jpg",
    accentHex: "#22D3EE",
    badgeClass: "text-[#22D3EE] bg-cyan-400/12 border-cyan-400/35",
    gradientClass: "from-cyan-500 to-violet-600",
  },
  workhorse: {
    name: "Maya",
    initials: "MA",
    codename: "Workhorse",
    role: "Lead Producer",
    quote:
      "I map the whole run-of-show, vendor math, and tasks—and patch every flaw fast.",
    portraitUrl: "https://randomuser.me/api/portraits/women/44.jpg",
    accentHex: "#34D399",
    badgeClass: "text-[#34D399] bg-emerald-400/12 border-emerald-400/35",
    gradientClass: "from-emerald-400 to-cyan-500",
  },
  advocate: {
    name: "Vikram",
    initials: "VK",
    codename: "Devil's Advocate",
    role: "Risk Hawk",
    quote:
      "I assume catering is underpriced and slots will collide—so I break the draft first.",
    portraitUrl: "https://randomuser.me/api/portraits/men/75.jpg",
    accentHex: "#FB7185",
    badgeClass: "text-[#FB7185] bg-rose-500/15 border-rose-400/40",
    gradientClass: "from-rose-500 to-pink-600",
  },
};

interface AgentAvatarProps {
  agent: AgentRole;
  mood?: AgentMood;
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP: Record<NonNullable<AgentAvatarProps["size"]>, string> = {
  sm: "w-10 h-10 text-xs",
  md: "w-14 h-14 text-sm",
  lg: "w-[72px] h-[72px] text-base",
};

function getRingStyle(agent: AgentRole, mood: AgentMood): string {
  if (mood === "alert") {
    return "tp-tension-shake ring-2 ring-[#FF2E63] shadow-[0_0_20px_rgba(255,46,99,0.55)]";
  }
  if (mood === "working") {
    if (agent === "mastermind") {
      return "ring-2 ring-[#22D3EE] shadow-[0_0_20px_rgba(34,211,238,0.55)]";
    }
    if (agent === "workhorse") {
      return "ring-2 ring-[#34D399] shadow-[0_0_20px_rgba(52,211,153,0.55)]";
    }
    return "ring-2 ring-[#FB7185] shadow-[0_0_20px_rgba(251,113,133,0.55)]";
  }
  if (mood === "proud") {
    if (agent === "mastermind") {
      return "ring-2 ring-[#22D3EE]/70 shadow-[0_0_12px_rgba(34,211,238,0.25)]";
    }
    if (agent === "workhorse") {
      return "ring-2 ring-[#34D399]/80 shadow-[0_0_14px_rgba(52,211,153,0.35)]";
    }
    return "ring-2 ring-[#FB7185]/70 shadow-[0_0_12px_rgba(251,113,133,0.25)]";
  }
  return "ring-1 ring-white/25";
}

export function AgentAvatar({
  agent,
  mood = "idle",
  size = "md",
  className = "",
}: AgentAvatarProps) {
  const persona = AGENT_PERSONAS[agent];
  const [imgFailed, setImgFailed] = useState(false);
  const sizeClass = SIZE_MAP[size];
  const ringClass = getRingStyle(agent, mood);

  const spinRingColor =
    agent === "mastermind"
      ? "from-[#00E5FF] via-violet-500 to-transparent"
      : agent === "workhorse"
      ? "from-[#00FFA3] via-cyan-400 to-transparent"
      : "from-[#FF2E63] via-pink-500 to-transparent";

  return (
    <div
      className={`relative inline-flex shrink-0 items-center justify-center rounded-full ${sizeClass} ${className}`}
      title={`${persona.name} · ${persona.role} (${persona.codename})`}
    >
      {/* Spinning Glowing Neon Halo while Actively Working */}
      {mood === "working" && (
        <span
          aria-hidden="true"
          className={`absolute -inset-1 rounded-full bg-gradient-to-tr ${spinRingColor} animate-spin opacity-85 blur-[1px]`}
        />
      )}

      <div
        className={`relative w-full h-full rounded-full overflow-hidden bg-[#101326] ${ringClass}`}
      >
        {!imgFailed ? (
          /* eslint-disable-next-line @next/next/no-img-element */
          <img
            src={persona.portraitUrl}
            alt={`${persona.name} — ${persona.role}`}
            width={72}
            height={72}
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover"
          />
        ) : (
          <div
            className={`w-full h-full flex items-center justify-center font-bold text-white bg-gradient-to-br ${persona.gradientClass}`}
          >
            {persona.initials}
          </div>
        )}
      </div>

      {/* Cheerful Check Badge when Done */}
      {mood === "proud" && (
        <span
          aria-hidden="true"
          className="tp-check-bounce absolute -bottom-0.5 -right-0.5 rounded-full bg-[#070816] text-[#34D399]"
        >
          <CheckCircle2 className="w-4 h-4 fill-[#070816]" />
        </span>
      )}

      {/* Active / Alert Pulse Dot */}
      {(mood === "working" || mood === "alert") && (
        <span
          aria-hidden="true"
          className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-[#070816] animate-pulse ${
            mood === "alert"
              ? "bg-[#FF2E63]"
              : agent === "mastermind"
              ? "bg-[#22D3EE]"
              : agent === "workhorse"
              ? "bg-[#34D399]"
              : "bg-[#FB7185]"
          }`}
        />
      )}
    </div>
  );
}
