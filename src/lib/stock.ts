import "server-only";
import type { StockMovementType } from "@/generated/prisma/client";
import type { Tx } from "./db";
import { num, round2, round3 } from "./money";

type Move = {
  shopId: string;
  productId: string;
  type: StockMovementType;
  quantity: number; // signed: + into stock, − out of stock
  unitCost?: number; // defaults to the product's current cost
  saleId?: string;
  purchaseId?: string;
  note?: string | null;
  userId?: string;
};

/**
 * Apply a stock change atomically and record it in the stock ledger.
 * Items added while billing start with trackStock = false: selling them does not
 * touch stock (we never knew how many there were). The first Stock in, opening
 * stock or adjustment switches counting on. Returns null when nothing moved.
 */
export async function moveStock(tx: Tx, m: Move) {
  const current = await tx.product.findUniqueOrThrow({ where: { id: m.productId, shopId: m.shopId }, select: { trackStock: true } });
  if (!current.trackStock && (m.type === "SALE" || m.type === "SALE_RETURN")) return null;
  const product = await tx.product.update({
    where: { id: m.productId, shopId: m.shopId },
    data: { stock: { increment: round3(m.quantity) }, ...(current.trackStock ? {} : { trackStock: true }) },
    select: { stock: true, costPrice: true },
  });
  await tx.stockMovement.create({
    data: {
      shopId: m.shopId,
      productId: m.productId,
      type: m.type,
      quantity: round3(m.quantity),
      unitCost: round2(m.unitCost ?? num(product.costPrice)),
      balance: product.stock,
      saleId: m.saleId,
      purchaseId: m.purchaseId,
      note: m.note ?? null,
      userId: m.userId,
    },
  });
  return num(product.stock);
}

/** Weighted-average cost after receiving `qty` units at `unitCost`. */
export function averageCost(currentStock: number, currentCost: number, qty: number, unitCost: number) {
  const base = Math.max(currentStock, 0);
  if (base + qty <= 0) return round2(unitCost);
  return round2((base * currentCost + qty * unitCost) / (base + qty));
}
