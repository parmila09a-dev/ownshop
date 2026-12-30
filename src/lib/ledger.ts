import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db, type Tx } from "./db";
import { num, round2 } from "./money";
import { allocate } from "./allocate";

// Udhaar (credit) bookkeeping.
//
// A party's balance is always   opening + Σ bills − Σ payments   (customers: +
// means they owe us; suppliers: + means we owe them). Per-bill paid/due is a
// derived allocation, rebuilt from scratch whenever something changes:
//   1. payments taken on a bill count towards that bill first;
//   2. all other payments (and any opening advance) form a pool that clears the
//      opening balance, then the oldest unpaid bills first (FIFO).

export async function reallocateCustomer(tx: Tx, customerId: string) {
  const customer = await tx.customer.findUniqueOrThrow({ where: { id: customerId } });
  const [sales, payments] = await Promise.all([
    tx.sale.findMany({ where: { customerId }, orderBy: [{ date: "asc" }, { createdAt: "asc" }], select: { id: true, total: true, paid: true } }),
    tx.payment.findMany({ where: { customerId, direction: "IN" }, select: { amount: true, saleId: true } }),
  ]);
  const direct = new Map<string, number>();
  let pool = 0;
  for (const p of payments) {
    if (p.saleId && sales.some((s) => s.id === p.saleId)) direct.set(p.saleId, (direct.get(p.saleId) ?? 0) + num(p.amount));
    else pool += num(p.amount);
  }
  const result = allocate(
    num(customer.openingBalance),
    sales.map((s) => ({ id: s.id, total: num(s.total), direct: direct.get(s.id) ?? 0 })),
    pool,
  );
  for (const r of result) {
    const before = sales.find((s) => s.id === r.id)!;
    if (num(before.paid) !== r.paid) {
      await tx.sale.update({ where: { id: r.id }, data: { paid: r.paid, due: r.due, status: r.status } });
    }
  }
}

export async function reallocateSupplier(tx: Tx, supplierId: string) {
  const supplier = await tx.supplier.findUniqueOrThrow({ where: { id: supplierId } });
  const [purchases, payments] = await Promise.all([
    tx.purchase.findMany({ where: { supplierId }, orderBy: [{ date: "asc" }, { createdAt: "asc" }], select: { id: true, total: true, paid: true } }),
    tx.payment.findMany({ where: { supplierId, direction: "OUT" }, select: { amount: true, purchaseId: true } }),
  ]);
  const direct = new Map<string, number>();
  let pool = 0;
  for (const p of payments) {
    if (p.purchaseId && purchases.some((s) => s.id === p.purchaseId))
      direct.set(p.purchaseId, (direct.get(p.purchaseId) ?? 0) + num(p.amount));
    else pool += num(p.amount);
  }
  const result = allocate(
    num(supplier.openingBalance),
    purchases.map((s) => ({ id: s.id, total: num(s.total), direct: direct.get(s.id) ?? 0 })),
    pool,
  );
  for (const r of result) {
    const before = purchases.find((s) => s.id === r.id)!;
    if (num(before.paid) !== r.paid) {
      await tx.purchase.update({ where: { id: r.id }, data: { paid: r.paid, due: r.due, status: r.status } });
    }
  }
}

/** Balance per customer (+ = customer owes the shop). */
export async function customerBalances(shopId: string, ids?: string[]) {
  const rows = await db.$queryRaw<{ id: string; balance: Prisma.Decimal }[]>`
    SELECT c.id,
      c."openingBalance"
      + COALESCE((SELECT SUM(s.total) FROM "Sale" s WHERE s."customerId" = c.id), 0)
      - COALESCE((SELECT SUM(p.amount) FROM "Payment" p WHERE p."customerId" = c.id AND p.direction = 'IN'), 0) AS balance
    FROM "Customer" c
    WHERE c."shopId" = ${shopId} ${ids ? Prisma.sql`AND c.id IN (${Prisma.join(ids.length ? ids : [""])})` : Prisma.empty}`;
  return new Map(rows.map((r) => [r.id, round2(num(r.balance))]));
}

/** Balance per supplier (+ = shop owes the supplier). */
export async function supplierBalances(shopId: string, ids?: string[]) {
  const rows = await db.$queryRaw<{ id: string; balance: Prisma.Decimal }[]>`
    SELECT su.id,
      su."openingBalance"
      + COALESCE((SELECT SUM(pu.total) FROM "Purchase" pu WHERE pu."supplierId" = su.id), 0)
      - COALESCE((SELECT SUM(p.amount) FROM "Payment" p WHERE p."supplierId" = su.id AND p.direction = 'OUT'), 0) AS balance
    FROM "Supplier" su
    WHERE su."shopId" = ${shopId} ${ids ? Prisma.sql`AND su.id IN (${Prisma.join(ids.length ? ids : [""])})` : Prisma.empty}`;
  return new Map(rows.map((r) => [r.id, round2(num(r.balance))]));
}

export async function totalReceivable(shopId: string) {
  const m = await customerBalances(shopId);
  let sum = 0;
  let count = 0;
  for (const v of m.values()) if (v > 0.005) { sum += v; count++; }
  return { amount: round2(sum), count };
}

export async function totalPayable(shopId: string) {
  const m = await supplierBalances(shopId);
  let sum = 0;
  let count = 0;
  for (const v of m.values()) if (v > 0.005) { sum += v; count++; }
  return { amount: round2(sum), count };
}
