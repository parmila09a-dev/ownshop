"use client";

import { useState } from "react";
import { Check, X } from "lucide-react";
import { decidePlanRequest } from "@/actions/admin";
import { Button, FormError, Input } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";

/** Approve in one tap; Reject asks for a reason the shop owner will see. */
export function DecideForm({ id, amount }: { id: string; amount: string }) {
  const approve = useFormAction(decidePlanRequest);
  const reject = useFormAction(decidePlanRequest);
  const [rejecting, setRejecting] = useState(false);
  const busy = approve.pending || reject.pending;
  return (
    <div className="space-y-2">
      <FormError message={approve.state.error || reject.state.error} />
      {!rejecting ? (
        <div className="flex gap-2">
          <form {...approve.form}>
            <input suppressHydrationWarning type="hidden" name="id" value={id} />
            <input suppressHydrationWarning type="hidden" name="decision" value="approve" />
            <Button type="submit" size="sm" disabled={busy}>
              <Check className="size-4" /> {approve.pending ? "Approving…" : `Approve ${amount}`}
            </Button>
          </form>
          <Button type="button" size="sm" variant="secondary" disabled={busy} onClick={() => setRejecting(true)}>
            <X className="size-4" /> Reject
          </Button>
        </div>
      ) : (
        <form {...reject.form} className="flex flex-col gap-2 sm:flex-row">
          <input suppressHydrationWarning type="hidden" name="id" value={id} />
          <input suppressHydrationWarning type="hidden" name="decision" value="reject" />
          <Input name="note" required autoFocus maxLength={200} placeholder="Why? e.g. No payment with this UTR" className="h-10 sm:flex-1" />
          <div className="flex gap-2">
            <Button type="submit" size="sm" variant="danger" disabled={busy}>
              {reject.pending ? "Rejecting…" : "Reject"}
            </Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => setRejecting(false)}>
              Cancel
            </Button>
          </div>
        </form>
      )}
    </div>
  );
}
