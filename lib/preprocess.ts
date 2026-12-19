import type { SourceItem } from "./types";

function splitCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = "";
  let inQuotes = false;

  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === "," && !inQuotes) {
      cells.push(current.trim());
      current = "";
    } else {
      current += ch;
    }
  }
  cells.push(current.trim());
  return cells;
}

function extractMonthKey(value: string): string {
  const iso = value.match(/(\d{4})-(\d{2})/);
  if (iso) return `${iso[1]}-${iso[2]}`;

  const slash = value.match(/(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (slash) {
    return `${slash[3]}-${slash[1].padStart(2, "0")}`;
  }

  return "Unknown";
}

function parseAmount(value: string): number | null {
  const cleaned = value.replace(/[$,\s]/g, "");
  if (!cleaned || !/^-?\d+(\.\d+)?$/.test(cleaned)) {
    return null;
  }
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : null;
}

export function isCsvSource(name: string, content: string): boolean {
  if (name.trim().toLowerCase().endsWith(".csv")) return true;
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return false;
  const headerCols = splitCsvLine(lines[0]).length;
  const secondCols = splitCsvLine(lines[1]).length;
  return headerCols >= 3 && headerCols === secondCols;
}

export function isIcsSource(name: string, content: string): boolean {
  if (name.trim().toLowerCase().endsWith(".ics")) return true;
  return /BEGIN:VCALENDAR|BEGIN:VEVENT/i.test(content);
}

/**
 * Turns a CSV into monthly totals, top 3 categories per month,
 * and the 5 largest rows with their original raw line for evidence quoting.
 */
export function preprocessCsv(content: string): string {
  const lines = content
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return `CSV Summary (empty or header-only):\n${content.slice(0, 500)}`;
  }

  const headers = splitCsvLine(lines[0]).map((h) => h.toLowerCase());
  const dateIdx = headers.findIndex((h) =>
    /(date|time|day|month)/i.test(h),
  );
  const categoryIdx = headers.findIndex((h) =>
    /(category|type|tag|merchant)/i.test(h),
  );
  const amountIdx = headers.findIndex((h) =>
    /(amount|cost|price|total|spend|value|usd)/i.test(h),
  );

  interface ParsedRow {
    raw: string;
    month: string;
    category: string;
    amount: number;
  }

  const rows: ParsedRow[] = [];
  for (let i = 1; i < lines.length; i += 1) {
    const raw = lines[i];
    const cols = splitCsvLine(raw);
    if (cols.length === 0) continue;

    const month =
      dateIdx >= 0 && cols[dateIdx]
        ? extractMonthKey(cols[dateIdx])
        : extractMonthKey(cols[0] ?? "");

    const category =
      categoryIdx >= 0 && cols[categoryIdx]
        ? cols[categoryIdx]
        : cols[1] || "Uncategorized";

    let amount: number | null =
      amountIdx >= 0 && cols[amountIdx] ? parseAmount(cols[amountIdx]) : null;
    if (amount === null) {
      for (const cell of cols) {
        const maybe = parseAmount(cell);
        if (maybe !== null) {
          amount = maybe;
          break;
        }
      }
    }

    if (amount !== null) {
      rows.push({ raw, month, category, amount });
    }
  }

  if (rows.length === 0) {
    return `CSV Summary (unparsed rows, ${lines.length - 1} lines):\n${lines
      .slice(0, 6)
      .join("\n")}`;
  }

  const byMonth = new Map<
    string,
    { total: number; categories: Map<string, number> }
  >();

  for (const row of rows) {
    const entry = byMonth.get(row.month) ?? {
      total: 0,
      categories: new Map<string, number>(),
    };
    entry.total += row.amount;
    entry.categories.set(
      row.category,
      (entry.categories.get(row.category) ?? 0) + Math.abs(row.amount),
    );
    byMonth.set(row.month, entry);
  }

  const monthSummaries = Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([month, data]) => {
      const topCats = Array.from(data.categories.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, 3)
        .map(([cat, amt]) => `${cat}:${Math.round(amt)}`)
        .join(",");
      return `${month}=$${data.total.toFixed(0)}(${topCats})`;
    })
    .join("; ");

  const top5Rows = [...rows]
    .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
    .slice(0, 5)
    .map((r) => r.raw);

  return [
    `CSV Summary (${rows.length} rows):`,
    `Monthly: ${monthSummaries}`,
    `Top 5 rows (raw):`,
    ...top5Rows,
  ].join("\n");
}

/**
 * Turns an ICS calendar export into monthly counts (events, recurring, after-hours)
 * plus event titles. Handles malformed/partial VEVENT blocks safely.
 */
export function preprocessIcs(content: string): string {
  // Unfold RFC 5545 folded lines
  const unfolded = content.replace(/\r?\n[ \t]/g, "");
  const blocks = unfolded.match(/BEGIN:VEVENT[\s\S]*?END:VEVENT/gi) ?? [];

  if (blocks.length === 0) {
    return `ICS Summary (no valid VEVENT blocks found):\n${content.slice(0, 400)}`;
  }

  const byMonth = new Map<
    string,
    {
      events: number;
      recurring: number;
      afterHours: number;
      titles: string[];
    }
  >();

  for (const block of blocks) {
    const dtMatch = block.match(/DTSTART[^:]*:([^\r\n]+)/i);
    const summaryMatch = block.match(/SUMMARY[^:]*:([^\r\n]+)/i);
    const hasRrule = /RRULE:/i.test(block);

    const dtRaw = dtMatch?.[1]?.trim() ?? "";
    const monthMatch = dtRaw.match(/^(\d{4})(\d{2})/);
    const month = monthMatch
      ? `${monthMatch[1]}-${monthMatch[2]}`
      : "Unknown";

    const hourMatch = dtRaw.match(/T(\d{2})\d{4}/);
    const hour = hourMatch ? Number(hourMatch[1]) : null;
    const isAfterHours = hour !== null && (hour < 8 || hour >= 18);

    const title = summaryMatch?.[1]?.trim() || "Untitled event";
    const isRecurring =
      hasRrule || /\b(recurring|weekly|daily|monthly|biweekly)\b/i.test(title);

    const entry = byMonth.get(month) ?? {
      events: 0,
      recurring: 0,
      afterHours: 0,
      titles: [],
    };
    entry.events += 1;
    if (isRecurring) entry.recurring += 1;
    if (isAfterHours) entry.afterHours += 1;
    entry.titles.push(title);
    byMonth.set(month, entry);
  }

  const lines = Array.from(byMonth.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(
      ([month, data]) =>
        `${month}: ${data.events} evt (${data.recurring} rec, ${data.afterHours} after-hrs) — ${data.titles.join("; ")}`,
    );

  return [`ICS Summary (${blocks.length} events):`, ...lines].join("\n");
}

export function preprocessSourceForPrompt(source: SourceItem): string {
  if (isCsvSource(source.name, source.content)) {
    return preprocessCsv(source.content);
  }
  if (isIcsSource(source.name, source.content)) {
    return preprocessIcs(source.content);
  }
  return source.content;
}
