"use client";

import { adminSetup } from "@/actions/admin";
import { Button, Field, FormError, Input } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";

export function SetupForm() {
  const { state, pending, form, fe } = useFormAction(adminSetup);
  return (
    <form {...form} className="mt-6 space-y-4">
      <FormError message={state.error} />
      <Field label="Your name" error={fe.name}>
        <Input name="name" autoComplete="name" required autoFocus />
      </Field>
      <Field label="Email" error={fe.email} hint="You will log in with this">
        <Input name="email" type="email" autoComplete="username" required />
      </Field>
      <Field label="Password" error={fe.password} hint="At least 10 characters, letters and numbers">
        <Input name="password" type="password" autoComplete="new-password" required minLength={10} />
      </Field>
      <Field label="Setup key" error={fe.setupKey} hint="ADMIN_SETUP_KEY from your .env file">
        <Input name="setupKey" type="password" autoComplete="off" required />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Creating…" : "Create admin account"}
      </Button>
    </form>
  );
}
