import { notFound } from "next/navigation";
import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { ProductForm } from "../../ProductForm";

export const metadata = { title: "Edit item" };

export default async function EditProductPage({ params }: PageProps<"/inventory/[id]/edit">) {
  const { shop } = await requireShop("inventory.manage");
  const { id } = await params;
  const [p, categories] = await Promise.all([
    db.product.findFirst({ where: { id, shopId: shop.id } }),
    db.category.findMany({ where: { shopId: shop.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  if (!p) notFound();
  return (
    <>
      <PageHeader title="Edit item" subtitle={p.name} back={`/inventory/${p.id}`} />
      <PageBody>
        <ProductForm
          categories={categories}
          lowStockDefault={num(shop.lowStockDefault)}
          gst={!!shop.gstin}
          businessType={shop.businessType}
          initial={{
            id: p.id,
            name: p.name,
            categoryId: p.categoryId,
            sku: p.sku,
            barcode: p.barcode,
            hsn: p.hsn,
            unit: p.unit,
            size: p.size,
            color: p.color,
            trackStock: p.trackStock,
            costPrice: num(p.costPrice),
            sellingPrice: num(p.sellingPrice),
            mrp: p.mrp == null ? null : num(p.mrp),
            taxRate: num(p.taxRate),
            lowStockAt: p.lowStockAt == null ? null : num(p.lowStockAt),
            expiryDate: p.expiryDate?.toISOString().slice(0, 10) ?? null,
            photoUrl: p.imageVersion > 0 ? `/api/products/${p.id}/image?v=${p.imageVersion}` : null,
          }}
        />
      </PageBody>
    </>
  );
}
