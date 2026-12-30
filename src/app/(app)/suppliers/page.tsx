import { can, requireShop } from "@/lib/auth";
import { PartyList } from "@/components/parties/PartyList";

export const metadata = { title: "Suppliers" };

export default async function SuppliersPage({ searchParams }: PageProps<"/suppliers">) {
  const { shop, role } = await requireShop();
  return <PartyList kind="supplier" shopId={shop.id} sp={await searchParams} canManage={can(role, "parties.manage")} />;
}
