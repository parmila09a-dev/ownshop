"use client";

import { useEffect, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { Plus, X } from "lucide-react";
import { createExpense, deleteExpense } from "@/actions/expenses";
import { Button, Field, FormError, Input, Select, cx } from "@/components/ui";
import { Sheet } from "@/components/Sheet";
import { useFormAction } from "@/components/useFormAction";
import { CORE_PAYMENT_METHODS, EXPENSE_CATEGORIES } from "@/lib/constants";
import { DecimalInput } from "@/components/DecimalInput";

export function AddExpense({
  today,
  defaultOpen,
  compact,
  heads = [...EXPENSE_CATEGORIES],
}: {
  today: string;
  defaultOpen?: boolean;
  compact?: boolean;
  /** Expense heads for this kind of shop, its own first. */
  heads?: string[];
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState<number | null>(null);
  // ?add=1 opens the sheet once: the phone button handles it on phones, the desktop button on desktops.
  useEffect(() => {
    if (!defaultOpen) return;
    const desktop = window.matchMedia("(min-width: 1024px)").matches;
    if (desktop === !!compact) return;
    const t = setTimeout(() => setOpen(true), 0);
    return () => clearTimeout(t);
  }, [defaultOpen, compact]);
  const [category, setCategory] = useState<string>(heads[0]);
  const close = () => {
    setOpen(false);
    if (defaultOpen) router.replace(pathname, { scroll: false });
  };
  const { state, pending, form, fe } = useFormAction(createExpense, {
    onSuccess: () => {
      setAmount(null);
      close();
    },
    resetOnSuccess: true,
  });

  return (
    <>
      {compact ? (
        <button suppressHydrationWarning onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-full text-brand" aria-label="Add expense">
          <Plus className="size-6" />
        </button>
      ) : (
        <Button onClick={() => setOpen(true)}>
          <Plus className="size-4" /> Add expense
        </Button>
      )}
      <Sheet open={open} onClose={close} title="Add expense">
        <form {...form} className="space-y-4">
          <FormError message={state.error} />
          <Field label="Amount (₹)" error={fe.amount}>
            <DecimalInput name="amount" value={amount} onValue={setAmount} places={2} required autoFocus className="h-14 text-2xl font-semibold" />
          </Field>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-ink-2">Category</span>
            <input suppressHydrationWarning type="hidden" name="category" value={category} />
            <div className="flex flex-wrap gap-2">
              {heads.map((c) => (
                <button suppressHydrationWarning
                  type="button"
                  key={c}
                  onClick={() => setCategory(c)}
                  className={cx(
                    "rounded-full border px-3 py-1.5 text-[13px] font-medium",
                    category === c ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Paid by" error={fe.method}>
              <Select name="method" defaultValue="CASH">
                {CORE_PAYMENT_METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Date" error={fe.date}>
              <Input name="date" type="date" defaultValue={today} max={today} />
            </Field>
          </div>
          <Field label="Note" error={fe.note}>
            <Input name="note" placeholder="Optional" />
          </Field>
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Saving…" : "Save expense"}
          </Button>
        </form>
      </Sheet>
    </>
  );
}

export function DeleteExpense({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <button suppressHydrationWarning
      disabled={pending}
      onClick={() => confirm("Delete this expense?") && start(async () => void (await deleteExpense(id)))}
      className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-surface-3 hover:text-bad"
      aria-label="Delete expense"
    >
      <X className="size-4" />
    </button>
  );
}
