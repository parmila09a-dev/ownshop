"use client";

import { useState, useTransition } from "react";
import { Trash2 } from "lucide-react";
import { deletePurchase } from "@/actions/purchases";
import { Button, FormError } from "@/components/ui";
import { Sheet } from "@/components/Sheet";

export function DeletePurchase({ id }: { id: string }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant="danger" onClick={() => setOpen(true)}>
        <Trash2 className="size-4" /> Delete
      </Button>
      <Sheet open={open} onClose={() => setOpen(false)} title="Delete this purchase?">
        <p className="text-sm text-ink-2">The items are removed from stock and any payment recorded with it is deleted.</p>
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
                const res = await deletePurchase(id);
                if (res?.error) setError(res.error);
              })
            }
          >
            {pending ? "Deleting…" : "Delete"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}
