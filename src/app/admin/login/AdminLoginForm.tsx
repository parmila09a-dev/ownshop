"use client";

import { adminLogin } from "@/actions/admin";
import { Button, Field, FormError, Input } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";

export function AdminLoginForm() {
  const { state, pending, form, fe } = useFormAction(adminLogin);
  return (
    <form {...form} className="mt-6 space-y-4">
      <FormError message={state.error} />
      <Field label="Email" error={fe.email}>
        <Input name="email" type="email" autoComplete="username" required autoFocus />
      </Field>
      <Field label="Password" error={fe.password}>
        <Input name="password" type="password" autoComplete="current-password" required />
      </Field>
      <Button type="submit" size="lg" className="w-full" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
