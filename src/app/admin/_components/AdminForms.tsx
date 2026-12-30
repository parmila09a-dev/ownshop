"use client";

import { CheckCircle2 } from "lucide-react";
import { addAdmin, changeAdminPassword, setAdminActive } from "@/actions/admin";
import { Button, Field, FormError, Input } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";

function Ok({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <div className="flex items-center gap-2 rounded-xl bg-good-soft px-3 py-2 text-[13px] text-good">
      <CheckCircle2 className="size-4" /> {message}
    </div>
  );
}

export function AddAdminForm() {
  const { state, pending, form, fe } = useFormAction(addAdmin, { resetOnSuccess: true });
  return (
    <form {...form} className="space-y-3 p-4 lg:p-5">
      <FormError message={state.error} />
      {state.ok && <Ok message={state.message} />}
      <div className="grid gap-3 sm:grid-cols-3">
        <Field label="Name" error={fe.name}>
          <Input name="name" required />
        </Field>
        <Field label="Email" error={fe.email}>
          <Input name="email" type="email" autoComplete="off" required />
        </Field>
        <Field label="Password" error={fe.password} hint="10+ characters, letters and numbers">
          <Input name="password" type="password" autoComplete="new-password" required minLength={10} />
        </Field>
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Adding…" : "Add admin"}
      </Button>
    </form>
  );
}

export function ToggleAdmin({ id, active }: { id: string; active: boolean }) {
  const { state, pending, form } = useFormAction(setAdminActive);
  return (
    <form {...form} className="text-right">
      <input suppressHydrationWarning type="hidden" name="id" value={id} />
      <input suppressHydrationWarning type="hidden" name="active" value={active ? "no" : "yes"} />
      <Button type="submit" size="sm" variant={active ? "danger" : "secondary"} disabled={pending}>
        {active ? "Turn off" : "Turn on"}
      </Button>
      {state.error && <p className="mt-1 text-[12px] text-bad">{state.error}</p>}
    </form>
  );
}

export function PasswordForm() {
  const { state, pending, form, fe } = useFormAction(changeAdminPassword, { resetOnSuccess: true });
  return (
    <form {...form} className="space-y-3 p-4 lg:p-5">
      <FormError message={state.error} />
      {state.ok && <Ok message={state.message} />}
      <Field label="Current password" error={fe.current}>
        <Input name="current" type="password" autoComplete="current-password" required />
      </Field>
      <Field label="New password" error={fe.password} hint="10+ characters, letters and numbers">
        <Input name="password" type="password" autoComplete="new-password" required minLength={10} />
      </Field>
      <Field label="New password again" error={fe.confirm}>
        <Input name="confirm" type="password" autoComplete="new-password" required />
      </Field>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Change password"}
      </Button>
    </form>
  );
}
