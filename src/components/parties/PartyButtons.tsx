"use client";

import { useState, useTransition } from "react";
import { Trash2, X } from "lucide-react";
import { deleteParty, deletePayment } from "@/actions/parties";
import { Button, FormError } from "@/components/ui";
import { Sheet } from "@/components/Sheet";
import type { PartyKind } from "./config";

export function DeletePaymentButton({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <>
      <button suppressHydrationWarning onClick={() => setOpen(true)} className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-surface-3 hover:text-bad" aria-label="Delete payment">
        <X className="size-4" />
      </button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Delete this payment?">
        <p className="text-sm text-ink-2">The balance and bill statuses will be recalculated.</p>
        <FormError message={error} />
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
            Keep
          </Button>
          <Button
            className="flex-1 !bg-bad !text-white"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await deletePayment(id);
                if (res.error) setError(res.error);
                else setOpen(false);
              })
            }
          >
            Delete
          </Button>
        </div>
      </Sheet>
    </>
  );
}

export function DeletePartyButton({ kind, id }: { kind: PartyKind; id: string }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string>();
  return (
    <div>
      <FormError message={error} />
      <Button
        variant="ghost"
        className="w-full text-bad"
        disabled={pending}
        onClick={() => {
          if (!confirm(`Delete this ${kind}?`)) return;
          start(async () => {
            const res = await deleteParty(kind, id);
            if (res?.error) setError(res.error);
          });
        }}
      >
        <Trash2 className="size-4" /> Delete {kind}
      </Button>
    </div>
  );
}
