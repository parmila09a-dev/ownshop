import { notFound } from "next/navigation";
import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { PartyForm } from "@/components/parties/PartyForm";

export const metadata = { title: "Edit supplier" };

export default async function EditSupplierPage({ params }: PageProps<"/suppliers/[id]/edit">) {
  const { shop } = await requireShop("parties.manage");
  const { id } = await params;
  const p = await db.supplier.findFirst({ where: { id, shopId: shop.id } });
  if (!p) notFound();
  return (
    <>
      <PageHeader title="Edit supplier" subtitle={p.name} back={`/suppliers/${p.id}`} />
      <PageBody>
        <PartyForm
          kind="supplier"
          initial={{
            id: p.id,
            name: p.name,
            phone: p.phone,
            email: p.email,
            address: p.address,
            gstin: p.gstin,
            notes: p.notes,
            openingBalance: num(p.openingBalance),
          }}
        />
      </PageBody>
    </>
  );
}
