"use client";

import { useState } from "react";
import { saveParty } from "@/actions/parties";
import { Button, Card, Field, FormError, Input, Textarea } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { PARTY, type PartyKind } from "./config";

export type PartyValues = {
  id?: string;
  name?: string;
  phone?: string | null;
  email?: string | null;
  address?: string | null;
  gstin?: string | null;
  openingBalance?: number;
  creditLimit?: number | null;
  notes?: string | null;
};

export function PartyForm({ kind, initial = {} }: { kind: PartyKind; initial?: PartyValues }) {
  const cfg = PARTY[kind];
  const { state, pending, form, fe } = useFormAction(saveParty.bind(null, kind));
  const hasMore = !!(initial.email || initial.address || initial.gstin || initial.creditLimit || initial.notes);
  const [more, setMore] = useState(hasMore || ["email", "address", "gstin", "creditLimit", "notes"].some((k) => fe[k]));
  return (
    <form {...form} className="mx-auto max-w-2xl space-y-4">
      {initial.id && <input suppressHydrationWarning type="hidden" name="id" value={initial.id} />}
      <FormError message={state.error} />
      <Card className="space-y-4 p-4 lg:p-6">
        <Field label="Name" error={fe.name}>
          <Input name="name" defaultValue={initial.name} required autoFocus={!initial.id} />
        </Field>
        <Field label="Mobile number" error={fe.phone} hint="For WhatsApp bills and reminders">
          <Input name="phone" type="tel" inputMode="tel" defaultValue={initial.phone ?? ""} />
        </Field>
        <Field
          label="Old dues (₹)"
          error={fe.openingBalance}
          hint={kind === "customer" ? "Money this customer already owed you before using OwnShop" : "Money you already owed this supplier before"}
        >
          <Input name="openingBalance" inputMode="decimal" defaultValue={initial.openingBalance || ""} placeholder="0" />
        </Field>
        {!more && (
          <button suppressHydrationWarning type="button" onClick={() => setMore(true)} className="text-[13px] font-medium text-brand">
            Add address, GSTIN or notes
          </button>
        )}
      </Card>
      <Card className={more ? "space-y-4 p-4 lg:p-6" : "hidden"}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Email" error={fe.email}>
            <Input name="email" type="email" defaultValue={initial.email ?? ""} />
          </Field>
          <Field label="GSTIN" error={fe.gstin}>
            <Input name="gstin" className="uppercase" maxLength={15} defaultValue={initial.gstin ?? ""} placeholder="Optional" />
          </Field>
        </div>
        <Field label="Address" error={fe.address}>
          <Input name="address" defaultValue={initial.address ?? ""} />
        </Field>
        {kind === "customer" && (
          <Field label="Udhaar limit (₹)" error={fe.creditLimit} hint="Optional. You get a warning above this.">
            <Input name="creditLimit" inputMode="decimal" defaultValue={initial.creditLimit ?? ""} />
          </Field>
        )}
        <Field label="Notes" error={fe.notes}>
          <Textarea name="notes" defaultValue={initial.notes ?? ""} rows={2} />
        </Field>
      </Card>
      <Button type="submit" size="lg" className="w-full lg:w-auto" disabled={pending}>
        {pending ? "Saving…" : initial.id ? "Save changes" : `Add ${cfg.one}`}
      </Button>
    </form>
  );
}
