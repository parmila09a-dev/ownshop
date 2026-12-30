import Link from "next/link";
import { ChevronRight, LogOut } from "lucide-react";
import { requireShop } from "@/lib/auth";
import { logout } from "@/actions/auth";
import { navGroups } from "@/components/shell/nav";
import { ShopSwitcher } from "@/components/shell/ShopSwitcher";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { Card } from "@/components/ui";
import { FEATURES } from "@/lib/features";
import { planState } from "@/lib/plans";
import { profileFor } from "@/lib/business";

export const metadata = { title: "More" };

// Phone-only hub for every screen that isn't a bottom tab.
const TABS = new Set(["/dashboard", "/inventory", "/udhaar"]);

export default async function MorePage() {
  const { shop, shops, role, user } = await requireShop();
  const items = navGroups(planState(shop).usable, profileFor(shop.businessType).itemsLabel)
    .flatMap((g) => g.items)
    .filter((i) => !TABS.has(i.href));
  return (
    <>
      <PageHeader title="More" large />
      <PageBody className="space-y-4">
        {FEATURES.multiShop && <ShopSwitcher current={{ id: shop.id, name: shop.name, role }} shops={shops} />}
        <Card className="divide-y divide-line overflow-hidden">
          {items.map((i) => (
            <Link key={i.href} href={i.href} className="flex items-center gap-3 px-4 py-3.5 active:bg-surface-3">
              <div className="grid size-10 place-items-center rounded-xl bg-brand-soft text-brand">
                <i.icon className="size-5" />
              </div>
              <div className="min-w-0 flex-1">
                <div className="text-[15px] font-medium">{i.label}</div>
                {i.hint && <div className="text-[13px] text-ink-3">{i.hint}</div>}
              </div>
              <ChevronRight className="size-4 text-ink-3" />
            </Link>
          ))}
        </Card>
        <Card className="flex items-center gap-3 px-4 py-3">
          <div className="grid size-10 place-items-center rounded-full bg-surface-3 text-sm font-semibold text-ink-2">{user.name.slice(0, 1).toUpperCase()}</div>
          <div className="min-w-0 flex-1">
            <div className="truncate text-[15px] font-medium">{user.name}</div>
            <div className="text-[13px] text-ink-3">Shop ID <span className="font-semibold text-ink-2">{user.loginId}</span></div>
          </div>
          <form action={logout}>
            <button suppressHydrationWarning className="flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-bad active:bg-bad-soft">
              <LogOut className="size-4" /> Log out
            </button>
          </form>
        </Card>
      </PageBody>
    </>
  );
}
