// Timezone-aware day boundaries. Servers usually run in UTC while shops care
// about their local day, so every range is computed in the shop's timezone.

function offsetMs(date: Date, tz: string): number {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: tz,
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  }).formatToParts(date);
  const m = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  const asUtc = Date.UTC(+m.year, +m.month - 1, +m.day, +m.hour, +m.minute, +m.second);
  return asUtc - (date.getTime() - date.getMilliseconds());
}

/** "YYYY-MM-DD" of the given instant in the shop timezone. */
export function dayKey(date: Date, tz: string): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(date);
}

/** UTC instant of local midnight for a "YYYY-MM-DD" day in the shop timezone. */
export function dayStart(key: string, tz: string): Date {
  const [y, mo, d] = key.split("-").map(Number);
  const guess = Date.UTC(y, mo - 1, d);
  const first = guess - offsetMs(new Date(guess), tz);
  // Re-check once in case the offset differs at the target instant (DST).
  return new Date(guess - offsetMs(new Date(first), tz));
}

export function addDays(key: string, days: number): string {
  const [y, mo, d] = key.split("-").map(Number);
  const t = new Date(Date.UTC(y, mo - 1, d + days));
  return t.toISOString().slice(0, 10);
}

export type RangeKey = "today" | "yesterday" | "7d" | "30d" | "month" | "lastmonth" | "year" | "custom";

export const RANGE_LABELS: Record<Exclude<RangeKey, "custom">, string> = {
  today: "Today",
  yesterday: "Yesterday",
  "7d": "Last 7 days",
  "30d": "Last 30 days",
  month: "This month",
  lastmonth: "Last month",
  year: "This year",
};

export type DateRange = { key: RangeKey; from: Date; to: Date; fromKey: string; toKey: string; label: string };

/** Resolve a named range (or custom from/to day keys) to [from, to) instants. */
export function resolveRange(
  tz: string,
  key: string | undefined,
  custom?: { from?: string; to?: string },
  fallback: RangeKey = "30d",
): DateRange {
  const today = dayKey(new Date(), tz);
  const k = (key && (key in RANGE_LABELS || key === "custom") ? key : fallback) as RangeKey;
  let fromKey: string;
  let toKey: string; // inclusive last day
  switch (k) {
    case "today":
      fromKey = toKey = today;
      break;
    case "yesterday":
      fromKey = toKey = addDays(today, -1);
      break;
    case "7d":
      fromKey = addDays(today, -6);
      toKey = today;
      break;
    case "month":
      fromKey = today.slice(0, 8) + "01";
      toKey = today;
      break;
    case "lastmonth": {
      const firstThis = today.slice(0, 8) + "01";
      toKey = addDays(firstThis, -1);
      fromKey = toKey.slice(0, 8) + "01";
      break;
    }
    case "year":
      fromKey = today.slice(0, 4) + "-01-01";
      toKey = today;
      break;
    case "custom": {
      const valid = (s?: string) => (s && /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : undefined);
      fromKey = valid(custom?.from) ?? addDays(today, -29);
      toKey = valid(custom?.to) ?? today;
      if (toKey < fromKey) [fromKey, toKey] = [toKey, fromKey];
      break;
    }
    default:
      fromKey = addDays(today, -29);
      toKey = today;
  }
  const label =
    k === "custom" ? `${formatDay(fromKey)} – ${formatDay(toKey)}` : RANGE_LABELS[k as Exclude<RangeKey, "custom">];
  return { key: k, from: dayStart(fromKey, tz), to: dayStart(addDays(toKey, 1), tz), fromKey, toKey, label };
}

/** Every day key in [fromKey, toKey]. */
export function eachDay(fromKey: string, toKey: string): string[] {
  const out: string[] = [];
  for (let k = fromKey; k <= toKey; k = addDays(k, 1)) out.push(k);
  return out;
}

/** Instant to store for a user-picked day: now if it is today, else local noon. */
export function instantForDay(key: string | undefined, tz: string): Date {
  if (!key || key === dayKey(new Date(), tz)) return new Date();
  return new Date(dayStart(key, tz).getTime() + 12 * 3600 * 1000);
}

export function formatDay(key: string) {
  const [y, m, d] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
}

export function formatDate(date: Date, tz: string, opts: Intl.DateTimeFormatOptions = { day: "numeric", month: "short", year: "numeric" }) {
  return new Intl.DateTimeFormat("en-IN", { timeZone: tz, ...opts }).format(date);
}

export function formatDateTime(date: Date, tz: string) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: tz,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  }).format(date);
}

/** Instant `n` days before now. */
export function daysAgo(n: number) {
  return new Date(Date.now() - n * 86400000);
}

/** Whole days elapsed since `d`. */
export function daysSince(d: Date) {
  return Math.floor((Date.now() - d.getTime()) / 86400000);
}
