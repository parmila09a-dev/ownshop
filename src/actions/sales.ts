"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { planBlock } from "@/lib/plan-gate";
import { planState } from "@/lib/plans";
import { can, requireShop } from "@/lib/auth";
import { storePhoto } from "@/lib/photos";
import type { Product } from "@/generated/prisma/client";
import { guard, paymentMethod, zodErrors, type ActionState } from "@/lib/forms";
import { computeBill, payStatus } from "@/lib/calc";
import { moveStock } from "@/lib/stock";
import { reallocateCustomer } from "@/lib/ledger";
import { logActivity } from "@/lib/activity";
import { formatMoney, num, round2, round3 } from "@/lib/money";
import { instantForDay } from "@/lib/dates";
import { newToken } from "@/lib/tokens";

const itemSchema = z.object({
  productId: z.string().nullish(),
  name: z.string().trim().min(1).max(120),
  unit: z.string().trim().max(12).default("pcs"),
  quantity: z.number().positive("Quantity must be more than 0").max(1e7),
  rate: z.number().min(0).max(1e10),
  discount: z.number().min(0).max(1e10).default(0),
  taxRate: z.number().min(0).max(100).default(0),
  // A new item typed (or photographed) on the bill: remembered in Items for next time.
  barcode: z.string().trim().max(60).nullish(),
  photo: z.string().max(600_000).nullish(),
});

const saleSchema = z.object({
  customerId: z.string().nullish(),
  newCustomer: z
    .object({
      name: z.string().trim().min(1, "Enter customer name").max(100),
      phone: z.string().trim().max(20).optional(),
    })
    .nullish(),
  walkInName: z.string().trim().max(100).optional(),
  items: z.array(itemSchema).min(1, "Add at least one item").max(500),
  billDiscount: z.number().min(0).default(0),
  payments: z.array(z.object({ method: paymentMethod, amount: z.number().min(0) })).max(6).default([]),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
  notes: z.string().trim().max(500).optional(),
});

export type SaleInput = z.input<typeof saleSchema>;

export async function createSale(input: SaleInput): Promise<ActionState> {
  const { shop, user, role } = await requireShop("sales.create");
  const blocked = planBlock(shop, "bills");
  if (blocked) return blocked;
  const canAddItems = can(role, "inventory.manage");
  const parsed = saleSchema.safeParse(input);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;

  return guard(async () => {
    const productIds = d.items.map((i) => i.productId).filter((x): x is string => !!x);
    const products = await db.product.findMany({ where: { shopId: shop.id, id: { in: productIds } } });
    const byId = new Map(products.map((p) => [p.id, p]));
    if (products.length !== new Set(productIds).size) return { error: "Some items are no longer available. Refresh and try again." };

    // Without a GSTIN the shop cannot charge GST: every line is 0%.
    if (!shop.gstin) for (const it of d.items) it.taxRate = 0;
    const bill = computeBill(d.items, { billDiscount: d.billDiscount, pricesIncludeTax: shop.pricesIncludeTax });
    const received = round2(d.payments.reduce((s, p) => s + p.amount, 0));
    if (received > bill.total + 0.005 && !d.customerId && !d.newCustomer) {
      // Change handed back to a walk-in customer is not recorded as income.
      let excess = round2(received - bill.total);
      for (let i = d.payments.length - 1; i >= 0 && excess > 0; i--) {
        const cut = Math.min(d.payments[i].amount, excess);
        d.payments[i].amount = round2(d.payments[i].amount - cut);
        excess = round2(excess - cut);
      }
    }
    const payments = d.payments.filter((p) => p.amount > 0);
    const paidNow = round2(payments.reduce((s, p) => s + p.amount, 0));
    const hasCustomer = !!d.customerId || !!d.newCustomer;
    if (!hasCustomer && paidNow < bill.total - 0.005) {
      return { error: "Select or add a customer to give this bill on udhaar (credit)." };
    }
    if (paidNow < bill.total - 0.005 && !planState(shop).usable.includes("udhaar")) {
      return { error: "Udhaar is not in your plan. Take the full payment, or add Udhaar in Plan & services." };
    }

    const sale = await db.$transaction(
      async (tx) => {
        // Resolve customer
        let customerId = d.customerId ?? null;
        if (customerId) {
          const c = await tx.customer.findFirst({ where: { id: customerId, shopId: shop.id } });
          if (!c) throw new Error("Customer not found");
        } else if (d.newCustomer) {
          const phone = d.newCustomer.phone?.replace(/[^0-9+]/g, "") || null;
          const existing = phone ? await tx.customer.findFirst({ where: { shopId: shop.id, phone } }) : null;
          customerId =
            existing?.id ??
            (await tx.customer.create({ data: { shopId: shop.id, name: d.newCustomer.name, phone, shareToken: newToken() } })).id;
        }
        const customer = customerId ? await tx.customer.findUniqueOrThrow({ where: { id: customerId } }) : null;

        // Lines without an item: match an existing item by barcode or name, or remember it as a
        // new item (price saved for next time, stock not counted until the first Stock in).
        const resolved: (Product | undefined)[] = [];
        for (const it of d.items) {
          if (it.productId) {
            resolved.push(byId.get(it.productId));
            continue;
          }
          let p =
            (it.barcode ? await tx.product.findFirst({ where: { shopId: shop.id, barcode: it.barcode } }) : null) ??
            (await tx.product.findFirst({ where: { shopId: shop.id, isActive: true, name: { equals: it.name, mode: "insensitive" } } }));
          if (!p && canAddItems) {
            p = await tx.product.create({
              data: {
                shopId: shop.id,
                name: it.name,
                unit: it.unit,
                sellingPrice: it.rate,
                taxRate: it.taxRate,
                barcode: it.barcode || null,
                trackStock: false,
              },
            });
            if (it.photo) await storePhoto(tx, p.id, it.photo);
          }
          resolved.push(p ?? undefined);
        }

        // Atomic invoice number
        const [counter] = await tx.$queryRaw<{ no: number; prefix: string }[]>`
          UPDATE "Shop" SET "nextInvoiceNo" = "nextInvoiceNo" + 1 WHERE id = ${shop.id}
          RETURNING "nextInvoiceNo" - 1 AS no, "invoicePrefix" AS prefix`;
        const invoiceNo = `${counter.prefix}${String(counter.no).padStart(4, "0")}`;

        let cogs = 0;
        const items = d.items.map((it, i) => {
          const p = resolved[i];
          const unitCost = p ? num(p.costPrice) : 0;
          cogs += unitCost * it.quantity;
          const line = bill.lines[i];
          return {
            productId: p?.id ?? null,
            name: it.name,
            unit: it.unit,
            hsn: p?.hsn ?? null,
            quantity: round3(it.quantity),
            rate: it.rate,
            discount: line.discount,
            taxRate: it.taxRate,
            taxable: line.taxable,
            taxAmount: line.taxAmount,
            total: line.net,
            unitCost,
          };
        });

        const paid = Math.min(paidNow, bill.total);
        const sale = await tx.sale.create({
          data: {
            shopId: shop.id,
            invoiceNo,
            date: instantForDay(d.date, shop.timezone),
            customerId,
            customerName: customer?.name ?? d.walkInName ?? null,
            customerPhone: customer?.phone ?? null,
            subtotal: bill.subtotal,
            discount: bill.billDiscount,
            taxTotal: bill.taxTotal,
            roundOff: bill.roundOff,
            total: bill.total,
            paid,
            due: round2(bill.total - paid),
            status: payStatus(bill.total, paid),
            cogs: round2(cogs),
            notes: d.notes,
            shareToken: randomBytes(12).toString("base64url"),
            createdById: user.id,
            items: { create: items },
          },
        });

        for (const p of payments) {
          await tx.payment.create({
            data: {
              shopId: shop.id,
              direction: "IN",
              amount: p.amount,
              method: p.method,
              date: sale.date,
              customerId,
              saleId: sale.id,
              createdById: user.id,
            },
          });
        }

        for (const it of items) {
          if (!it.productId) continue;
          await moveStock(tx, {
            shopId: shop.id,
            productId: it.productId,
            type: "SALE",
            quantity: -it.quantity,
            unitCost: it.unitCost,
            saleId: sale.id,
            note: invoiceNo,
            userId: user.id,
          });
        }

        // Applies any advance the customer already has to this bill.
        if (customerId) await reallocateCustomer(tx, customerId);

        await logActivity(tx, {
          shopId: shop.id,
          userId: user.id,
          action: "sale.create",
          summary: `Bill ${invoiceNo} · ${formatMoney(bill.total)}${customer ? ` · ${customer.name}` : ""}`,
          entityId: sale.id,
        });
        return sale;
      },
      { timeout: 20000 },
    );

    revalidatePath("/sales");
    revalidatePath("/dashboard");
    revalidatePath("/inventory");
    return { ok: true, id: sale.id };
  });
}

/** Cancel a bill: puts stock back and removes payments taken on it. */
export async function deleteSale(saleId: string): Promise<ActionState> {
  const { shop, user } = await requireShop("sales.delete");
  const blocked = planBlock(shop, "bills");
  if (blocked) return blocked;
  const res = await guard(async () => {
    const sale = await db.sale.findFirst({ where: { id: saleId, shopId: shop.id }, include: { items: true } });
    if (!sale) return { error: "Bill not found" };
    await db.$transaction(
      async (tx) => {
        for (const it of sale.items) {
          if (!it.productId) continue;
          await moveStock(tx, {
            shopId: shop.id,
            productId: it.productId,
            type: "SALE_RETURN",
            quantity: num(it.quantity),
            unitCost: num(it.unitCost),
            note: `${sale.invoiceNo} cancelled`,
            userId: user.id,
          });
        }
        await tx.payment.deleteMany({ where: { saleId: sale.id } });
        await tx.sale.delete({ where: { id: sale.id } });
        if (sale.customerId) await reallocateCustomer(tx, sale.customerId);
        await logActivity(tx, {
          shopId: shop.id,
          userId: user.id,
          action: "sale.delete",
          summary: `Cancelled bill ${sale.invoiceNo} (${formatMoney(num(sale.total))})`,
        });
      },
      { timeout: 20000 },
    );
    return { ok: true };
  });
  if (!res.ok) return res;
  revalidatePath("/", "layout");
  redirect("/sales");
}
