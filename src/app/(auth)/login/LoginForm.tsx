"use client";

import Link from "next/link";
import { LogIn, Store } from "lucide-react";
import { useFormAction } from "@/components/useFormAction";
import { login } from "@/actions/auth";
import { Field, FormError } from "@/components/ui";
import { IconInput, PasswordInput } from "@/components/auth/AuthInputs";

export function LoginForm({ next }: { next?: string }) {
  const { state, pending, form } = useFormAction(login);
  return (
    <form {...form} className="mt-4 space-y-3.5">
      {next && <input suppressHydrationWarning type="hidden" name="next" value={next} />}
      <FormError message={state.error} />
      <Field label="Shop ID" error={state.fieldErrors?.loginId}>
        <IconInput
          icon={<Store />}
          name="loginId"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          placeholder="e.g. pooja.collection"
          required
          autoFocus
        />
      </Field>
      <Field label="Password" error={state.fieldErrors?.password}>
        <PasswordInput name="password" autoComplete="current-password" placeholder="Enter your password" required />
      </Field>
      <div className="-mt-1.5 text-right">
        <Link href="/forgot" className="text-[12px] font-medium text-brand hover:underline">
          Forgot Shop ID or password?
        </Link>
      </div>
      <button
        suppressHydrationWarning
        type="submit"
        disabled={pending}
        className="clay-btn-primary flex h-10.5 w-full items-center justify-center gap-2 text-[14.5px] font-semibold disabled:pointer-events-none disabled:opacity-60"
      >
        <LogIn className="size-4" />
        {pending ? "Signing in…" : "Log into Shop"}
      </button>
    </form>
  );
}

