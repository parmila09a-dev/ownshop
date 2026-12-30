import type { ReactNode } from "react";
import { Badge, cx } from "@/components/ui";
import type { PlanState } from "@/lib/plans";

export const TZ = "Asia/Kolkata";
export const rupees = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;

export function StatusBadge({ plan }: { plan: PlanState }) {
  if (plan.status === "suspended") return <Badge tone="bad">On hold</Badge>;
  if (plan.status === "active") return <Badge tone="good">Paid</Badge>;
  if (plan.status === "trial") return <Badge tone="brand">Trial</Badge>;
  return <Badge tone="warn">Expired</Badge>;
}

export function PageTitle({ title, sub, action }: { title: string; sub?: ReactNode; action?: ReactNode }) {
  return (
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight lg:text-[32px]">{title}</h1>
        {sub && <p className="text-[13px] text-ink-3">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

export function Stat({ label, value, sub, tone }: { label: string; value: string; sub?: ReactNode; tone?: "good" | "bad" | "warn" | "brand" }) {
  return (
    <div className="rounded-2xl border border-line bg-surface p-4 shadow-card">
      <div className="text-[13px] font-medium text-ink-3">{label}</div>
      <div
        className={cx(
          "font-display mt-0.5 truncate text-[30px] leading-tight font-semibold",
          tone === "good" && "text-good",
          tone === "bad" && "text-bad",
          tone === "warn" && "text-warn",
          tone === "brand" && "text-brand",
        )}
      >
        {value}
      </div>
      {sub && <div className="truncate text-[12px] text-ink-3">{sub}</div>}
    </div>
  );
}

export function Panel({ title, sub, action, children, className }: { title: string; sub?: string; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("min-w-0 overflow-hidden rounded-2xl border border-line bg-surface shadow-card", className)}>
      <div className="flex items-start justify-between gap-3 border-b border-line px-4 py-3 lg:px-5">
        <div className="min-w-0">
          <h2 className="text-[15px] font-semibold">{title}</h2>
          {sub && <p className="text-[12px] text-ink-3">{sub}</p>}
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}
