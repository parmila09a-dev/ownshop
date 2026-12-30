import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cx } from "./ui";

/** Change vs previous period, with an arrow so meaning never rests on color. */
export function Delta({ now, prev, invert = false }: { now: number; prev: number; invert?: boolean }) {
  if (!Number.isFinite(prev) || Math.abs(prev) < 0.005) return null;
  const pct = ((now - prev) / Math.abs(prev)) * 100;
  if (!Number.isFinite(pct)) return null;
  const up = pct >= 0;
  const good = invert ? !up : up;
  const Icon = up ? ArrowUpRight : ArrowDownRight;
  return (
    <span className={cx("inline-flex items-center gap-0.5 text-[12px] font-medium", good ? "text-good" : "text-bad")}>
      <Icon className="size-3.5" />
      {Math.abs(pct) >= 1000 ? ">999" : Math.abs(pct).toFixed(0)}%
    </span>
  );
}

export function StatTile({
  label,
  value,
  sub,
  delta,
  href,
  icon,
  tone,
}: {
  label: string;
  value: ReactNode;
  sub?: ReactNode;
  delta?: ReactNode;
  href?: string;
  icon?: ReactNode;
  tone?: "good" | "bad";
}) {
  const body = (
    <>
      <div className="flex items-center gap-2 text-[13px] text-ink-3">
        {icon}
        <span className="truncate">{label}</span>
      </div>
      <div className={cx("tabular mt-1.5 truncate text-xl font-semibold tracking-tight lg:text-2xl", tone === "bad" && "text-bad", tone === "good" && "text-good")}>
        {value}
      </div>
      <div className="mt-1 flex min-h-4 items-center gap-2 text-[12px] text-ink-3">
        {delta}
        {sub && <span className="truncate">{sub}</span>}
      </div>
    </>
  );
  const cls = "block rounded-2xl border border-line bg-surface p-3.5 shadow-card lg:p-5";
  return href ? (
    <Link href={href} className={cx(cls, "transition-colors hover:border-line-strong")}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}
