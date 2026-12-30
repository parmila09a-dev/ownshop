import {
  BadgeCheck,
  ChartColumn,
  HandCoins,
  History,
  LayoutDashboard,
  PackageOpen,
  Package,
  ReceiptText,
  Settings,
  Truck,
  Wallet,
  type LucideIcon,
} from "lucide-react";
import { FEATURES, type Feature } from "@/lib/features";
import type { ServiceKey } from "@/lib/plans";

export type NavItem = { href: string; label: string; icon: LucideIcon; hint?: string; feature?: Feature; service?: ServiceKey; also?: string[] };

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "Shop",
    items: [
      { href: "/dashboard", label: "Home", icon: LayoutDashboard, hint: "Today's sales and money" },
      { href: "/sales", label: "Bills", icon: ReceiptText, hint: "Every bill you made", service: "bills" },
      { href: "/inventory", label: "Items", icon: Package, hint: "Your items, prices and stock", service: "items" },
      { href: "/udhaar", label: "Udhaar", icon: HandCoins, hint: "Customers and who owes you", service: "udhaar", also: ["/customers"] },
      { href: "/purchases", label: "Stock in", icon: PackageOpen, hint: "Stock you bought", service: "items" },
    ],
  },
  {
    label: "Money",
    items: [
      { href: "/expenses", label: "Expenses", icon: Wallet, hint: "Rent, bills, salary", service: "expenses" },
      { href: "/suppliers", label: "Suppliers", icon: Truck, hint: "People you buy from", service: "suppliers" },
      { href: "/reports", label: "Profit report", icon: ChartColumn, hint: "Profit, top items", feature: "reports" },
    ],
  },
  {
    label: "Settings",
    items: [
      { href: "/activity", label: "Activity", icon: History, hint: "Who did what, when", feature: "activity" },
      { href: "/plan", label: "Plan & services", icon: BadgeCheck, hint: "Choose services, pay, see validity" },
      { href: "/settings", label: "Settings", icon: Settings, hint: "Shop details, logo, UPI" },
    ],
  },
];

/** Navigation with switched-off features and services outside the plan left out. */
export function navGroups(usable: readonly string[], itemsLabel = "Items") {
  return GROUPS.map((g) => ({
    ...g,
    items: g.items
      .filter((i) => (!i.feature || FEATURES[i.feature]) && (!i.service || usable.includes(i.service)))
      // "Items" is called "Menu" for a restaurant.
      .map((i) => (i.href === "/inventory" ? { ...i, label: itemsLabel } : i)),
  })).filter((g) => g.items.length);
}

export function isActive(pathname: string, href: string, also: string[] = []) {
  return [href, ...also].some((h) => pathname === h || pathname.startsWith(h + "/"));
}
