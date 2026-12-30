"use client";

import { useState, useTransition } from "react";
import { Check, Link2, MessageCircle, Plus, Printer, Trash2 } from "lucide-react";
import Link from "next/link";
import { deleteSale } from "@/actions/sales";
import { Button, FormError, buttonClass } from "@/components/ui";
import { Sheet } from "@/components/Sheet";
import { whatsappLink } from "@/lib/whatsapp";
import { absoluteUrl } from "@/lib/urls";

export function SaleActions({
  saleId,
  sharePath,
  phone,
  message,
  canDelete,
  compact,
  base,
}: {
  saleId: string;
  sharePath: string;
  /** Public base URL (APP_URL or the request host); links customers open must not be LAN addresses. */
  base: string | null;
  phone: string | null;
  message: string;
  canDelete: boolean;
  compact?: boolean;
}) {
  const [copied, setCopied] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [error, setError] = useState<string>();
  const [pending, start] = useTransition();
  const url = () => absoluteUrl(sharePath, base);

  const share = () => {
    const text = `${message}\n${url()}`;
    window.open(whatsappLink(phone, text), "_blank", "noopener");
  };
  const copy = async () => {
    await navigator.clipboard.writeText(url());
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };
  const print = () => window.open(`${sharePath}?print=1`, "_blank", "noopener");

  const btn = compact ? "grid size-10 place-items-center rounded-full text-ink-2 active:bg-surface-3" : buttonClass("secondary");

  return (
    <>
      <button suppressHydrationWarning onClick={share} className={compact ? btn : buttonClass("primary")} title="Share on WhatsApp">
        <MessageCircle className="size-4.5" />
        {!compact && "WhatsApp"}
      </button>
      <button suppressHydrationWarning onClick={print} className={btn} title="Print / save PDF">
        <Printer className="size-4.5" />
        {!compact && "Print / PDF"}
      </button>
      <button suppressHydrationWarning onClick={copy} className={btn} title="Copy invoice link">
        {copied ? <Check className="size-4.5" /> : <Link2 className="size-4.5" />}
        {!compact && (copied ? "Copied" : "Copy link")}
      </button>
      {canDelete && (
        <button suppressHydrationWarning onClick={() => setConfirm(true)} className={compact ? btn : buttonClass("danger")} title="Cancel bill">
          <Trash2 className="size-4.5" />
          {!compact && "Cancel bill"}
        </button>
      )}
      <Sheet open={confirm} onClose={() => setConfirm(false)} title="Cancel this bill?">
        <p className="text-sm text-ink-2">
          The items go back into stock and any payment taken on this bill is removed. This cannot be undone.
        </p>
        <FormError message={error} />
        <div className="mt-4 flex gap-2">
          <Button variant="secondary" className="flex-1" onClick={() => setConfirm(false)}>
            Keep bill
          </Button>
          <Button
            className="flex-1 !bg-bad !text-white"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await deleteSale(saleId);
                if (res?.error) setError(res.error);
              })
            }
          >
            {pending ? "Cancelling…" : "Cancel bill"}
          </Button>
        </div>
      </Sheet>
    </>
  );
}

/** Shown right after a bill is saved: sending it on WhatsApp is the usual next step. */
export function SavedBillActions({ sharePath, phone, message, base }: { sharePath: string; phone: string | null; message: string; base: string | null }) {
  const share = () => window.open(whatsappLink(phone, `${message}\n${absoluteUrl(sharePath, base)}`), "_blank", "noopener");
  const print = () => window.open(`${sharePath}?print=1`, "_blank", "noopener");
  return (
    <div className="mt-3 space-y-2">
      <button suppressHydrationWarning onClick={share} className={buttonClass("primary", "lg", "w-full !bg-[#1f8f4e] hover:!bg-[#187a42] !text-white")}>
        <MessageCircle className="size-5" /> Send on WhatsApp
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button suppressHydrationWarning onClick={print} className={buttonClass("secondary", "lg")}>
          <Printer className="size-5" /> Print
        </button>
        <Link href="/sales/new" className={buttonClass("secondary", "lg")}>
          <Plus className="size-5" /> Next bill
        </Link>
      </div>
    </div>
  );
}
