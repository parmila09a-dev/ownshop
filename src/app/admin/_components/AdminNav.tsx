"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CreditCard, LayoutDashboard, ScrollText, Store, Users } from "lucide-react";
import { cx } from "@/components/ui";

const ITEMS = [
  { href: "/admin", label: "Overview", icon: LayoutDashboard },
  { href: "/admin/payments", label: "Payments", icon: CreditCard, badge: "pending" as const },
  { href: "/admin/shops", label: "Shops", icon: Store },
  { href: "/admin/log", label: "Activity", icon: ScrollText },
  { href: "/admin/admins", label: "Admins", icon: Users },
];

function useActive() {
  const path = usePathname();
  return (href: string) => (href === "/admin" ? path === "/admin" : path.startsWith(href));
}

/** Desktop: vertical list. Phone: a scrollable tab row. */
export function AdminNav({ pending, variant }: { pending: number; variant: "side" | "tabs" }) {
  const isActive = useActive();
  if (variant === "tabs") {
    return (
      <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3 pb-2" aria-label="Admin">
        {ITEMS.map((it) => (
          <Link
            key={it.href}
            href={it.href}
            className={cx(
              "flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-2 text-[13px] font-medium",
              isActive(it.href) ? "bg-bg text-ink" : "text-bg/75",
            )}
          >
            {it.label}
            {it.badge && pending > 0 && <span className="rounded-full bg-bad px-1.5 text-[11px] font-semibold text-white">{pending}</span>}
          </Link>
        ))}
      </nav>
    );
  }
  return (
    <nav className="space-y-1" aria-label="Admin">
      {ITEMS.map((it) => {
        const Icon = it.icon;
        const active = isActive(it.href);
        return (
          <Link
            key={it.href}
            href={it.href}
            aria-current={active ? "page" : undefined}
            className={cx(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-[14px] font-medium transition-colors",
              active ? "bg-bg/12 text-bg" : "text-bg/70 hover:bg-bg/8 hover:text-bg",
            )}
          >
            <Icon className="size-4.5" />
            <span className="flex-1">{it.label}</span>
            {it.badge && pending > 0 && <span className="rounded-full bg-bad px-2 py-0.5 text-[11px] font-semibold text-white">{pending}</span>}
          </Link>
        );
      })}
    </nav>
  );
}
