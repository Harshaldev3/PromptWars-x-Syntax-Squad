import type {
  AuditReport,
  BudgetItem,
  EventInput,
  EventPlan,
} from "./types";
import { verifyExactBudgetParity } from "./validator";

/**
 * Formats currency consistently across client components and exports.
 */
export function formatCurrency(amount: number, currency: string): string {
  const rounded = Math.round(amount * 100) / 100;
  if (currency === "INR") {
    return `₹${rounded.toLocaleString("en-IN")}`;
  }
  if (currency === "USD") {
    return `$${rounded.toLocaleString("en-US")}`;
  }
  if (currency === "EUR") {
    return `€${rounded.toLocaleString("en-US")}`;
  }
  return `${currency} ${rounded.toLocaleString("en-US")}`;
}

/**
 * Computes duration in minutes between two 24-hour HH:MM strings.
 */
export function computeSlotDurationMinutes(
  startTime: string,
  endTime: string
): number | null {
  const s = /^(\d{2}):(\d{2})$/.exec(startTime.trim());
  const e = /^(\d{2}):(\d{2})$/.exec(endTime.trim());
  if (!s || !e) return null;
  const startMin = Number(s[1]) * 60 + Number(s[2]);
  const endMin = Number(e[1]) * 60 + Number(e[2]);
  if (endMin <= startMin) return null;
  return endMin - startMin;
}

const STOP_WORDS = new Set([
  "the",
  "and",
  "for",
  "with",
  "from",
  "check",
  "confirm",
  "book",
  "setup",
  "prepare",
  "final",
  "finalize",
  "team",
  "lead",
  "event",
  "day",
  "all",
]);

/**
 * Matches a checklist task to its most relevant budget line item using token overlap.
 */
export function findLinkedBudgetItem(
  taskText: string,
  budget: BudgetItem[]
): BudgetItem | null {
  const taskTokens = taskText
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  if (taskTokens.length === 0) return null;

  let bestItem: BudgetItem | null = null;
  let bestScore = 0;

  for (const b of budget) {
    const haystack = `${b.category} ${b.item}`.toLowerCase();
    let score = 0;
    for (const token of taskTokens) {
      if (haystack.includes(token)) {
        score += 1;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestItem = b;
    }
  }

  return bestScore > 0 ? bestItem : null;
}

function escapeCsvCell(value: string | number): string {
  const str = String(value);
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function escapeHtml(value: string | number): string {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Converts an EventPlan, its input parameters, and optional AuditReport into clean Markdown.
 */
export function planToMarkdown(
  plan: EventPlan,
  input: EventInput,
  audit: AuditReport | null
): string {
  const lines: string[] = [];

  lines.push(`# ${plan.title}`);
  lines.push("");
  lines.push(plan.summary);
  lines.push("");
  lines.push("## Event Parameters");
  lines.push(`- **Event Type:** ${input.eventType}`);
  lines.push(`- **Date & Window:** ${input.date} @ ${input.startTime} (${input.durationHours}h)`);
  lines.push(`- **Venue Setting:** ${input.venueSetting}`);
  lines.push(`- **Guests:** ${input.guests}`);
  lines.push(
    `- **Budget:** ${formatCurrency(plan.totalBudgetAllocated, input.currency)} / ${formatCurrency(input.budget, input.currency)} cap`
  );
  if (input.context?.trim()) {
    lines.push(`- **Context:** ${input.context.trim()}`);
  }
  if (audit) {
    lines.push(`- **Audit Score:** ${audit.score}/100`);
  }
  lines.push("");

  lines.push("## Schedule");
  lines.push("| Time | Duration | Category | Session | Owner | Notes |");
  lines.push("| --- | --- | --- | --- | --- | --- |");
  for (const item of plan.schedule) {
    const mins = computeSlotDurationMinutes(item.startTime, item.endTime);
    lines.push(
      `| ${item.startTime} – ${item.endTime} | ${mins ? `${mins} min` : "—"} | ${item.category} | ${item.title} | ${item.owner} | ${item.notes} |`
    );
  }
  lines.push("");

  lines.push("## Budget Split");
  lines.push("| Category | Item | Cost | Basis | Priority |");
  lines.push("| --- | --- | --- | --- | --- |");
  for (const b of plan.budget) {
    lines.push(
      `| ${b.category} | ${b.item} | ${formatCurrency(b.estimatedCost, input.currency)} | ${b.basis} | ${b.priority} |`
    );
  }
  lines.push(
    `| **Total** | | **${formatCurrency(plan.totalBudgetAllocated, input.currency)}** | Cap: ${formatCurrency(input.budget, input.currency)} | |`
  );
  lines.push("");

  lines.push("## Preparation Checklist");
  for (const task of plan.checklist) {
    lines.push(
      `- [ ] **[${task.phase}]** ${task.task} — Due: \`${task.dueDate}\` · Owner: ${task.owner} (${task.priority})`
    );
  }

  return lines.join("\n");
}

/**
 * Converts budget and checklist items from an EventPlan into structured CSV.
 */
export function planToCSV(plan: EventPlan): string {
  const rows: string[] = [];
  rows.push(
    [
      "Section",
      "ID",
      "Category / Phase",
      "Item / Task",
      "Cost / Due Date",
      "Basis / Priority",
      "Owner",
      "Priority / Notes",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  for (const b of plan.budget) {
    rows.push(
      [
        "Budget",
        b.id,
        b.category,
        b.item,
        b.estimatedCost,
        b.basis,
        "-",
        b.priority,
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  rows.push(
    [
      "Budget",
      "TOTAL",
      "Summary",
      "Total Budget Allocated",
      plan.totalBudgetAllocated,
      "-",
      "-",
      "-",
    ]
      .map(escapeCsvCell)
      .join(",")
  );

  for (const c of plan.checklist) {
    rows.push(
      [
        "Checklist",
        c.id,
        c.phase,
        c.task,
        c.dueDate,
        c.priority,
        c.owner,
        "-",
      ]
        .map(escapeCsvCell)
        .join(",")
    );
  }

  return rows.join("\n");
}

/**
 * Triggers a browser file download safely on the client.
 */
export function downloadFile(
  content: string,
  filename: string,
  mimeType: string
): void {
  if (typeof window === "undefined") return;

  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

interface CleanDossierOptions {
  plan: EventPlan;
  input: EventInput;
  checkedIds: Record<string, boolean>;
}

const PHASE_LABELS: Record<string, string> = {
  "weeks-before": "Weeks Before",
  "week-of": "Week Of",
  "day-before": "Day Before",
  "event-day": "Event Day",
};

/**
 * Generates a clean, practical, client-ready PDF Dossier in an isolated hidden iframe.
 * Contains ONLY the finalized plan: Event Header, Schedule Timeline, Budget Breakdown,
 * and Master Action Checklist with linked budget tags (zero error/draft/rejection clutter).
 */
export function exportPlanDossierPDF({
  plan,
  input,
  checkedIds,
}: CleanDossierOptions): void {
  if (typeof window === "undefined" || typeof document === "undefined") return;

  const costPerGuest =
    input.guests > 0 ? plan.totalBudgetAllocated / input.guests : 0;

  const scheduleRows = plan.schedule
    .map((slot, idx) => {
      const mins = computeSlotDurationMinutes(slot.startTime, slot.endTime);
      const stepNum = String(idx + 1).padStart(2, "0");
      return `
      <tr>
        <td class="mono muted nowrap">${stepNum}</td>
        <td class="mono nowrap"><strong>${escapeHtml(slot.startTime)}&nbsp;–&nbsp;${escapeHtml(slot.endTime)}</strong></td>
        <td class="mono nowrap muted">${mins ? `${mins}m` : "—"}</td>
        <td>
          <div class="item-title">${escapeHtml(slot.title)}</div>
          ${slot.notes ? `<div class="item-sub">${escapeHtml(slot.notes)}</div>` : ""}
        </td>
        <td class="nowrap"><span class="pill pill-${escapeHtml(slot.category)}">${escapeHtml(slot.category)}</span></td>
        <td class="nowrap">${escapeHtml(slot.owner)}</td>
      </tr>`;
    })
    .join("");

  const parity = verifyExactBudgetParity(input, plan.budget);
  const budgetRows = plan.budget
    .map((b) => {
      const sharePct = parity.lineShares[b.id] ?? 0;
      return `
      <tr>
        <td class="nowrap"><strong>${escapeHtml(b.category)}</strong></td>
        <td>
          <div class="item-title">${escapeHtml(b.item)}</div>
          <div class="item-sub">${escapeHtml(b.basis)}</div>
        </td>
        <td class="mono nowrap muted">${sharePct}%</td>
        <td class="nowrap"><span class="pill">${escapeHtml(b.priority)}</span></td>
        <td class="mono right nowrap"><strong>${escapeHtml(formatCurrency(b.estimatedCost, input.currency))}</strong></td>
      </tr>`;
    })
    .join("");

  const phases = ["weeks-before", "week-of", "day-before", "event-day"] as const;
  const checklistSections = phases
    .map((phase) => {
      const items = plan.checklist.filter((c) => c.phase === phase);
      if (items.length === 0) return "";

      const tableRows = items
        .map((c) => {
          const isChecked = Boolean(checkedIds[c.id]);
          const linkedBudget = findLinkedBudgetItem(c.task, plan.budget);
          const checkboxSvg = isChecked
            ? `<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="14" height="14" rx="3" fill="#0E6B4E" stroke="#0E6B4E" stroke-width="1.5"/><path d="M4.5 8.2L7 10.7L11.5 5.5" stroke="#FFFFFF" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
            : `<svg width="14" height="14" viewBox="0 0 16 16" fill="none"><rect x="1" y="1" width="14" height="14" rx="3" fill="#FFFFFF" stroke="#475569" stroke-width="1.5"/></svg>`;

          return `
          <tr>
            <td style="width:28px;text-align:center;vertical-align:middle;">${checkboxSvg}</td>
            <td class="chk-task-cell ${isChecked ? "done" : ""}">${escapeHtml(c.task)}</td>
            <td class="mono nowrap">${escapeHtml(c.dueDate)}</td>
            <td class="nowrap">${escapeHtml(c.owner)}</td>
            <td class="nowrap"><span class="pill prio-pill-${escapeHtml(c.priority)}">${escapeHtml(c.priority)}</span></td>
            <td class="nowrap">${
              linkedBudget
                ? `<span class="budget-ref">${escapeHtml(linkedBudget.category)} (${escapeHtml(formatCurrency(linkedBudget.estimatedCost, input.currency))})</span>`
                : `<span class="muted">—</span>`
            }</td>
          </tr>`;
        })
        .join("");

      return `
      <div class="phase-block">
        <div class="phase-title">${escapeHtml(PHASE_LABELS[phase] ?? phase)} (${items.length})</div>
        <table class="chk-table">
          <thead>
            <tr>
              <th style="width:28px;text-align:center;">Done</th>
              <th>Action Item</th>
              <th class="nowrap">Due Date</th>
              <th class="nowrap">Owner</th>
              <th class="nowrap">Priority</th>
              <th class="nowrap">Budget Ref</th>
            </tr>
          </thead>
          <tbody>${tableRows}</tbody>
        </table>
      </div>`;
    })
    .join("");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <title>${escapeHtml(plan.title)} — TrioPlan Event Blueprint</title>
  <style>
    @page {
      size: A4;
      margin: 0;
    }
    * {
      box-sizing: border-box;
      -webkit-print-color-adjust: exact !important;
      print-color-adjust: exact !important;
    }
    body {
      margin: 0;
      padding: 13mm 15mm;
      font-family: 'Inter', 'Segoe UI', 'Noto Sans', Arial, sans-serif;
      color: #0F172A;
      background: #FFFFFF;
      font-size: 11px;
      line-height: 1.42;
    }
    .mono {
      font-family: 'JetBrains Mono', ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
      font-variant-numeric: tabular-nums;
    }
    .nowrap { white-space: nowrap; }
    .right { text-align: right; }
    .muted { color: #475569; }

    /* Editorial Event Header */
    .accent-stripe {
      height: 5px;
      width: 100%;
      border-radius: 99px;
      background: linear-gradient(90deg, #264638 0%, #B4563F 50%, #AE8228 100%);
      margin-bottom: 12px;
    }
    .header-card {
      border: 1px solid #E2E8F0;
      border-radius: 10px;
      padding: 14px 18px;
      background: #F8FAFC;
      margin-bottom: 14px;
      break-inside: avoid;
    }
    .eyebrow {
      font-size: 9.5px;
      font-weight: 700;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #264638;
      margin-bottom: 4px;
    }
    .header-card h1 {
      margin: 0;
      font-size: 20px;
      line-height: 1.2;
      font-weight: 700;
      color: #0F172A;
    }
    .header-sub {
      margin: 5px 0 0;
      font-size: 11px;
      color: #475569;
    }
    .meta-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 8px;
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px solid #E2E8F0;
    }
    .meta-cell-label {
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #64748B;
    }
    .meta-cell-val {
      font-size: 12px;
      font-weight: 700;
      color: #0F172A;
      margin-top: 2px;
    }

    /* Section Headings */
    .section {
      margin-bottom: 14px;
    }
    .section-budget {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .section-head {
      display: flex;
      justify-content: space-between;
      align-items: center;
      border-bottom: 1.5px solid #0F172A;
      padding-bottom: 4px;
      margin-bottom: 8px;
      break-after: avoid;
    }
    .section-title {
      font-size: 12px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #0F172A;
    }

    /* Tables */
    table {
      width: 100%;
      border-collapse: collapse;
      font-size: 10.5px;
    }
    th {
      text-align: left;
      font-size: 9px;
      text-transform: uppercase;
      letter-spacing: 0.06em;
      color: #475569;
      background: #F8FAFC;
      border-bottom: 1px solid #CBD5E1;
      padding: 6px 8px;
    }
    td {
      padding: 6px 8px;
      border-bottom: 1px solid #E2E8F0;
      vertical-align: top;
    }
    .section-budget th,
    .section-budget td {
      padding: 5px 8px;
    }
    tr {
      break-inside: avoid;
      page-break-inside: avoid;
    }
    tbody tr:nth-child(even) {
      background: #FAFBFD;
    }
    tfoot td {
      background: #F1F5F9;
      border-top: 1.5px solid #0F172A;
      border-bottom: none;
      padding: 7px 8px;
    }
    .item-title { font-weight: 600; color: #0F172A; }
    .item-sub { font-size: 9.5px; color: #475569; margin-top: 1px; }

    .pill {
      display: inline-block;
      font-size: 9px;
      font-family: 'JetBrains Mono', ui-monospace, monospace;
      text-transform: uppercase;
      padding: 1px 6px;
      border-radius: 4px;
      border: 1px solid #CBD5E1;
      background: #FFFFFF;
      color: #334155;
    }
    .pill-setup { border-color: #A5F3FC; background: #ECFEFF; color: #0E7490; }
    .pill-main { border-color: #A7F3D0; background: #ECFDF5; color: #047857; }
    .pill-break { border-color: #FDE68A; background: #FFFBEB; color: #B45309; }
    .pill-teardown { border-color: #CBD5E1; background: #F1F5F9; color: #0F172A; }

    /* Single-Column Full-Width Printable Checklist Table */
    .phase-block {
      margin-bottom: 12px;
    }
    .phase-title {
      font-size: 10.5px;
      font-weight: 700;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: #264638;
      margin-bottom: 5px;
      break-after: avoid;
    }
    .chk-table td,
    .chk-table th {
      padding: 5.5px 8px;
      vertical-align: middle;
    }
    .chk-task-cell {
      font-size: 13px;
      font-weight: 600;
      color: #0F172A;
      line-height: 1.35;
    }
    .chk-task-cell.done {
      text-decoration: line-through;
      color: #64748B;
    }
    .prio-pill-critical {
      border-color: #FECACA;
      background: #FEF2F2;
      color: #DC2626;
      font-weight: 700;
    }
    .prio-pill-high {
      border-color: #FDE68A;
      background: #FFFBEB;
      color: #B45309;
      font-weight: 700;
    }
    .budget-ref {
      color: #047857;
      font-weight: 600;
      font-size: 10px;
    }
  </style>
</head>
<body>
  <div class="accent-stripe"></div>

  <header class="header-card">
    <div class="eyebrow mono">TrioPlan · Event Operations Blueprint</div>
    <h1>${escapeHtml(plan.title)}</h1>
    <p class="header-sub">${escapeHtml(plan.summary)}</p>

    <div class="meta-grid">
      <div>
        <div class="meta-cell-label">Event Type</div>
        <div class="meta-cell-val">${escapeHtml(input.eventType)}</div>
      </div>
      <div>
        <div class="meta-cell-label">Event Date</div>
        <div class="meta-cell-val mono">${escapeHtml(input.date)}</div>
      </div>
      <div>
        <div class="meta-cell-label">Guest Count</div>
        <div class="meta-cell-val mono">${escapeHtml(input.guests)}</div>
      </div>
      <div>
        <div class="meta-cell-label">Total Budget</div>
        <div class="meta-cell-val mono">${escapeHtml(formatCurrency(plan.totalBudgetAllocated, input.currency))}</div>
      </div>
      <div>
        <div class="meta-cell-label">Cost / Guest</div>
        <div class="meta-cell-val mono">${escapeHtml(formatCurrency(costPerGuest, input.currency))}</div>
      </div>
    </div>
  </header>

  <section class="section">
    <div class="section-head">
      <span class="section-title">01 · Event Schedule Flow</span>
      <span class="mono muted" style="font-size:9.5px;">${plan.schedule.length} Blocks</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>#</th>
          <th class="nowrap">Time</th>
          <th class="nowrap">Dur.</th>
          <th>Activity &amp; Notes</th>
          <th class="nowrap">Stage</th>
          <th class="nowrap">Owner</th>
        </tr>
      </thead>
      <tbody>${scheduleRows}</tbody>
    </table>
  </section>

  <section class="section section-budget">
    <div class="section-head">
      <span class="section-title">02 · Budget Allocation Breakdown</span>
      <span class="mono muted" style="font-size:9px;">AI-Estimated Allocations · Verify against local vendor quotes · ${plan.budget.length} Items</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>Category</th>
          <th>Item &amp; Unit Basis</th>
          <th>Share</th>
          <th>Priority</th>
          <th class="right">Cost</th>
        </tr>
      </thead>
      <tbody>${budgetRows}</tbody>
      <tfoot>
        <tr>
          <td colspan="4" class="mono"><strong>Total Allocated (Cap: ${escapeHtml(formatCurrency(input.budget, input.currency))})</strong></td>
          <td class="mono right"><strong>${escapeHtml(formatCurrency(plan.totalBudgetAllocated, input.currency))}</strong></td>
        </tr>
      </tfoot>
    </table>
  </section>

  <section class="section">
    <div class="section-head">
      <span class="section-title">03 · Master Action Checklist</span>
      <span class="mono muted" style="font-size:9.5px;">${plan.checklist.length} Tasks</span>
    </div>
    ${checklistSections}
  </section>
</body>
</html>`;

  const iframe = document.createElement("iframe");
  iframe.style.position = "fixed";
  iframe.style.right = "0";
  iframe.style.bottom = "0";
  iframe.style.width = "0";
  iframe.style.height = "0";
  iframe.style.border = "0";
  iframe.setAttribute("aria-hidden", "true");
  document.body.appendChild(iframe);

  const doc = iframe.contentWindow?.document;
  if (!doc || !iframe.contentWindow) {
    document.body.removeChild(iframe);
    window.print();
    return;
  }

  doc.open();
  doc.write(html);
  doc.close();

  const triggerPrint = () => {
    try {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
    } finally {
      setTimeout(() => {
        if (iframe.parentNode) {
          iframe.parentNode.removeChild(iframe);
        }
      }, 1000);
    }
  };

  setTimeout(triggerPrint, 120);
}
