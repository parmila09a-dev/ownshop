import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { PartyDetail } from "@/components/parties/PartyDetail";

export async function generateMetadata({ params }: PageProps<"/suppliers/[id]">) {
  const { id } = await params;
  const p = await db.supplier.findUnique({ where: { id }, select: { name: true } });
  return { title: p?.name ?? "Supplier" };
}

export default async function SupplierPage({ params, searchParams }: PageProps<"/suppliers/[id]">) {
  const { shop, role } = await requireShop();
  const { id } = await params;
  const { pay } = await searchParams;
  return (
    <PartyDetail
      kind="supplier"
      id={id}
      shop={shop}
      canManage={can(role, "parties.manage")}
      canPay={can(role, "payments.manage")}
      openPay={pay === "1"}
    />
  );
}
