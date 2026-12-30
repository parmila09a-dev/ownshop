import type { ReactNode } from "react";
import { formatMoney } from "@/lib/money";

/**
 * Ranked horizontal bars (one hue) with the label and value written as text,
 * so nothing depends on reading the bar length alone.
 */
export function BarList({
  rows,
  format = (v) => formatMoney(v, "INR", { decimals: false }),
  empty = "Nothing here yet",
}: {
  rows: { key: string; label: ReactNode; value: number; sub?: ReactNode }[];
  format?: (v: number) => string;
  empty?: string;
}) {
  if (!rows.length) return <p className="py-6 text-center text-sm text-ink-3">{empty}</p>;
  const max = Math.max(...rows.map((r) => r.value), 1);
  return (
    <ul className="space-y-3">
      {rows.map((r) => (
        <li key={r.key}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
            <span className="min-w-0 truncate text-ink">{r.label}</span>
            <span className="tabular shrink-0 text-ink-2">
              {format(r.value)}
              {r.sub && <span className="ml-1.5 text-[12px] text-ink-3">{r.sub}</span>}
            </span>
          </div>
          <div className="h-2 rounded-full bg-surface-3">
            <div
              className="h-2 rounded-full"
              style={{ width: `${Math.max(2, (Math.max(r.value, 0) / max) * 100)}%`, background: "var(--chart-1)" }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}
