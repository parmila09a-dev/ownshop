"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { recordPayment } from "@/actions/parties";
import { Button, Field, FormError, Input, cx } from "@/components/ui";
import { Sheet } from "@/components/Sheet";
import { useFormAction } from "@/components/useFormAction";
import { CORE_PAYMENT_METHODS } from "@/lib/constants";
import { DecimalInput } from "@/components/DecimalInput";
import { formatMoney } from "@/lib/money";
import { PARTY, type PartyKind } from "./config";

export function PaymentButton({
  kind,
  partyId,
  balance,
  today,
  defaultOpen,
  className,
}: {
  kind: PartyKind;
  partyId: string;
  balance: number;
  today: string;
  defaultOpen?: boolean;
  className?: string;
}) {
  const cfg = PARTY[kind];
  const router = useRouter();
  const [open, setOpen] = useState(!!defaultOpen);
  const [method, setMethod] = useState("CASH");
  const [amount, setAmount] = useState<number | null>(balance > 0 ? balance : null);
  const [more, setMore] = useState(false);
  const close = () => {
    setOpen(false);
    if (defaultOpen) router.replace(`${cfg.base}/${partyId}`, { scroll: false });
  };
  const { state, pending, form, fe } = useFormAction(recordPayment.bind(null, kind), { onSuccess: close });

  return (
    <>
      <Button onClick={() => setOpen(true)} className={className}>
        {cfg.payVerb}
      </Button>
      <Sheet open={open} onClose={close} title={cfg.payVerb}>
        <form {...form} className="space-y-4">
          <input suppressHydrationWarning type="hidden" name="partyId" value={partyId} />
          <input suppressHydrationWarning type="hidden" name="method" value={method} />
          {balance > 0.005 && (
            <p className="text-sm text-ink-2">
              Outstanding: <span className="tabular font-semibold text-bad">{formatMoney(balance)}</span>
            </p>
          )}
          <FormError message={state.error} />
          <Field label="Amount (₹)" error={fe.amount}>
            <DecimalInput
              name="amount"
              value={amount}
              onValue={setAmount}
              places={2}
              required
              className="h-14 text-2xl font-semibold"
            />
          </Field>
          <div>
            <span className="mb-1.5 block text-[13px] font-medium text-ink-2">Paid by</span>
            <div className="grid grid-cols-3 gap-2">
              {CORE_PAYMENT_METHODS.map((m) => (
                <button suppressHydrationWarning
                  type="button"
                  key={m.value}
                  onClick={() => setMethod(m.value)}
                  className={cx(
                    "h-12 rounded-xl border-2 text-[15px] font-semibold",
                    method === m.value ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2",
                  )}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>
          <div className={more ? "space-y-4" : "hidden"}>
            <div className="grid grid-cols-2 gap-3">
              <Field label="Date" error={fe.date}>
                <Input type="date" name="date" defaultValue={today} max={today} />
              </Field>
              <Field label="Reference" error={fe.reference}>
                <Input name="reference" placeholder="UPI ref. no." />
              </Field>
            </div>
            <Field label="Note" error={fe.note}>
              <Input name="note" placeholder="Optional" />
            </Field>
          </div>
          {!more && (
            <button suppressHydrationWarning type="button" onClick={() => setMore(true)} className="text-[13px] font-medium text-brand">
              Change date or add a note
            </button>
          )}
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? "Saving…" : `Save payment`}
          </Button>
          <p className="text-center text-[12px] text-ink-3">It is applied to the oldest unpaid {cfg.docs} first.</p>
        </form>
      </Sheet>
    </>
  );
}
