"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogOut, Plus, Store } from "lucide-react";
import { isActive, navGroups } from "./nav";
import { FEATURES } from "@/lib/features";
import { ShopSwitcher, type ShopOption } from "./ShopSwitcher";
import { cx } from "../ui";
import { logout } from "@/actions/auth";

/**
 * Tablets (md): a slim icon rail. Laptops/desktops (lg): the full sidebar.
 * Phones use BottomNav instead.
 */
export function Sidebar({
  shop,
  shops,
  userName,
  usable,
  itemsLabel = "Items",
}: {
  /** "Items", or "Menu" for a restaurant. */
  itemsLabel?: string;
  shop: ShopOption;
  shops: ShopOption[];
  userName: string;
  /** Services the shop can use now (plan). */
  usable: string[];
}) {
  const pathname = usePathname();
  return (
    <aside className="sticky top-0 hidden h-dvh w-[72px] shrink-0 flex-col border-r border-line bg-surface md:flex lg:w-64">
      <div className="flex h-16 items-center justify-center gap-2.5 lg:justify-start lg:px-5">
        <div className="grid size-8 place-items-center rounded-lg bg-brand text-brand-ink">
          <Store className="size-4.5" />
        </div>
        <span className="font-display hidden text-[20px] font-semibold tracking-tight lg:inline">OwnShop</span>
      </div>

      <div className="px-3">
        <div className="hidden lg:block">
          {FEATURES.multiShop ? (
            <ShopSwitcher current={shop} shops={shops} />
          ) : (
            <div className="truncate rounded-xl bg-surface-2 px-3 py-2 text-sm font-medium" title={shop.name}>
              {shop.name}
            </div>
          )}
        </div>
        {usable.includes("bills") && (
        <Link
          href="/sales/new"
          title="New bill (F2)"
          className="mt-3 flex h-11 items-center justify-center gap-2 rounded-xl bg-brand text-sm font-medium text-brand-ink shadow-card hover:bg-brand-hover lg:h-10"
        >
          <Plus className="size-5 lg:size-4" />
          <span className="hidden lg:inline">New bill</span>
          <kbd className="ml-1 hidden rounded bg-white/15 px-1.5 text-[11px] font-normal lg:inline">F2</kbd>
        </Link>
        )}
      </div>

      <nav className="mt-4 flex-1 overflow-y-auto px-3 pb-4">
        {navGroups(usable, itemsLabel).map((g) => (
          <div key={g.label} className="mb-3 border-t border-line pt-3 first:border-0 first:pt-0">
            {g.items.map((item) => {
              const active = isActive(pathname, item.href, item.also);
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  title={item.label}
                  className={cx(
                    "flex h-11 items-center justify-center gap-3 rounded-lg text-sm transition-colors lg:h-9 lg:justify-start lg:px-3",
                    active ? "bg-brand-soft font-medium text-brand" : "text-ink-2 hover:bg-surface-3 hover:text-ink",
                  )}
                >
                  <Icon className="size-5 lg:size-4.5" strokeWidth={active ? 2.2 : 1.8} />
                  <span className="hidden lg:inline">{item.label}</span>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="flex flex-col items-center gap-2 border-t border-line px-3 py-3 lg:flex-row lg:gap-3 lg:px-4">
        <div
          className="grid size-8 shrink-0 place-items-center rounded-full bg-surface-3 text-[13px] font-semibold text-ink-2"
          title={`${userName}, ${shop.name}`}
        >
          {userName.slice(0, 1).toUpperCase()}
        </div>
        <div className="hidden min-w-0 flex-1 truncate text-sm font-medium lg:block">{userName}</div>
        <form action={logout}>
          <button suppressHydrationWarning className="grid size-8 place-items-center rounded-lg text-ink-3 hover:bg-surface-3 hover:text-ink" title="Log out">
            <LogOut className="size-4" />
          </button>
        </form>
      </div>
    </aside>
  );
}
