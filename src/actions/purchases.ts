"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { planBlock } from "@/lib/plan-gate";
import { requireShop } from "@/lib/auth";
import { guard, paymentMethod, zodErrors, type ActionState } from "@/lib/forms";
import { computeBill, payStatus } from "@/lib/calc";
import { averageCost, moveStock } from "@/lib/stock";
import { reallocateSupplier } from "@/lib/ledger";
import { logActivity } from "@/lib/activity";
import { formatMoney, num, round2, round3 } from "@/lib/money";
import { instantForDay } from "@/lib/dates";

const itemSchema = z.object({
  productId: z.string().nullish(),
  name: z.string().trim().min(1, "Enter item name").max(120),
  unit: z.string().trim().max(12).default("pcs"),
  quantity: z.number().positive("Quantity must be more than 0").max(1e7),
  rate: z.number().min(0).max(1e10), // cost per unit, before tax
  taxRate: z.number().min(0).max(100).default(0),
  sellingPrice: z.number().min(0).max(1e10).nullish(), // update / set selling price
});

const purchaseSchema = z.object({
  supplierId: z.string().nullish(),
  newSupplier: z
    .object({ name: z.string().trim().min(1, "Enter supplier name").max(100), phone: z.string().trim().max(20).optional() })
    .nullish(),
  billNo: z.string().trim().max(40).optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  items: z.array(itemSchema).min(1, "Add at least one item").max(500),
  discount: z.number().min(0).default(0),
  paid: z.number().min(0).default(0),
  method: paymentMethod.default("CASH"),
  notes: z.string().trim().max(500).optional(),
});

export type PurchaseInput = z.input<typeof purchaseSchema>;

export async function createPurchase(input: PurchaseInput): Promise<ActionState> {
  const { shop, user } = await requireShop("purchases.manage");
  const blocked = planBlock(shop, "items");
  if (blocked) return blocked;
  const parsed = purchaseSchema.safeParse(input);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;

  return guard(async () => {
    if (!shop.gstin) for (const it of d.items) it.taxRate = 0;
    const bill = computeBill(d.items, { billDiscount: d.discount, pricesIncludeTax: false, roundOff: false });
    const paid = round2(Math.min(d.paid, bill.total));
    if (!d.supplierId && !d.newSupplier && paid < bill.total - 0.005) {
      return { error: "Select or add a supplier to record an unpaid amount." };
    }

    const purchase = await db.$transaction(
      async (tx) => {
        let supplierId = d.supplierId ?? null;
        if (supplierId) {
          const s = await tx.supplier.findFirst({ where: { id: supplierId, shopId: shop.id } });
          if (!s) throw new Error("Supplier not found");
        } else if (d.newSupplier) {
          const phone = d.newSupplier.phone?.replace(/[^0-9+]/g, "") || null;
          const existing = phone ? await tx.supplier.findFirst({ where: { shopId: shop.id, phone } }) : null;
          supplierId = existing?.id ?? (await tx.supplier.create({ data: { shopId: shop.id, name: d.newSupplier.name, phone } })).id;
        }

        // Resolve / create products
        const items = [];
        for (let i = 0; i < d.items.length; i++) {
          const it = d.items[i];
          const line = bill.lines[i];
          let productId = it.productId ?? null;
          if (productId) {
            const p = await tx.product.findFirst({ where: { id: productId, shopId: shop.id } });
            if (!p) throw new Error(`${it.name} is no longer available`);
          } else {
            const existing = await tx.product.findFirst({ where: { shopId: shop.id, name: { equals: it.name, mode: "insensitive" } } });
            productId =
              existing?.id ??
              (
                await tx.product.create({
                  data: {
                    shopId: shop.id,
                    name: it.name,
                    unit: it.unit,
                    costPrice: it.rate,
                    sellingPrice: it.sellingPrice ?? it.rate,
                    taxRate: it.taxRate,
                  },
                })
              ).id;
          }
          items.push({
            productId,
            name: it.name,
            unit: it.unit,
            quantity: round3(it.quantity),
            rate: it.rate,
            taxRate: it.taxRate,
            taxAmount: line.taxAmount,
            total: round2(line.taxable + line.taxAmount),
            // Effective cost per unit after the bill discount share, ex-tax.
            effectiveCost: round2(line.taxable / it.quantity),
            sellingPrice: it.sellingPrice,
          });
        }

        const purchase = await tx.purchase.create({
          data: {
            shopId: shop.id,
            supplierId,
            billNo: d.billNo,
            date: instantForDay(d.date, shop.timezone),
            subtotal: bill.itemsTotal,
            discount: bill.billDiscount,
            taxTotal: bill.taxTotal,
            total: bill.total,
            paid,
            due: round2(bill.total - paid),
            status: payStatus(bill.total, paid),
            notes: d.notes,
            createdById: user.id,
            items: {
              create: items.map((it) => ({
                productId: it.productId,
                name: it.name,
                unit: it.unit,
                quantity: it.quantity,
                rate: it.rate,
                taxRate: it.taxRate,
                taxAmount: it.taxAmount,
                total: it.total,
              })),
            },
          },
        });

        if (paid > 0) {
          await tx.payment.create({
            data: {
              shopId: shop.id,
              direction: "OUT",
              amount: paid,
              method: d.method,
              date: purchase.date,
              supplierId,
              purchaseId: purchase.id,
              createdById: user.id,
            },
          });
        }

        for (const it of items) {
          const p = await tx.product.findUniqueOrThrow({ where: { id: it.productId } });
          const newCost = averageCost(num(p.stock), num(p.costPrice), it.quantity, it.effectiveCost);
          await tx.product.update({
            where: { id: p.id },
            data: {
              costPrice: newCost,
              ...(it.sellingPrice != null && it.sellingPrice > 0 ? { sellingPrice: it.sellingPrice } : {}),
            },
          });
          await moveStock(tx, {
            shopId: shop.id,
            productId: it.productId,
            type: "PURCHASE",
            quantity: it.quantity,
            unitCost: it.effectiveCost,
            purchaseId: purchase.id,
            note: d.billNo ? `Bill ${d.billNo}` : "Purchase",
            userId: user.id,
          });
        }

        if (supplierId) await reallocateSupplier(tx, supplierId);
        await logActivity(tx, {
          shopId: shop.id,
          userId: user.id,
          action: "purchase.create",
          summary: `Purchase ${formatMoney(bill.total)}${d.billNo ? ` · bill ${d.billNo}` : ""}`,
          entityId: purchase.id,
        });
        return purchase;
      },
      { timeout: 20000 },
    );

    revalidatePath("/purchases");
    revalidatePath("/inventory");
    revalidatePath("/dashboard");
    return { ok: true, id: purchase.id };
  });
}

export async function deletePurchase(purchaseId: string): Promise<ActionState> {
  const { shop, user } = await requireShop("purchases.manage");
  const blocked = planBlock(shop, "items");
  if (blocked) return blocked;
  const res = await guard(async () => {
    const purchase = await db.purchase.findFirst({ where: { id: purchaseId, shopId: shop.id }, include: { items: true } });
    if (!purchase) return { error: "Purchase not found" };
    await db.$transaction(
      async (tx) => {
        for (const it of purchase.items) {
          if (!it.productId) continue;
          await moveStock(tx, {
            shopId: shop.id,
            productId: it.productId,
            type: "PURCHASE_RETURN",
            quantity: -num(it.quantity),
            unitCost: num(it.rate),
            note: `Purchase ${purchase.billNo ?? ""} deleted`.replace("  ", " "),
            userId: user.id,
          });
        }
        await tx.payment.deleteMany({ where: { purchaseId: purchase.id } });
        await tx.purchase.delete({ where: { id: purchase.id } });
        if (purchase.supplierId) await reallocateSupplier(tx, purchase.supplierId);
        await logActivity(tx, {
          shopId: shop.id,
          userId: user.id,
          action: "purchase.delete",
          summary: `Deleted purchase of ${formatMoney(num(purchase.total))}`,
        });
      },
      { timeout: 20000 },
    );
    return { ok: true };
  });
  if (!res.ok) return res;
  revalidatePath("/", "layout");
  redirect("/purchases");
}
