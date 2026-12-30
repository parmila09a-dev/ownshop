"use client";

import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, PackageMinus, PackagePlus } from "lucide-react";
import { adjustStock, setProductActive } from "@/actions/inventory";
import { Button, Field, FormError, Input, cx } from "@/components/ui";
import { Sheet } from "@/components/Sheet";
import { useFormAction } from "@/components/useFormAction";

// Reducing stock asks why: damaged and expired goods count as a loss in profit.
const REASONS = [
  { type: "DAMAGED", label: "Damaged" },
  { type: "EXPIRED", label: "Expired" },
  { type: "ADJUSTMENT_OUT", label: "Count was wrong" },
  { type: "ADJUSTMENT_OUT", label: "Used or given away" },
] as const;

export function StockActions({ productId, unit, isActive }: { productId: string; unit: string; isActive: boolean }) {
  const [mode, setMode] = useState<"in" | "out" | null>(null);
  const [reason, setReason] = useState(0);
  const [pending, start] = useTransition();
  const { state, pending: saving, form, fe } = useFormAction(adjustStock, { onSuccess: () => setMode(null) });
  const type = mode === "in" ? "ADJUSTMENT_IN" : REASONS[reason].type;
  const note = mode === "out" ? REASONS[reason].label : undefined;

  return (
    <>
      <div className="grid grid-cols-2 gap-2 lg:flex lg:flex-wrap">
        <button suppressHydrationWarning
          onClick={() => setMode("in")}
          className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface py-3.5 text-[15px] font-semibold text-good shadow-card hover:border-line-strong lg:px-5 lg:py-2.5 lg:text-sm"
        >
          <PackagePlus className="size-5" /> Add stock
        </button>
        <button suppressHydrationWarning
          onClick={() => setMode("out")}
          className="flex items-center justify-center gap-2 rounded-2xl border border-line bg-surface py-3.5 text-[15px] font-semibold text-ink shadow-card hover:border-line-strong lg:px-5 lg:py-2.5 lg:text-sm"
        >
          <PackageMinus className="size-5" /> Reduce stock
        </button>
        <button suppressHydrationWarning
          disabled={pending}
          onClick={() => start(() => setProductActive(productId, !isActive))}
          className="col-span-2 flex items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm text-ink-3 hover:text-ink lg:ml-auto"
        >
          {isActive ? <Archive className="size-4" /> : <ArchiveRestore className="size-4" />}
          {isActive ? "Hide this item" : "Show this item again"}
        </button>
      </div>
      <Sheet open={!!mode} onClose={() => setMode(null)} title={mode === "in" ? "Add stock" : "Reduce stock"}>
        {mode && (
          <form {...form} className="space-y-4">
            <p className="text-sm text-ink-3">
              {mode === "in" ? "For stock you found or a count that was wrong. Bought new stock? Use Stock in instead." : "Why is stock going down?"}
            </p>
            <input suppressHydrationWarning type="hidden" name="productId" value={productId} />
            <input suppressHydrationWarning type="hidden" name="type" value={type} />
            {mode === "out" && (
              <div className="grid grid-cols-2 gap-2">
                {REASONS.map((r, i) => (
                  <button suppressHydrationWarning
                    type="button"
                    key={r.label}
                    aria-pressed={reason === i}
                    onClick={() => setReason(i)}
                    className={cx(
                      "rounded-xl border-2 px-3 py-2.5 text-sm font-medium",
                      reason === i ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2",
                    )}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            )}
            <FormError message={state.error} />
            <Field label={`Quantity (${unit})`} error={fe.quantity}>
              <Input name="quantity" inputMode="decimal" pattern="[0-9]*[.]?[0-9]{0,3}" required autoFocus className="h-12 text-lg font-semibold" />
            </Field>
            {mode === "in" ? (
              <Field label="Note" error={fe.note}>
                <Input name="note" placeholder="Optional" />
              </Field>
            ) : (
              <input suppressHydrationWarning type="hidden" name="note" value={note} />
            )}
            <Button type="submit" size="lg" className="w-full" disabled={saving}>
              {saving ? "Saving…" : mode === "in" ? "Add to stock" : "Reduce stock"}
            </Button>
          </form>
        )}
      </Sheet>
    </>
  );
}
