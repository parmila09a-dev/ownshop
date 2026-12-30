"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { planBlock } from "@/lib/plan-gate";
import { requireShop } from "@/lib/auth";
import {
  dayKeySchema,
  formObject,
  guard,
  money,
  optionalMoney,
  optionalText,
  paymentMethod,
  phone,
  zodErrors,
  type ActionState,
} from "@/lib/forms";
import { logActivity } from "@/lib/activity";
import { reallocateCustomer, reallocateSupplier } from "@/lib/ledger";
import { instantForDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";
import { newToken } from "@/lib/tokens";

type Kind = "customer" | "supplier";

const partySchema = z.object({
  name: z.string().trim().min(1, "Enter a name").max(100),
  phone,
  email: z.email("Enter a valid email").optional(),
  address: optionalText,
  gstin: z.string().trim().toUpperCase().max(15).optional(),
  openingBalance: z.coerce.number().min(-1e11).max(1e11).optional(),
  creditLimit: optionalMoney,
  notes: optionalText,
});

export async function saveParty(kind: Kind, _: ActionState, fd: FormData): Promise<ActionState> {
  const { shop, user } = await requireShop("parties.manage");
  const blocked = kind === "customer" ? planBlock(shop, "udhaar", "bills") : planBlock(shop, "suppliers", "items");
  if (blocked) return blocked;
  const raw = formObject(fd);
  const parsed = partySchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  const data = {
    name: d.name,
    phone: d.phone ? d.phone.replace(/[^0-9+]/g, "") : null,
    email: d.email ?? null,
    address: d.address ?? null,
    gstin: d.gstin ?? null,
    notes: d.notes ?? null,
    openingBalance: d.openingBalance ?? 0,
  };
  let id = raw.id ?? "";
  const res = await guard(async () => {
    await db.$transaction(async (tx) => {
      if (kind === "customer") {
        const row = id
          ? await tx.customer.update({ where: { id, shopId: shop.id }, data: { ...data, creditLimit: d.creditLimit ?? null } })
          : await tx.customer.create({ data: { ...data, creditLimit: d.creditLimit ?? null, shopId: shop.id, shareToken: newToken() } });
        if (id) await reallocateCustomer(tx, row.id);
        id = row.id;
      } else {
        const row = id
          ? await tx.supplier.update({ where: { id, shopId: shop.id }, data })
          : await tx.supplier.create({ data: { ...data, shopId: shop.id } });
        if (id) await reallocateSupplier(tx, row.id);
        id = row.id;
      }
      await logActivity(tx, {
        shopId: shop.id,
        userId: user.id,
        action: `${kind}.${raw.id ? "update" : "create"}`,
        summary: `${raw.id ? "Updated" : "Added"} ${kind} ${d.name}`,
        entityId: id,
      });
    });
    return { ok: true, id };
  });
  if (!res.ok) return res;
  const base = kind === "customer" ? "/customers" : "/suppliers";
  revalidatePath(base);
  if (raw.redirect === "none") return res;
  redirect(`${base}/${id}`);
}

export async function deleteParty(kind: Kind, id: string): Promise<ActionState> {
  const { shop, user } = await requireShop("parties.manage");
  const blocked = kind === "customer" ? planBlock(shop, "udhaar", "bills") : planBlock(shop, "suppliers", "items");
  if (blocked) return blocked;
  return guard(async () => {
    if (kind === "customer") {
      const c = await db.customer.findFirst({ where: { id, shopId: shop.id }, include: { _count: { select: { sales: true, payments: true } } } });
      if (!c) return { error: "Not found" };
      if (c._count.sales || c._count.payments) return { error: "This customer has bills or payments, so it cannot be deleted." };
      await db.customer.delete({ where: { id } });
    } else {
      const s = await db.supplier.findFirst({ where: { id, shopId: shop.id }, include: { _count: { select: { purchases: true, payments: true } } } });
      if (!s) return { error: "Not found" };
      if (s._count.purchases || s._count.payments) return { error: "This supplier has purchases or payments, so it cannot be deleted." };
      await db.supplier.delete({ where: { id } });
    }
    await logActivity(db, { shopId: shop.id, userId: user.id, action: `${kind}.delete`, summary: `Deleted a ${kind}` });
    const base = kind === "customer" ? "/customers" : "/suppliers";
    revalidatePath(base);
    redirect(base);
  });
}

const paymentSchema = z.object({
  partyId: z.string().min(1),
  amount: money.refine((v) => v > 0, "Enter an amount"),
  method: paymentMethod.default("CASH"),
  date: dayKeySchema,
  reference: optionalText,
  note: optionalText,
});

/** Record money received from a customer or paid to a supplier. */
export async function recordPayment(kind: Kind, _: ActionState, fd: FormData): Promise<ActionState> {
  const { shop, user } = await requireShop("payments.manage");
  const blocked = kind === "customer" ? planBlock(shop, "udhaar", "bills") : planBlock(shop, "suppliers", "items");
  if (blocked) return blocked;
  const raw = formObject(fd);
  const parsed = paymentSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  return guard(async () => {
    await db.$transaction(async (tx) => {
      const party =
        kind === "customer"
          ? await tx.customer.findFirst({ where: { id: d.partyId, shopId: shop.id } })
          : await tx.supplier.findFirst({ where: { id: d.partyId, shopId: shop.id } });
      if (!party) throw new Error("Not found");
      await tx.payment.create({
        data: {
          shopId: shop.id,
          direction: kind === "customer" ? "IN" : "OUT",
          amount: d.amount,
          method: d.method,
          date: instantForDay(d.date, shop.timezone),
          reference: d.reference,
          note: d.note,
          createdById: user.id,
          ...(kind === "customer" ? { customerId: party.id } : { supplierId: party.id }),
        },
      });
      if (kind === "customer") await reallocateCustomer(tx, party.id);
      else await reallocateSupplier(tx, party.id);
      await logActivity(tx, {
        shopId: shop.id,
        userId: user.id,
        action: kind === "customer" ? "payment.in" : "payment.out",
        summary:
          kind === "customer"
            ? `Received ${formatMoney(d.amount)} from ${party.name}`
            : `Paid ${formatMoney(d.amount)} to ${party.name}`,
        entityId: party.id,
      });
    });
    revalidatePath(kind === "customer" ? `/customers/${d.partyId}` : `/suppliers/${d.partyId}`);
    revalidatePath("/udhaar");
    revalidatePath("/dashboard");
    if (kind === "supplier") revalidatePath("/purchases", "layout");
    else revalidatePath("/sales", "layout");
    return { ok: true, message: "Payment recorded" };
  });
}

export async function deletePayment(paymentId: string): Promise<ActionState> {
  const { shop, user } = await requireShop("payments.manage");
  const blocked = planBlock(shop, "udhaar", "suppliers", "items");
  if (blocked) return blocked;
  return guard(async () => {
    const p = await db.payment.findFirst({ where: { id: paymentId, shopId: shop.id } });
    if (!p) return { error: "Payment not found" };
    await db.$transaction(async (tx) => {
      await tx.payment.delete({ where: { id: p.id } });
      if (p.customerId) await reallocateCustomer(tx, p.customerId);
      if (p.supplierId) await reallocateSupplier(tx, p.supplierId);
      if (p.saleId && !p.customerId) {
        // Walk-in bill: recompute paid directly.
        const sale = await tx.sale.findUniqueOrThrow({ where: { id: p.saleId }, include: { payments: true } });
        const paid = sale.payments.reduce((s, x) => s + Number(x.amount), 0);
        const total = Number(sale.total);
        await tx.sale.update({
          where: { id: sale.id },
          data: { paid, due: total - paid, status: paid >= total ? "PAID" : paid > 0 ? "PARTIAL" : "UNPAID" },
        });
      }
      await logActivity(tx, {
        shopId: shop.id,
        userId: user.id,
        action: "payment.delete",
        summary: `Deleted a payment of ${formatMoney(p.amount.toNumber())}`,
      });
    });
    revalidatePath("/", "layout");
    return { ok: true, message: "Payment deleted" };
  });
}
