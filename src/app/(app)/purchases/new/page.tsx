import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { productOptions } from "@/actions/inventory";
import { dayKey } from "@/lib/dates";
import { PageHeader } from "@/components/shell/PageHeader";
import { PurchaseForm } from "./PurchaseForm";
import { unitsFor } from "@/lib/business";

export const metadata = { title: "Stock in" };

export default async function NewPurchasePage({ searchParams }: PageProps<"/purchases/new">) {
  const { shop } = await requireShop("purchases.manage");
  const { supplier } = await searchParams;
  const [products, suppliers] = await Promise.all([
    productOptions(),
    db.supplier.findMany({ where: { shopId: shop.id }, orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
  ]);
  return (
    <>
      <PageHeader title="Stock in" subtitle="Add stock you bought" back="/purchases" />
      <PurchaseForm
        products={products}
        suppliers={suppliers}
        today={dayKey(new Date(), shop.timezone)}
        preselectSupplierId={typeof supplier === "string" ? supplier : undefined}
        gst={!!shop.gstin}
        units={unitsFor(shop.businessType)}
      />
    </>
  );
}
