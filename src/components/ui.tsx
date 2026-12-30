import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { AlertTriangle, CheckCircle2, Clock3 } from "lucide-react";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

// ───────── Buttons ─────────

type Variant = "primary" | "secondary" | "ghost" | "danger";
type Size = "sm" | "md" | "lg";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-brand-ink hover:bg-brand-hover shadow-card",
  secondary: "bg-surface text-ink border border-line hover:bg-surface-2 shadow-card",
  ghost: "text-ink-2 hover:bg-surface-3 hover:text-ink",
  danger: "bg-surface text-bad border border-line hover:bg-bad-soft",
};
const sizes: Record<Size, string> = {
  sm: "h-8 px-3 text-[13px] gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-5 text-base gap-2 rounded-xl",
};

export function buttonClass(variant: Variant = "primary", size: Size = "md", extra?: string) {
  return cx(
    "inline-flex items-center justify-center font-medium whitespace-nowrap transition-colors select-none",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand disabled:opacity-50 disabled:pointer-events-none",
    variants[variant],
    sizes[size],
    extra,
  );
}

export function Button({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<"button"> & { variant?: Variant; size?: Size }) {
  return <button suppressHydrationWarning className={buttonClass(variant, size, className)} {...props} />;
}

export function LinkButton({
  variant = "primary",
  size = "md",
  className,
  ...props
}: ComponentProps<typeof Link> & { variant?: Variant; size?: Size }) {
  return <Link className={buttonClass(variant, size, className)} {...props} />;
}

// ───────── Surfaces ─────────

export function Card({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div className={cx("rounded-2xl border border-line bg-surface shadow-card", className)} {...props}>
      {children}
    </div>
  );
}

export function CardHeader({ title, action, sub }: { title: ReactNode; action?: ReactNode; sub?: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3 px-4 pt-4 pb-2 lg:px-5">
      <div className="min-w-0">
        <h2 className="text-[15px] font-semibold text-ink">{title}</h2>
        {sub && <p className="mt-0.5 text-[13px] text-ink-3">{sub}</p>}
      </div>
      {action}
    </div>
  );
}

// ───────── Form fields ─────────

export function Field({
  label,
  error,
  hint,
  children,
  className,
}: {
  label?: ReactNode;
  error?: string;
  hint?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={cx("block", className)}>
      {label && <span className="mb-1.5 block text-[13px] font-medium text-ink-2">{label}</span>}
      {children}
      {error ? (
        <span className="mt-1 block text-[12px] text-bad">{error}</span>
      ) : hint ? (
        <span className="mt-1 block text-[12px] text-ink-3">{hint}</span>
      ) : null}
    </label>
  );
}

export const inputClass =
  "w-full h-11 lg:h-10 rounded-xl border border-line bg-surface px-3 text-[15px] lg:text-sm text-ink placeholder:text-ink-3 " +
  "focus:outline-none focus:border-brand focus:ring-2 focus:ring-brand/20 disabled:bg-surface-2 aria-invalid:border-bad";

export function Input({ className, ...props }: ComponentProps<"input">) {
  return <input suppressHydrationWarning className={cx(inputClass, className)} {...props} />;
}

export function Select({ className, children, ...props }: ComponentProps<"select">) {
  return (
    <select suppressHydrationWarning className={cx(inputClass, "pr-8 appearance-none bg-no-repeat", className)} style={{ backgroundImage: CHEVRON, backgroundPosition: "right 10px center" }} {...props}>
      {children}
    </select>
  );
}

const CHEVRON =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' fill='none' stroke='%235f6b66' stroke-width='2' viewBox='0 0 24 24'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")";

export function Textarea({ className, ...props }: ComponentProps<"textarea">) {
  return <textarea suppressHydrationWarning className={cx(inputClass, "h-auto min-h-20 py-2.5", className)} {...props} />;
}

export function FormError({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div role="alert" className="flex items-start gap-2 rounded-xl bg-bad-soft px-3 py-2.5 text-sm text-bad">
      <AlertTriangle className="mt-0.5 size-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}

// ───────── Status & money ─────────

export function StatusBadge({ status }: { status: "PAID" | "PARTIAL" | "UNPAID" }) {
  const map = {
    PAID: { cls: "bg-good-soft text-good", icon: CheckCircle2, label: "Paid" },
    PARTIAL: { cls: "bg-warn-soft text-warn", icon: Clock3, label: "Partly paid" },
    UNPAID: { cls: "bg-bad-soft text-bad", icon: AlertTriangle, label: "Unpaid" },
  }[status];
  const Icon = map.icon;
  return (
    <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium", map.cls)}>
      <Icon className="size-3.5" />
      {map.label}
    </span>
  );
}

export function Badge({ tone = "neutral", children }: { tone?: "neutral" | "good" | "bad" | "warn" | "brand"; children: ReactNode }) {
  const cls = {
    neutral: "bg-surface-3 text-ink-2",
    good: "bg-good-soft text-good",
    bad: "bg-bad-soft text-bad",
    warn: "bg-warn-soft text-warn",
    brand: "bg-brand-soft text-brand",
  }[tone];
  return <span className={cx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[12px] font-medium", cls)}>{children}</span>;
}

// ───────── Empty state ─────────

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon?: ReactNode;
  title: string;
  body?: ReactNode;
  action?: ReactNode;
}) {
  // Plain words and the next step. The icon is accepted for older callers but not drawn:
  // a big icon in a tinted box is filler.
  void icon;
  return (
    <div className="px-4 py-7 lg:px-5">
      <h3 className="text-[15px] font-semibold">{title}</h3>
      {body && <p className="mt-1 max-w-md text-sm text-ink-2">{body}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

/** Label/value row used in summaries. */
export function Row({ label, value, strong, className }: { label: ReactNode; value: ReactNode; strong?: boolean; className?: string }) {
  return (
    <div className={cx("flex items-baseline justify-between gap-4 py-1.5 text-sm", strong && "font-semibold text-[15px]", className)}>
      <span className={strong ? "text-ink" : "text-ink-2"}>{label}</span>
      <span className="tabular text-right">{value}</span>
    </div>
  );
}

// ───────── Figures strip ─────────

type Figure = {
  label: ReactNode;
  value: ReactNode;
  sub?: ReactNode;
  tone?: "bad" | "warn" | "good";
  href?: string;
  /** Only on large screens (phones show fewer figures). */
  wide?: boolean;
};

/**
 * A row of key numbers in one ruled strip (like the top of a ledger page),
 * instead of separate floating cards.
 */
export function Figures({ items, className }: { items: Figure[]; className?: string }) {
  return (
    <dl className={cx("flex divide-x divide-line overflow-hidden rounded-2xl border border-line bg-surface", className)}>
      {items.map((f, i) => {
        const body = (
          <>
            <dt className="text-[12px] leading-snug text-ink-3 lg:text-[13px]">{f.label}</dt>
            <dd
              className={cx(
                "tabular mt-0.5 truncate text-[17px] leading-tight font-semibold lg:text-[22px]",
                f.tone === "bad" && "text-bad",
                f.tone === "warn" && "text-warn",
                f.tone === "good" && "text-good",
              )}
            >
              {f.value}
            </dd>
            {f.sub && <dd className="mt-0.5 text-[11px] leading-snug text-ink-3 lg:text-[12px]">{f.sub}</dd>}
          </>
        );
        const cls = cx("min-w-0 flex-1 px-3.5 py-3 lg:px-5 lg:py-4", f.wide && "hidden lg:block");
        return f.href ? (
          <Link key={i} href={f.href} className={cx(cls, "transition-colors hover:bg-surface-2")}>
            {body}
          </Link>
        ) : (
          <div key={i} className={cls}>
            {body}
          </div>
        );
      })}
    </dl>
  );
}
