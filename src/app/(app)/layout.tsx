import { requireShop } from "@/lib/auth";
import { Sidebar } from "@/components/shell/Sidebar";
import { BottomNav } from "@/components/shell/BottomNav";
import { Shortcuts } from "@/components/shell/Shortcuts";
import { planState } from "@/lib/plans";
import { profileFor } from "@/lib/business";

export default async function AppLayout({ children }: LayoutProps<"/">) {
  const { shop, shops, user, role } = await requireShop();
  const { usable } = planState(shop);
  // "Items" is called "Menu" for a restaurant.
  const itemsLabel = profileFor(shop.businessType).itemsLabel;
  return (
    <div className="flex min-h-dvh">
      <Sidebar shop={{ id: shop.id, name: shop.name, role }} shops={shops} userName={user.name} usable={usable} itemsLabel={itemsLabel} />
      <main className="min-w-0 flex-1">{children}</main>
      <BottomNav usable={usable} itemsLabel={itemsLabel} />
      <Shortcuts />
    </div>
  );
}
