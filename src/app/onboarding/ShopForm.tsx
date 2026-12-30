"use client";

import { useState } from "react";
import { createShop } from "@/actions/shop";
import { Button, Field, FormError, Input, cx } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { BUSINESS_TYPES, profileFor, profileSummary } from "@/lib/business";
import { ServicePicker } from "@/components/ServicePicker";
import { TRIAL_DAYS, type ServiceKey } from "@/lib/plans";

/** First-run setup: just the shop name and kind of business. The rest lives in Settings. */
export function ShopForm() {
  const { state, pending, form, fe } = useFormAction(createShop);
  const [type, setType] = useState("");
  const [services, setServices] = useState<ServiceKey[]>(["bills", "items", "udhaar", "expenses"]);
  return (
    <form {...form} className="mt-8 space-y-6">
      <FormError message={state.error} />
      <Field label="Shop name" error={fe.name} hint="Printed at the top of every bill">
        <Input name="name" required autoFocus placeholder="e.g. Pooja Ladies Collection" className="h-12 text-[17px]" />
      </Field>
      <fieldset>
        <legend className="mb-2 text-[13px] font-medium text-ink-2">What do you sell?</legend>
        <input suppressHydrationWarning type="hidden" name="businessType" value={type} />
        <div className="flex flex-wrap gap-2">
          {BUSINESS_TYPES.map((t) => (
            <button suppressHydrationWarning
              type="button"
              key={t}
              aria-pressed={type === t}
              onClick={() => {
                const next = type === t ? "" : t;
                setType(next);
                setServices([...profileFor(next || null).services]);
              }}
              className={cx(
                "rounded-full border px-3.5 py-2 text-sm font-medium transition-colors",
                type === t ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface text-ink-2",
              )}
            >
              {t}
            </button>
          ))}
        </div>
        {type && (
          <div className="mt-3 rounded-xl border border-line bg-surface p-3.5 text-[13px]">
            <div className="font-semibold text-ink">OwnShop will set up your app for {type.toLowerCase()}</div>
            <ul className="mt-1.5 space-y-0.5 text-ink-2">
              {profileSummary(type).map((l) => (
                <li key={l}>{l}</li>
              ))}
            </ul>
            <div className="mt-1.5 text-ink-3">You can change any of this later.</div>
          </div>
        )}
      </fieldset>
      <fieldset>
        <legend className="mb-1 text-[13px] font-medium text-ink-2">Which services do you want?</legend>
        <p className="mb-3 text-[13px] text-ink-3">
          <b className="text-good">First {TRIAL_DAYS} days free</b> for all of them. Pay only for what you keep. Change any time in Plan &amp; services.
        </p>
        <ServicePicker value={services} onChange={setServices} />
        {fe.services && <p className="mt-1 text-[13px] text-bad">{fe.services}</p>}
      </fieldset>
      <Button type="submit" size="lg" className="w-full" disabled={pending || services.length === 0}>
        {pending ? "Setting up…" : `Start ${TRIAL_DAYS}-day free trial`}
      </Button>
      <p className="text-center text-[13px] text-ink-3">You can add your address, phone, GSTIN and UPI ID later in Settings.</p>
    </form>
  );
}
