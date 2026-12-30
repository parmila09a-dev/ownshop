"use client";

import { Phone, Store, User, UserPlus } from "lucide-react";
import { useFormAction } from "@/components/useFormAction";
import { signup } from "@/actions/auth";
import { Field, FormError } from "@/components/ui";
import { ShopIdInput } from "@/components/ShopIdInput";
import { IconInput, PasswordInput } from "@/components/auth/AuthInputs";

export function SignupForm() {
  const { state, pending, form } = useFormAction(signup);
  const fe = state.fieldErrors ?? {};
  return (
    <form {...form} className="mt-3.5 space-y-3">
      <FormError message={state.error} />
      <div className="grid grid-cols-2 gap-2.5">
        <Field label="Your name" error={fe.name}>
          <IconInput icon={<User />} name="name" autoComplete="name" placeholder="Pooja Sharma" required autoFocus />
        </Field>
        <ShopIdInput label="Shop ID" icon={<Store />} error={fe.loginId} hideHint />
        <Field label="Mobile number" error={fe.phone}>
          <IconInput icon={<Phone />} name="phone" type="tel" inputMode="tel" autoComplete="tel" placeholder="98765 43210" required />
        </Field>
        <Field label="Password" error={fe.password}>
          <PasswordInput name="password" autoComplete="new-password" placeholder="Min. 8 chars" required minLength={8} />
        </Field>
      </div>
      <button
        suppressHydrationWarning
        type="submit"
        disabled={pending}
        className="clay-btn-primary flex h-10.5 w-full items-center justify-center gap-2 text-[14.5px] font-semibold disabled:pointer-events-none disabled:opacity-60"
      >
        <UserPlus className="size-4" />
        {pending ? "Creating account…" : "Create your shop"}
      </button>
    </form>
  );
}
