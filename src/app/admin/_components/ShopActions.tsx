"use client";

import { useState } from "react";
import { CheckCircle2, Trash2 } from "lucide-react";
import { deleteShop, extendTrial, grantPlan, setSuspended } from "@/actions/admin";
import { ServicePicker } from "@/components/ServicePicker";
import { Button, Field, FormError, Input, cx } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { PLAN_MONTHS, quote, type ServiceKey } from "@/lib/plans";
import type { ActionState } from "@/lib/forms";

function Done({ state }: { state: ActionState }) {
  if (state.error) return <FormError message={state.error} />;
  if (state.ok && state.message)
    return (
      <div className="flex items-center gap-2 rounded-xl bg-good-soft px-3 py-2 text-[13px] text-good">
        <CheckCircle2 className="size-4" /> {state.message}
      </div>
    );
  return null;
}

function Box({ title, sub, children }: { title: string; sub: string; children: React.ReactNode }) {
  return (
    <section className="min-w-0 rounded-2xl border border-line bg-surface p-4 shadow-card lg:p-5">
      <h3 className="text-[15px] font-semibold">{title}</h3>
      <p className="mb-3 text-[12px] text-ink-3">{sub}</p>
      {children}
    </section>
  );
}

export function GrantPlan({ shopId, initial }: { shopId: string; initial: ServiceKey[] }) {
  const { state, pending, form, fe } = useFormAction(grantPlan);
  const [services, setServices] = useState<ServiceKey[]>(initial);
  const [months, setMonths] = useState(1);
  const q = quote(services, months);
  return (
    <Box title="Give a plan" sub="For cash / bank payments, or a free gift. Saved as an approved payment.">
      <form {...form} className="space-y-3">
        <input suppressHydrationWarning type="hidden" name="shopId" value={shopId} />
        <input suppressHydrationWarning type="hidden" name="months" value={months} />
        <ServicePicker value={services} onChange={setServices} />
        <div className="grid grid-cols-4 gap-2">
          {PLAN_MONTHS.map((m) => (
            <button suppressHydrationWarning
              key={m}
              type="button"
              aria-pressed={months === m}
              onClick={() => setMonths(m)}
              className={cx(
                "rounded-xl border px-2 py-2 text-[13px] font-medium",
                months === m ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface text-ink-2",
              )}
            >
              {m === 12 ? "1 year" : `${m} mo`}
            </button>
          ))}
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Amount received (₹)" error={fe.amount} hint={`Price list ₹${q.total.toLocaleString("en-IN")}. Write 0 for free.`}>
            <Input name="amount" type="number" inputMode="decimal" min={0} step="1" placeholder={String(q.total)} />
          </Field>
          <Field label="Note" error={fe.note}>
            <Input name="note" maxLength={200} placeholder="e.g. Paid cash at shop" />
          </Field>
        </div>
        <Done state={state} />
        <Button type="submit" disabled={pending || services.length === 0}>
          {pending ? "Saving…" : "Give plan"}
        </Button>
      </form>
    </Box>
  );
}

export function ExtendTrial({ shopId }: { shopId: string }) {
  const { state, pending, form, fe } = useFormAction(extendTrial);
  const [days, setDays] = useState("7");
  return (
    <Box title="Extend free trial" sub="Adds days from today, or from the current trial end if it is still running.">
      <form {...form} className="space-y-3">
        <input suppressHydrationWarning type="hidden" name="shopId" value={shopId} />
        <div className="flex flex-wrap items-center gap-2">
          {["7", "14", "30"].map((d) => (
            <button suppressHydrationWarning
              key={d}
              type="button"
              aria-pressed={days === d}
              onClick={() => setDays(d)}
              className={cx(
                "rounded-full border px-3.5 py-1.5 text-[13px] font-medium",
                days === d ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface text-ink-2",
              )}
            >
              {d} days
            </button>
          ))}
          <Input
            name="days"
            type="number"
            min={1}
            max={365}
            value={days}
            onChange={(e) => setDays(e.target.value)}
            className="h-9 w-24"
            aria-label="Days"
          />
        </div>
        {fe.days && <p className="text-[13px] text-bad">{fe.days}</p>}
        <Done state={state} />
        <Button type="submit" variant="secondary" disabled={pending}>
          {pending ? "Saving…" : `Extend by ${days || 0} days`}
        </Button>
      </form>
    </Box>
  );
}

export function HoldShop({ shopId, suspended, reason }: { shopId: string; suspended: boolean; reason: string | null }) {
  const { state, pending, form, fe } = useFormAction(setSuspended);
  return (
    <Box
      title={suspended ? "Shop is on hold" : "Put shop on hold"}
      sub={suspended ? `Reason: ${reason ?? "—"}. The owner cannot use any service.` : "Blocks every service for this shop (data is kept). Use for fraud or misuse."}
    >
      <form {...form} className="space-y-3">
        <input suppressHydrationWarning type="hidden" name="shopId" value={shopId} />
        <input suppressHydrationWarning type="hidden" name="suspend" value={suspended ? "no" : "yes"} />
        {!suspended && (
          <Field label="Reason (the owner sees this)" error={fe.reason}>
            <Input name="reason" maxLength={200} required placeholder="e.g. Payment reversed" />
          </Field>
        )}
        <Done state={state} />
        <Button type="submit" variant={suspended ? "primary" : "danger"} disabled={pending}>
          {pending ? "Saving…" : suspended ? "Open shop again" : "Put on hold"}
        </Button>
      </form>
    </Box>
  );
}

export function DeleteShop({ shopId, shopName }: { shopId: string; shopName: string }) {
  const { state, pending, form, fe } = useFormAction(deleteShop);
  const [open, setOpen] = useState(false);
  const [typed, setTyped] = useState("");
  const matches = typed.trim().toLowerCase() === shopName.trim().toLowerCase();
  return (
    <section className="min-w-0 rounded-2xl border border-bad/30 bg-bad-soft/40 p-4 lg:p-5">
      <h3 className="flex items-center gap-2 text-[15px] font-semibold text-bad">
        <Trash2 className="size-4" /> Delete shop
      </h3>
      <p className="mb-3 text-[12px] text-ink-2">
        Removes this shop for ever: bills, items, stock, customers, udhaar, expenses and its plan payments. This cannot be undone. The owner&apos;s login stays.
      </p>
      {!open ? (
        <Button suppressHydrationWarning type="button" variant="danger" onClick={() => setOpen(true)}>
          Delete this shop…
        </Button>
      ) : (
        <form {...form} className="space-y-3">
          <input suppressHydrationWarning type="hidden" name="shopId" value={shopId} />
          <Field label={`Type the shop name: ${shopName}`} error={fe.confirmName}>
            <Input name="confirmName" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} placeholder={shopName} required />
          </Field>
          <Field label="Your admin password" error={fe.password}>
            <Input name="password" type="password" autoComplete="current-password" required />
          </Field>
          <FormError message={state.error} />
          <div className="flex flex-wrap gap-2">
            <button
              suppressHydrationWarning
              type="submit"
              disabled={pending || !matches}
              className="inline-flex h-10 items-center gap-2 rounded-xl bg-bad px-4 text-sm font-semibold text-white disabled:opacity-40"
            >
              <Trash2 className="size-4" /> {pending ? "Deleting…" : "Delete for ever"}
            </button>
            <Button suppressHydrationWarning type="button" variant="ghost" onClick={() => { setOpen(false); setTyped(""); }}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </section>
  );
}
