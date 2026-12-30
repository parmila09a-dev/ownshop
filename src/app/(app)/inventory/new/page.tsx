import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { ProductForm } from "../ProductForm";
import { profileFor } from "@/lib/business";

export const metadata = { title: "Add item" };

export default async function NewProductPage() {
  const { shop } = await requireShop("inventory.manage");
  const categories = await db.category.findMany({ where: { shopId: shop.id }, orderBy: { name: "asc" }, select: { id: true, name: true } });
  return (
    <>
      <PageHeader title={`Add ${profileFor(shop.businessType).itemWord}`} back="/inventory" />
      <PageBody>
        <ProductForm categories={categories} lowStockDefault={num(shop.lowStockDefault)} gst={!!shop.gstin} businessType={shop.businessType} />
      </PageBody>
    </>
  );
}
