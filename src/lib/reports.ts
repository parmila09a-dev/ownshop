import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { db } from "./db";
import { num, round2 } from "./money";
import { eachDay } from "./dates";

type Range = { from: Date; to: Date };

// Timestamps are stored as UTC "timestamp without time zone"; convert to the
// shop's local day with (col AT TIME ZONE 'UTC') AT TIME ZONE tz.
const localDay = (col: Prisma.Sql, tz: string) =>
  Prisma.sql`to_char((${col} AT TIME ZONE 'UTC') AT TIME ZONE ${tz}, 'YYYY-MM-DD')`;

export type Summary = Awaited<ReturnType<typeof summary>>;

/** Headline P&L numbers for a period. */
export async function summary(shopId: string, r: Range) {
  const where = { shopId, date: { gte: r.from, lt: r.to } };
  const [sales, purchases, expenses, losses, received, paidOut] = await Promise.all([
    db.sale.aggregate({ where, _sum: { total: true, subtotal: true, taxTotal: true, cogs: true, discount: true, due: true }, _count: true }),
    db.purchase.aggregate({ where, _sum: { total: true }, _count: true }),
    db.expense.aggregate({ where, _sum: { amount: true }, _count: true }),
    db.$queryRaw<{ loss: Prisma.Decimal | null }[]>`
      SELECT -SUM(quantity * "unitCost") AS loss FROM "StockMovement"
      WHERE "shopId" = ${shopId} AND "createdAt" >= ${r.from} AND "createdAt" < ${r.to}
        AND type IN ('ADJUSTMENT_IN', 'ADJUSTMENT_OUT', 'DAMAGED', 'EXPIRED')`,
    db.payment.aggregate({ where: { ...where, direction: "IN" }, _sum: { amount: true } }),
    db.payment.aggregate({ where: { ...where, direction: "OUT" }, _sum: { amount: true } }),
  ]);
  const revenue = num(sales._sum.subtotal); // net of discounts, excluding tax
  const cogs = num(sales._sum.cogs);
  const grossProfit = round2(revenue - cogs);
  const expenseTotal = num(expenses._sum.amount);
  const stockLoss = round2(num(losses[0]?.loss));
  const netProfit = round2(grossProfit - expenseTotal - stockLoss);
  return {
    salesCount: sales._count,
    salesTotal: num(sales._sum.total),
    revenue,
    tax: num(sales._sum.taxTotal),
    discount: num(sales._sum.discount),
    creditGiven: num(sales._sum.due),
    cogs,
    grossProfit,
    grossMargin: revenue > 0 ? (grossProfit / revenue) * 100 : NaN,
    purchasesCount: purchases._count,
    purchasesTotal: num(purchases._sum.total),
    expenses: expenseTotal,
    expensesCount: expenses._count,
    stockLoss,
    netProfit,
    netMargin: revenue > 0 ? (netProfit / revenue) * 100 : NaN,
    received: num(received._sum.amount),
    paidOut: num(paidOut._sum.amount),
    avgBill: sales._count ? num(sales._sum.total) / sales._count : 0,
  };
}

/** One row per local day: sales total, gross profit, bills, expenses. */
export async function dailySeries(shopId: string, tz: string, r: Range & { fromKey: string; toKey: string }) {
  const [salesRows, expenseRows] = await Promise.all([
    db.$queryRaw<{ day: string; total: Prisma.Decimal; profit: Prisma.Decimal; bills: bigint }[]>`
      SELECT ${localDay(Prisma.sql`date`, tz)} AS day, SUM(total) AS total, SUM(subtotal - cogs) AS profit, COUNT(*) AS bills
      FROM "Sale" WHERE "shopId" = ${shopId} AND date >= ${r.from} AND date < ${r.to}
      GROUP BY 1`,
    db.$queryRaw<{ day: string; amount: Prisma.Decimal }[]>`
      SELECT ${localDay(Prisma.sql`date`, tz)} AS day, SUM(amount) AS amount
      FROM "Expense" WHERE "shopId" = ${shopId} AND date >= ${r.from} AND date < ${r.to}
      GROUP BY 1`,
  ]);
  const s = new Map(salesRows.map((x) => [x.day, x]));
  const e = new Map(expenseRows.map((x) => [x.day, num(x.amount)]));
  return eachDay(r.fromKey, r.toKey).map((day) => ({
    day,
    sales: round2(num(s.get(day)?.total)),
    profit: round2(num(s.get(day)?.profit)),
    bills: Number(s.get(day)?.bills ?? 0),
    expenses: round2(e.get(day) ?? 0),
  }));
}

export async function topProducts(shopId: string, r: Range, orderBy: "revenue" | "profit" | "qty" = "revenue", limit = 5) {
  const order = { revenue: Prisma.sql`revenue`, profit: Prisma.sql`profit`, qty: Prisma.sql`qty` }[orderBy];
  const rows = await db.$queryRaw<
    { productId: string | null; name: string; unit: string; qty: Prisma.Decimal; revenue: Prisma.Decimal; profit: Prisma.Decimal }[]
  >`
    SELECT si."productId", MIN(si.name) AS name, MIN(si.unit) AS unit, SUM(si.quantity) AS qty,
           SUM(si.taxable) AS revenue, SUM(si.taxable - si."unitCost" * si.quantity) AS profit
    FROM "SaleItem" si JOIN "Sale" s ON s.id = si."saleId"
    WHERE s."shopId" = ${shopId} AND s.date >= ${r.from} AND s.date < ${r.to}
    GROUP BY si."productId", CASE WHEN si."productId" IS NULL THEN si.name END
    ORDER BY ${order} DESC NULLS LAST
    LIMIT ${limit}`;
  return rows.map((x) => ({
    productId: x.productId,
    name: x.name,
    unit: x.unit,
    qty: num(x.qty),
    revenue: round2(num(x.revenue)),
    profit: round2(num(x.profit)),
  }));
}

export async function paymentMix(shopId: string, r: Range) {
  const rows = await db.payment.groupBy({
    by: ["method"],
    where: { shopId, direction: "IN", date: { gte: r.from, lt: r.to } },
    _sum: { amount: true },
  });
  return rows.map((x) => ({ method: x.method, amount: num(x._sum.amount) })).sort((a, b) => b.amount - a.amount);
}

export async function expenseBreakdown(shopId: string, r: Range) {
  const rows = await db.expense.groupBy({
    by: ["category"],
    where: { shopId, date: { gte: r.from, lt: r.to } },
    _sum: { amount: true },
  });
  return rows.map((x) => ({ category: x.category, amount: num(x._sum.amount) })).sort((a, b) => b.amount - a.amount);
}

/** Stock valued at cost (only positive stock counts). */
export async function stockValue(shopId: string) {
  const [row] = await db.$queryRaw<{ value: Prisma.Decimal | null; retail: Prisma.Decimal | null; items: bigint }[]>`
    SELECT SUM(GREATEST(stock, 0) * "costPrice") AS value, SUM(GREATEST(stock, 0) * "sellingPrice") AS retail, COUNT(*) AS items
    FROM "Product" WHERE "shopId" = ${shopId} AND "isActive" = true`;
  return { value: round2(num(row?.value)), retail: round2(num(row?.retail)), items: Number(row?.items ?? 0) };
}

export async function lowStock(shopId: string, shopDefault: number, limit = 50) {
  const rows = await db.$queryRaw<{ id: string; name: string; unit: string; stock: Prisma.Decimal; threshold: Prisma.Decimal; imageVersion: number }[]>`
    SELECT id, name, unit, stock, "imageVersion", COALESCE("lowStockAt", ${shopDefault}) AS threshold
    FROM "Product"
    WHERE "shopId" = ${shopId} AND "isActive" = true AND "trackStock" = true AND stock <= COALESCE("lowStockAt", ${shopDefault})
    ORDER BY stock ASC, name ASC
    LIMIT ${limit}`;
  return rows.map((r) => ({ id: r.id, name: r.name, unit: r.unit, stock: num(r.stock), threshold: num(r.threshold), imageVersion: r.imageVersion }));
}

export async function expiringSoon(shopId: string, days: number, limit = 20) {
  const until = new Date(Date.now() + days * 86400000);
  return db.product.findMany({
    where: { shopId, isActive: true, expiryDate: { not: null, lte: until }, stock: { gt: 0 } },
    orderBy: { expiryDate: "asc" },
    take: limit,
    select: { id: true, name: true, expiryDate: true, stock: true, unit: true },
  });
}

/**
 * Money that came in during a period, split the way a shopkeeper counts it:
 * paid at the counter (by method) versus old udhaar collected later.
 */
export async function moneyIn(shopId: string, r: Range) {
  const rows = await db.payment.groupBy({
    by: ["method", "saleId"],
    where: { shopId, direction: "IN", date: { gte: r.from, lt: r.to } },
    _sum: { amount: true },
  });
  const atBilling = { CASH: 0, UPI: 0, CARD: 0, OTHER: 0 };
  let collected = 0;
  for (const x of rows) {
    const amt = num(x._sum.amount);
    if (x.saleId) {
      const k = x.method === "CASH" || x.method === "UPI" || x.method === "CARD" ? x.method : "OTHER";
      atBilling[k] = round2(atBilling[k] + amt);
    } else collected = round2(collected + amt);
  }
  return { atBilling, collected };
}

export async function activeProductCount(shopId: string) {
  return db.product.count({ where: { shopId, isActive: true } });
}
