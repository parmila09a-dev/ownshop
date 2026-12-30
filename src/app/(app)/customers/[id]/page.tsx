import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { PartyDetail } from "@/components/parties/PartyDetail";

export async function generateMetadata({ params }: PageProps<"/customers/[id]">) {
  const { id } = await params;
  const p = await db.customer.findUnique({ where: { id }, select: { name: true } });
  return { title: p?.name ?? "Customer" };
}

export default async function CustomerPage({ params, searchParams }: PageProps<"/customers/[id]">) {
  const { shop, role } = await requireShop();
  const { id } = await params;
  const { pay } = await searchParams;
  return (
    <PartyDetail
      kind="customer"
      id={id}
      shop={shop}
      canManage={can(role, "parties.manage")}
      canPay={can(role, "payments.manage")}
      openPay={pay === "1"}
    />
  );
}
