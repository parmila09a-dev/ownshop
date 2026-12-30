"use client";

import { useState } from "react";
import { AtSign, CheckCircle2 } from "lucide-react";
import { changeLoginId } from "@/actions/auth";
import { Button, Card, Field, FormError, Input } from "@/components/ui";
import { ShopIdInput } from "@/components/ShopIdInput";
import { useFormAction } from "@/components/useFormAction";

/** Shows the Shop ID used to log in, with a small form to change it. */
export function ShopIdCard({ loginId }: { loginId: string }) {
  const [editing, setEditing] = useState(false);
  const { state, pending, form, fe } = useFormAction(changeLoginId, { onSuccess: () => setEditing(false) });
  return (
    <Card className="mx-auto max-w-3xl p-4 lg:mx-0 lg:p-6">
      <div className="flex items-center gap-3">
        <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
          <AtSign className="size-5" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-[13px] text-ink-3">Your Shop ID (use it to log in)</div>
          <div className="truncate text-[17px] font-semibold">{loginId}</div>
        </div>
        {!editing && (
          <Button suppressHydrationWarning type="button" variant="secondary" size="sm" onClick={() => setEditing(true)}>
            Change
          </Button>
        )}
      </div>
      {state.ok && state.message && !editing && (
        <div className="mt-3 flex items-center gap-2 rounded-xl bg-good-soft px-3 py-2.5 text-sm text-good">
          <CheckCircle2 className="size-4 shrink-0" /> {state.message}
        </div>
      )}
      {editing && (
        <form {...form} className="mt-4 space-y-3 border-t border-line pt-4">
          <FormError message={state.error} />
          <ShopIdInput label="New Shop ID" defaultValue={loginId} current={loginId} error={fe.loginId} autoFocus />
          <Field label="Your password" error={fe.password}>
            <Input suppressHydrationWarning name="password" type="password" autoComplete="current-password" required />
          </Field>
          <div className="flex gap-2">
            <Button suppressHydrationWarning type="submit" disabled={pending}>
              {pending ? "Saving…" : "Save Shop ID"}
            </Button>
            <Button suppressHydrationWarning type="button" variant="ghost" onClick={() => setEditing(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </Card>
  );
}
