"use client";

import { Check } from "lucide-react";
import { SERVICES, bundleDiscountPercent, quote, type ServiceKey } from "@/lib/plans";
import { cx } from "@/components/ui";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

/** Tick the services a shop wants; shows each price and the bundle saving. */
export function ServicePicker({
  value,
  onChange,
  name = "services",
}: {
  value: ServiceKey[];
  onChange: (v: ServiceKey[]) => void;
  name?: string;
}) {
  const q = quote(value, 1);
  const toggle = (k: ServiceKey) => onChange(value.includes(k) ? value.filter((v) => v !== k) : [...value, k]);
  return (
    <div className="space-y-2">
      {value.map((k) => (
        <input suppressHydrationWarning key={k} type="hidden" name={name} value={k} />
      ))}
      {SERVICES.map((s) => {
        const on = value.includes(s.key);
        return (
          <button suppressHydrationWarning
            key={s.key}
            type="button"
            aria-pressed={on}
            onClick={() => toggle(s.key)}
            className={cx(
              "flex w-full items-center gap-3 rounded-2xl border p-3.5 text-left transition-colors",
              on ? "border-brand bg-brand-soft" : "border-line bg-surface",
            )}
          >
            <span
              className={cx(
                "grid size-6 shrink-0 place-items-center rounded-md border",
                on ? "border-brand bg-brand text-brand-ink" : "border-line-strong bg-surface",
              )}
            >
              {on && <Check className="size-4" />}
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[15px] font-semibold">{s.name}</span>
              <span className="block text-[13px] text-ink-3">{s.about}</span>
            </span>
            <span className="shrink-0 text-right">
              <span className="tabular block text-[15px] font-semibold">{rupees(s.price)}</span>
              <span className="block text-[11px] text-ink-3">/month</span>
            </span>
          </button>
        );
      })}
      <div className="rounded-2xl bg-surface-2 p-3.5 text-[13px]">
        {value.length === 0 ? (
          <span className="text-bad">Pick at least one service.</span>
        ) : (
          <div className="flex items-center justify-between gap-3">
            <div className="text-ink-2">
              {value.length} {value.length === 1 ? "service" : "services"}
              {q.pct > 0 ? (
                <span className="ml-1.5 font-medium text-good">{q.pct}% off together, you save {rupees(q.saving)}</span>
              ) : (
                <span className="ml-1.5 text-ink-3">Take 2 or more to save {bundleDiscountPercent(2)}% or more</span>
              )}
            </div>
            <div className="shrink-0 text-right">
              {q.pct > 0 && <span className="tabular mr-1.5 text-ink-3 line-through">{rupees(q.list)}</span>}
              <span className="tabular text-[16px] font-semibold">{rupees(q.monthly)}</span>
              <span className="text-ink-3">/mo</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
