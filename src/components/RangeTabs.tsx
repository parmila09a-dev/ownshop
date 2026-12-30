import Link from "next/link";
import { RANGE_LABELS, type RangeKey } from "@/lib/dates";
import { cx } from "./ui";

/** Period chips. Scrolls horizontally on phones, segmented control on desktop. */
export function RangeTabs({
  current,
  basePath,
  keys = ["today", "7d", "30d", "month", "lastmonth", "year"],
  extra,
  segmented,
}: {
  current: RangeKey;
  basePath: string;
  keys?: Exclude<RangeKey, "custom">[];
  extra?: Record<string, string>;
  /** A few options shown as one pill control (Home). */
  segmented?: boolean;
}) {
  if (segmented) {
    return (
      <div className="grid auto-cols-fr grid-flow-col rounded-full bg-surface-3 p-1 lg:inline-grid">
        {keys.map((k) => {
          const qs = new URLSearchParams({ ...extra, range: k }).toString();
          const active = current === k;
          return (
            <Link
              key={k}
              href={`${basePath}?${qs}`}
              scroll={false}
              aria-current={active ? "true" : undefined}
              className={cx(
                "rounded-full px-4 py-2 text-center text-[13px] font-semibold whitespace-nowrap transition-colors",
                active ? "bg-surface text-ink shadow-card" : "text-ink-3 hover:text-ink",
              )}
            >
              {RANGE_LABELS[k]}
            </Link>
          );
        })}
      </div>
    );
  }
  return (
    <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:inline-flex lg:gap-0 lg:rounded-xl lg:border lg:border-line lg:bg-surface lg:p-1 lg:px-1 lg:pb-1">
      {keys.map((k) => {
        const qs = new URLSearchParams({ ...extra, range: k }).toString();
        const active = current === k;
        return (
          <Link
            key={k}
            href={`${basePath}?${qs}`}
            scroll={false}
            className={cx(
              "shrink-0 rounded-full border px-3.5 py-1.5 text-[13px] font-medium whitespace-nowrap transition-colors lg:rounded-lg lg:border-0 lg:px-3 lg:py-1.5",
              active ? "border-ink bg-ink text-bg lg:bg-surface-3 lg:text-ink" : "border-line bg-surface text-ink-2 hover:text-ink lg:bg-transparent",
            )}
          >
            {RANGE_LABELS[k]}
          </Link>
        );
      })}
    </div>
  );
}
