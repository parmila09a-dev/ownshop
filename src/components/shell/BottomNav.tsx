"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { HandCoins, LayoutDashboard, Menu, Package, Plus } from "lucide-react";
import { cx } from "../ui";
import { isActive } from "./nav";

type Tab = { href: string; label: string; icon: typeof Menu; also: string[]; service?: string };
const LEFT: Tab[] = [
  { href: "/dashboard", label: "Home", icon: LayoutDashboard, also: [] },
  { href: "/inventory", label: "Items", icon: Package, also: [], service: "items" },
];
const RIGHT: Tab[] = [
  { href: "/udhaar", label: "Udhaar", icon: HandCoins, also: ["/customers"], service: "udhaar" },
  { href: "/more", label: "More", icon: Menu, also: [] },
];

// "More" owns every screen that isn't one of the four tabs.
const TAB_ROOTS = ["/dashboard", "/inventory", "/udhaar", "/customers"];

/** Phone navigation: a floating bar with four tabs around the "Bill" button. Hidden on ≥ md. */
export function BottomNav({ usable, itemsLabel = "Items" }: { usable: string[]; itemsLabel?: string }) {
  const pathname = usePathname();
  // Create/edit screens are full-screen on phones with their own save bar.
  if (pathname.endsWith("/new") || pathname.endsWith("/edit")) return null;
  const moreActive = !TAB_ROOTS.some((r) => isActive(pathname, r));

  const allowed = (t: Tab) => !t.service || usable.includes(t.service);
  const tab = (t: Tab) => {
    const active = t.href === "/more" ? moreActive : isActive(pathname, t.href, t.also);
    const Icon = t.icon;
    return (
      <Link
        key={t.href}
        href={t.href}
        aria-current={active ? "page" : undefined}
        className={cx("flex flex-1 flex-col items-center gap-0.5 pt-1.5 pb-1 text-[11px] font-medium", active ? "text-brand" : "text-ink-3")}
      >
        <span className={cx("grid h-7 w-12 place-items-center rounded-full transition-colors", active && "bg-brand-soft")}>
          <Icon className="size-[21px]" strokeWidth={active ? 2.3 : 1.9} />
        </span>
        {t.href === "/inventory" ? itemsLabel : t.label}
      </Link>
    );
  };

  return (
    <nav className="pointer-events-none fixed inset-x-0 bottom-0 z-40 md:hidden" aria-label="Main">
      <div className="pb-safe">
        <div className="pointer-events-auto mx-3 mb-2.5 flex h-[62px] items-center rounded-[22px] border border-line bg-surface/95 px-1 shadow-pop backdrop-blur">
          {LEFT.filter(allowed).map(tab)}
          {usable.includes("bills") && (
          <div className="flex flex-1 justify-center">
            <Link
              href="/sales/new"
              aria-label="New bill"
              className="flex h-12 w-[60px] flex-col items-center justify-center rounded-2xl bg-brand text-brand-ink shadow-card active:scale-95"
            >
              <Plus className="size-5" strokeWidth={2.6} />
              <span className="text-[11px] leading-none font-semibold">Bill</span>
            </Link>
          </div>
          )}
          {RIGHT.filter(allowed).map(tab)}
        </div>
      </div>
    </nav>
  );
}
