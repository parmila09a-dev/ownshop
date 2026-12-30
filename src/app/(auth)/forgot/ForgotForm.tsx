"use client";

import { useState } from "react";
import { confirmReset, requestReset } from "@/actions/reset";
import { useFormAction } from "@/components/useFormAction";
import { Phone } from "lucide-react";
import { Button, Field, FormError, Input } from "@/components/ui";
import { IconInput, PasswordInput } from "@/components/auth/AuthInputs";

export function ForgotForm() {
  const [phone, setPhone] = useState<string | null>(null);
  const ask = useFormAction(requestReset, { onSuccess: (s) => setPhone(s.message ?? null) });
  const confirm = useFormAction(confirmReset);

  if (!phone) {
    return (
      <form {...ask.form} className="mt-6 space-y-4">
        <FormError message={ask.state.error} />
        <Field label="Mobile number" error={ask.fe.phone}>
          <IconInput icon={<Phone />} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" required autoFocus />
        </Field>
        <Button type="submit" size="lg" className="h-[52px] w-full text-[16px] font-semibold" disabled={ask.pending}>
          {ask.pending ? "Sending…" : "Send code"}
        </Button>
      </form>
    );
  }

  return (
    <form {...confirm.form} className="mt-6 space-y-4">
      <p className="rounded-xl bg-brand-soft px-3 py-2.5 text-sm text-brand">
        If {phone} has an OwnShop account, a code is on its way. It works for 10 minutes.
      </p>
      <input suppressHydrationWarning type="hidden" name="phone" value={phone} />
      <FormError message={confirm.state.error} />
      <Field label="6-digit code" error={confirm.fe.code}>
        <Input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required autoFocus className="tabular h-12 text-xl tracking-[0.3em]" />
      </Field>
      <Field label="New password" error={confirm.fe.password} hint="At least 8 characters">
        <PasswordInput name="password" autoComplete="new-password" placeholder="New password" minLength={8} required />
      </Field>
      <Button type="submit" size="lg" className="h-[52px] w-full text-[16px] font-semibold" disabled={confirm.pending}>
        {confirm.pending ? "Saving…" : "Set new password"}
      </Button>
      <button suppressHydrationWarning type="button" onClick={() => setPhone(null)} className="w-full text-center text-[13px] font-medium text-brand">
        Use a different number or send again
      </button>
    </form>
  );
}
