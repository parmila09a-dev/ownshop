"use client";

import { useState, type ReactNode } from "react";
import { CheckCircle2, Smartphone } from "lucide-react";
import { requestPlan, setServices } from "@/actions/plan";
import { ServicePicker } from "@/components/ServicePicker";
import { Button, Card, Field, FormError, Input, cx } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { PLAN_MONTHS, quote, type ServiceKey } from "@/lib/plans";
import { upiLink } from "@/lib/upi";

const rupees = (n: number) => `₹${n.toLocaleString("en-IN")}`;

export function PlanForm({
  initial,
  canEdit,
  pay,
  qr,
  shopName,
}: {
  initial: ServiceKey[];
  canEdit: boolean;
  pay: { upiId: string | null; name: string; phone: string | null };
  /** Server-drawn QR of the platform UPI ID. */
  qr: ReactNode;
  shopName: string;
}) {
  const [services, setSel] = useState<ServiceKey[]>(initial);
  const [months, setMonths] = useState<number>(1);
  const save = useFormAction(setServices);
  const req = useFormAction(requestPlan, { resetOnSuccess: true });
  const q = quote(services, months);
  const changed = services.slice().sort().join() !== initial.slice().sort().join();

  return (
    <div className="space-y-4 lg:grid lg:grid-cols-2 lg:items-start lg:gap-4 lg:space-y-0">
      <Card className="space-y-4 p-4 lg:p-6">
        <div>
          <h2 className="font-semibold">Your services</h2>
          <p className="text-[13px] text-ink-3">Only the services you pick show in your app. Change them any time.</p>
        </div>
        <ServicePicker value={services} onChange={setSel} name="_view" />
        {canEdit && (
          <form {...save.form} className="space-y-2">
            {services.map((s) => (
              <input suppressHydrationWarning key={s} type="hidden" name="services" value={s} />
            ))}
            <FormError message={save.state.error} />
            {save.state.ok && !changed && (
              <div className="flex items-center gap-2 rounded-xl bg-good-soft px-3 py-2.5 text-sm text-good">
                <CheckCircle2 className="size-4" /> {save.state.message}
              </div>
            )}
            <Button type="submit" variant="secondary" className="w-full" disabled={save.pending || !changed || services.length === 0}>
              {save.pending ? "Saving…" : "Save services"}
            </Button>
          </form>
        )}
      </Card>

      <Card className="space-y-4 p-4 lg:p-6">
        <div>
          <h2 className="font-semibold">Pay for your plan</h2>
          <p className="text-[13px] text-ink-3">Longer plans need fewer payments. Your plan starts the day we confirm the payment.</p>
        </div>
        <div className="grid grid-cols-4 gap-2" role="radiogroup" aria-label="Plan length">
          {PLAN_MONTHS.map((m) => (
            <button suppressHydrationWarning
              key={m}
              type="button"
              role="radio"
              aria-checked={months === m}
              onClick={() => setMonths(m)}
              className={cx(
                "rounded-xl border px-2 py-2.5 text-center text-sm font-medium",
                months === m ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface text-ink-2",
              )}
            >
              {m === 12 ? "1 year" : `${m} ${m === 1 ? "month" : "months"}`}
            </button>
          ))}
        </div>

        <div className="rounded-2xl border border-line p-4">
          <div className="flex items-baseline justify-between text-[13px] text-ink-2">
            <span>
              {rupees(q.monthly)} × {months} {months === 1 ? "month" : "months"}
            </span>
            {q.pct > 0 && <span className="font-medium text-good">{q.pct}% bundle off</span>}
          </div>
          <div className="mt-1 flex items-baseline justify-between">
            <span className="text-[15px] font-semibold">To pay</span>
            <span className="font-display tabular text-[32px] leading-none font-semibold">{rupees(q.total)}</span>
          </div>
        </div>

        {!pay.upiId ? (
          <p className="rounded-xl bg-warn-soft px-3 py-2.5 text-[13px] text-warn">
            Online payment is not set up yet. {pay.phone ? `Call ${pay.phone} to start your plan.` : "Contact OwnShop to start your plan."}
          </p>
        ) : services.length === 0 ? null : (
          <>
            <div className="flex items-center gap-4 rounded-2xl bg-surface-2 p-4">
              <div className="w-28 shrink-0 rounded-lg bg-white p-2">{qr}</div>
              <div className="min-w-0 text-[13px] text-ink-2">
                <div className="font-medium text-ink">Scan with any UPI app</div>
                <div className="mt-0.5 break-all">{pay.upiId}</div>
                <div className="mt-1">
                  Pay <b className="text-ink">{rupees(q.total)}</b> to {pay.name}
                </div>
              </div>
            </div>
            <a
              href={upiLink({ upiId: pay.upiId, name: pay.name, amount: q.total, note: `OwnShop ${shopName}` })}
              className="flex h-12 items-center justify-center gap-2 rounded-xl border border-brand/40 text-[15px] font-semibold text-brand lg:hidden"
            >
              <Smartphone className="size-4" /> Pay {rupees(q.total)} in UPI app
            </a>
          </>
        )}

        {canEdit && (
          <form {...req.form} className="space-y-3">
            {services.map((s) => (
              <input suppressHydrationWarning key={s} type="hidden" name="services" value={s} />
            ))}
            <input suppressHydrationWarning type="hidden" name="months" value={months} />
            <FormError message={req.state.error} />
            {req.state.ok && (
              <div className="flex items-center gap-2 rounded-xl bg-good-soft px-3 py-2.5 text-sm text-good">
                <CheckCircle2 className="size-4 shrink-0" /> {req.state.message}
              </div>
            )}
            <Field label="UPI reference / UTR number" error={req.fe.reference} hint="Shown in your UPI app after paying (12 digits)">
              <Input name="reference" inputMode="text" autoComplete="off" placeholder="e.g. 431234567890" required />
            </Field>
            <Button type="submit" size="lg" className="w-full" disabled={req.pending || services.length === 0}>
              {req.pending ? "Sending…" : `I have paid ${rupees(q.total)}`}
            </Button>
          </form>
        )}
        {!canEdit && <p className="text-[13px] text-ink-3">Ask the shop owner to change the plan.</p>}
      </Card>
    </div>
  );
}
