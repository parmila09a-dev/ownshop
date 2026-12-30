import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { productOptions } from "@/actions/inventory";
import { customerBalances } from "@/lib/ledger";
import { dayKey } from "@/lib/dates";
import { num } from "@/lib/money";
import { planState } from "@/lib/plans";
import { profileFor, unitsFor } from "@/lib/business";
import { BillingScreen } from "./BillingScreen";

export const metadata = { title: "New bill" };

export default async function NewSalePage({ searchParams }: PageProps<"/sales/new">) {
  const { shop } = await requireShop("sales.create");
  const { customer: preselect } = await searchParams;
  const [products, customers, balances] = await Promise.all([
    productOptions(),
    db.customer.findMany({ where: { shopId: shop.id }, orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
    customerBalances(shop.id),
  ]);
  return (
    <BillingScreen
      products={products}
      customers={customers.map((c) => ({ ...c, balance: balances.get(c.id) ?? 0 }))}
      pricesIncludeTax={shop.pricesIncludeTax}
      today={dayKey(new Date(), shop.timezone)}
      preselectCustomerId={typeof preselect === "string" ? preselect : undefined}
      gst={!!shop.gstin}
      defaultDiscountPercent={num(shop.billDiscountPercent)}
      allowUdhaar={planState(shop).usable.includes("udhaar")}
      units={unitsFor(shop.businessType).slice(0, 10)}
      example={profileFor(shop.businessType).examples[0]}
    />
  );
}
