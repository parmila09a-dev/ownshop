"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Check, ChevronsUpDown, Plus } from "lucide-react";
import { switchShop } from "@/actions/shop";
import { cx } from "../ui";

export type ShopOption = { id: string; name: string; role: string };

export function ShopSwitcher({ current, shops }: { current: ShopOption; shops: ShopOption[] }) {
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <div className="relative">
      <button suppressHydrationWarning
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-2.5 rounded-xl border border-line bg-surface-2 px-3 py-2 text-left hover:bg-surface-3"
        aria-expanded={open}
      >
        <div className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-[13px] font-semibold text-brand shadow-card">
          {current.name.slice(0, 2).toUpperCase()}
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{current.name}</div>
          <div className="text-[12px] text-ink-3 capitalize">{current.role.toLowerCase()}</div>
        </div>
        <ChevronsUpDown className="size-4 text-ink-3" />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} />
          <div className="absolute inset-x-0 top-full z-40 mt-1 rounded-xl border border-line bg-surface p-1 shadow-pop">
            {shops.map((s) => (
              <button suppressHydrationWarning
                key={s.id}
                disabled={pending}
                onClick={() => {
                  setOpen(false);
                  if (s.id !== current.id) start(() => switchShop(s.id));
                }}
                className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm hover:bg-surface-3"
              >
                <span className="min-w-0 flex-1 truncate">{s.name}</span>
                <Check className={cx("size-4 text-brand", s.id !== current.id && "invisible")} />
              </button>
            ))}
            <Link
              href="/onboarding?new=1"
              onClick={() => setOpen(false)}
              className="mt-1 flex items-center gap-2 rounded-lg border-t border-line px-2.5 py-2 text-sm text-ink-2 hover:bg-surface-3"
            >
              <Plus className="size-4" /> Add another shop
            </Link>
          </div>
        </>
      )}
    </div>
  );
}
