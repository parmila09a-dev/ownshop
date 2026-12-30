"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Plus } from "lucide-react";
import { QuickAddSheet } from "@/components/camera/QuickAddSheet";
import { Button, buttonClass } from "@/components/ui";

/** "Add item" opens the photo → name → price sheet; items can be added one after another. */
type Setup = { units: string[]; example: string; countStock: boolean; itemWord: string };

export function AddItemButtons({ compact, setup }: { compact?: boolean; setup: Setup }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <>
      {compact ? (
        <button suppressHydrationWarning onClick={() => setOpen(true)} className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand" aria-label={`Add ${setup.itemWord}`}>
          <Plus className="size-5" />
        </button>
      ) : (
        <>
          <Link href="/inventory/new" className={buttonClass("secondary")}>
            <Plus className="size-4" /> Add with all details
          </Link>
          <Button onClick={() => setOpen(true)}>
            <Camera className="size-4" /> Add {setup.itemWord}
          </Button>
        </>
      )}
      <QuickAddSheet open={open} purpose="catalog" onClose={() => setOpen(false)} onSaved={() => router.refresh()} units={setup.units} example={setup.example} countStock={setup.countStock} />
    </>
  );
}

/** Big friendly first-run card for an empty items list. */
export function AddFirstItem({ setup }: { setup: Setup }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      <div className="mb-3 grid size-16 place-items-center rounded-2xl bg-brand-soft text-brand">
        <Camera className="size-8" />
      </div>
      <h3 className="text-[17px] font-semibold">Add your {setup.itemWord === "dish" ? "menu" : "items"} with the camera</h3>
      <p className="mt-1 max-w-sm text-sm text-ink-3">Take a photo, write the name and price. That’s it. Add one after another — it takes a few seconds each.</p>
      <Button size="lg" className="mt-5" onClick={() => setOpen(true)}>
        <Camera className="size-5" /> Add first {setup.itemWord}
      </Button>
      <QuickAddSheet open={open} purpose="catalog" onClose={() => setOpen(false)} onSaved={() => router.refresh()} units={setup.units} example={setup.example} countStock={setup.countStock} />
    </div>
  );
}
