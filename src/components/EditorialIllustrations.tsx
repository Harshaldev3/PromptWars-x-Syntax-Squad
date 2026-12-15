"use client";

export function EditorialCrest({ className = "w-9 h-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      <rect
        x="2"
        y="2"
        width="36"
        height="36"
        rx="10"
        fill="#F7F2E8"
        stroke="#264638"
        strokeWidth="1.5"
      />
      <rect
        x="5"
        y="5"
        width="30"
        height="30"
        rx="7.5"
        stroke="#CFC4B0"
        strokeWidth="1"
        strokeDasharray="2 2"
      />
      {/* Three interlocking editorial pips representing the 3 agents */}
      <circle cx="14.5" cy="17.5" r="4" fill="#D8E3DA" stroke="#264638" strokeWidth="1.4" />
      <circle cx="25.5" cy="17.5" r="4" fill="#EEDAD3" stroke="#B4563F" strokeWidth="1.4" />
      <circle cx="20" cy="24.5" r="4" fill="#EFE2C4" stroke="#AE8228" strokeWidth="1.4" />
      <path
        d="M14.5 17.5H25.5L20 24.5Z"
        stroke="#1E241E"
        strokeWidth="1"
        strokeOpacity="0.45"
      />
    </svg>
  );
}

const BAR_WIDTHS = [2, 1, 3, 1, 2, 2, 1, 3, 1, 1, 2, 3, 1, 2, 1, 2, 3, 1, 2, 1, 1, 3, 2, 1];

const { bars: BAR_RECTS, totalWidth: BAR_TOTAL_WIDTH } = BAR_WIDTHS.reduce<{
  bars: Array<{ x: number; w: number; h: number }>;
  totalWidth: number;
}>(
  (acc, w, idx) => {
    const x = acc.totalWidth;
    const step = w + (idx % 2 === 0 ? 1.5 : 2.5);
    return {
      bars: [...acc.bars, { x, w, h: idx % 5 === 0 ? 24 : 20 }],
      totalWidth: x + step,
    };
  },
  { bars: [], totalWidth: 0 }
);

export function StationeryBarcode({
  serial = "TP-2026-KIT",
  className = "",
}: {
  serial?: string;
  className?: string;
}) {
  return (
    <div className={`inline-flex flex-col items-start gap-1 ${className}`}>
      <svg
        viewBox={`0 0 ${BAR_TOTAL_WIDTH} 24`}
        className="h-6 w-full max-w-[168px]"
        aria-hidden="true"
      >
        {BAR_RECTS.map((b, i) => (
          <rect
            key={i}
            x={b.x}
            y={0}
            width={b.w}
            height={b.h}
            rx={0.4}
            fill={i % 4 === 0 ? "#264638" : "#1E241E"}
            fillOpacity={i % 3 === 0 ? 0.85 : 0.7}
          />
        ))}
      </svg>
      <span className="font-mono text-[10px] tracking-[0.18em] uppercase text-[#4F574E]">
        {serial}
      </span>
    </div>
  );
}

export function EditorialEventScene({
  category = "fest",
  className = "",
}: {
  category?: "fest" | "workshop" | "birthday" | "conference";
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 320 132"
      fill="none"
      className={className}
      aria-hidden="true"
    >
      {/* Stationery ruled horizon & botanical framing */}
      <path
        d="M12 114H308"
        stroke="#CFC4B0"
        strokeWidth="1.2"
        strokeLinecap="round"
      />
      <path
        d="M24 114C24 98 32 86 42 78M24 114C18 103 16 95 18 86"
        stroke="#3A5F4D"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <ellipse
        cx="38"
        cy="82"
        rx="5"
        ry="2.5"
        transform="rotate(-25 38 82)"
        fill="#D8E3DA"
        stroke="#264638"
        strokeWidth="1.2"
      />
      <ellipse
        cx="20"
        cy="90"
        rx="4.5"
        ry="2.2"
        transform="rotate(20 20 90)"
        fill="#D8E3DA"
        stroke="#264638"
        strokeWidth="1.2"
      />

      {/* Right side botanical olive branch */}
      <path
        d="M294 114C292 98 285 88 274 80M294 114C300 103 302 95 298 86"
        stroke="#3A5F4D"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
      <ellipse
        cx="278"
        cy="84"
        rx="5"
        ry="2.5"
        transform="rotate(25 278 84)"
        fill="#D8E3DA"
        stroke="#264638"
        strokeWidth="1.2"
      />

      {/* Left decorative ticket stub */}
      <g transform="translate(54 68) rotate(-8)">
        <rect
          x="0"
          y="0"
          width="54"
          height="34"
          rx="4"
          fill="#F7F2E8"
          stroke="#B4563F"
          strokeWidth="1.4"
        />
        <line
          x1="16"
          y1="2"
          x2="16"
          y2="32"
          stroke="#CFC4B0"
          strokeWidth="1.2"
          strokeDasharray="2 2"
        />
        <line
          x1="22"
          y1="11"
          x2="45"
          y2="11"
          stroke="#1E241E"
          strokeWidth="1.3"
          strokeLinecap="round"
        />
        <line
          x1="22"
          y1="18"
          x2="39"
          y2="18"
          stroke="#4F574E"
          strokeWidth="1.2"
          strokeLinecap="round"
        />
        <circle cx="8" cy="17" r="2.5" fill="#EEDAD3" stroke="#B4563F" strokeWidth="1.1" />
      </g>

      {/* Center adaptive motif based on event category */}
      {category === "fest" && (
        <g>
          {/* Festival Pavilion Tent */}
          <path
            d="M116 114V64L160 32L204 64V114"
            fill="#F7F2E8"
            stroke="#264638"
            strokeWidth="1.6"
            strokeLinejoin="round"
          />
          <path
            d="M116 64C126 70 138 70 146 64C154 70 166 70 174 64C182 70 194 70 204 64"
            fill="#EEDAD3"
            stroke="#B4563F"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M144 114V84C144 76 176 76 176 84V114"
            fill="#D8E3DA"
            stroke="#264638"
            strokeWidth="1.4"
          />
          {/* Pennant Flag */}
          <path d="M160 32V16" stroke="#264638" strokeWidth="1.5" strokeLinecap="round" />
          <path
            d="M160 16L177 21L160 26Z"
            fill="#EFE2C4"
            stroke="#AE8228"
            strokeWidth="1.3"
            strokeLinejoin="round"
          />
          {/* Bunting */}
          <path
            d="M92 50C106 58 118 58 132 48M188 48C202 58 214 58 228 50"
            stroke="#AE8228"
            strokeWidth="1.2"
            strokeDasharray="3 3"
          />
        </g>
      )}

      {category === "workshop" && (
        <g>
          {/* Architectural Workbench & Drafting Folio */}
          <rect
            x="114"
            y="46"
            width="92"
            height="68"
            rx="5"
            fill="#F7F2E8"
            stroke="#264638"
            strokeWidth="1.6"
          />
          <line x1="160" y1="46" x2="160" y2="114" stroke="#CFC4B0" strokeWidth="1.3" />
          {/* Left sheet diagram */}
          <circle
            cx="137"
            cy="72"
            r="11"
            fill="#D8E3DA"
            stroke="#264638"
            strokeWidth="1.3"
          />
          <path d="M137 61V83M126 72H148" stroke="#264638" strokeWidth="1.1" />
          <line x1="124" y1="94" x2="148" y2="94" stroke="#4F574E" strokeWidth="1.3" strokeLinecap="round" />
          {/* Right sheet checklist lines */}
          <rect x="171" y="61" width="24" height="5" rx="1.5" fill="#EEDAD3" stroke="#B4563F" strokeWidth="1.1" />
          <line x1="171" y1="76" x2="196" y2="76" stroke="#1E241E" strokeWidth="1.3" strokeLinecap="round" />
          <line x1="171" y1="85" x2="192" y2="85" stroke="#4F574E" strokeWidth="1.2" strokeLinecap="round" />
          <line x1="171" y1="94" x2="196" y2="94" stroke="#4F574E" strokeWidth="1.2" strokeLinecap="round" />
          {/* Lamp / Compass Accent */}
          <path d="M148 34L160 20L172 34" stroke="#AE8228" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          <circle cx="160" cy="20" r="2.5" fill="#EFE2C4" stroke="#AE8228" strokeWidth="1.3" />
        </g>
      )}

      {category === "birthday" && (
        <g>
          {/* Tiered Celebration Cake & Ribbon Banner */}
          <rect
            x="124"
            y="84"
            width="72"
            height="30"
            rx="4"
            fill="#F7F2E8"
            stroke="#B4563F"
            strokeWidth="1.6"
          />
          <rect
            x="134"
            y="58"
            width="52"
            height="26"
            rx="4"
            fill="#EEDAD3"
            stroke="#B4563F"
            strokeWidth="1.5"
          />
          <path
            d="M124 94C132 99 140 99 148 94C156 99 164 99 172 94C180 99 188 99 196 94"
            stroke="#AE8228"
            strokeWidth="1.4"
            strokeLinecap="round"
          />
          {/* Candles */}
          <path d="M148 58V44M160 58V40M172 58V44" stroke="#264638" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="148" cy="39" r="2.2" fill="#EFE2C4" stroke="#AE8228" strokeWidth="1.2" />
          <circle cx="160" cy="35" r="2.4" fill="#EFE2C4" stroke="#AE8228" strokeWidth="1.2" />
          <circle cx="172" cy="39" r="2.2" fill="#EFE2C4" stroke="#AE8228" strokeWidth="1.2" />
        </g>
      )}

      {category === "conference" && (
        <g>
          {/* Auditorium Arch & Podium */}
          <path
            d="M118 114V68C118 44 202 44 202 68V114"
            fill="#F7F2E8"
            stroke="#264638"
            strokeWidth="1.6"
          />
          <path
            d="M128 114V70C128 53 192 53 192 70V114"
            fill="#D8E3DA"
            fillOpacity="0.6"
            stroke="#3A5F4D"
            strokeWidth="1.2"
          />
          {/* Podium */}
          <path
            d="M149 82H171L168 114H152L149 82Z"
            fill="#EFE2C4"
            stroke="#AE8228"
            strokeWidth="1.5"
            strokeLinejoin="round"
          />
          <circle cx="160" cy="68" r="6" fill="#F7F2E8" stroke="#264638" strokeWidth="1.4" />
        </g>
      )}

      {/* Right decorative stamp seal */}
      <g transform="translate(222 66) rotate(6)">
        <circle
          cx="22"
          cy="22"
          r="20"
          fill="#EFE2C4"
          fillOpacity="0.7"
          stroke="#AE8228"
          strokeWidth="1.4"
          strokeDasharray="3 2"
        />
        <circle cx="22" cy="22" r="14" stroke="#AE8228" strokeWidth="1.1" />
        <path
          d="M16 22L20.5 26.5L28.5 18"
          stroke="#264638"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </g>
    </svg>
  );
}
