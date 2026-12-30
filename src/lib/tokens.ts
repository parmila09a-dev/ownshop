import "server-only";
import { randomBytes } from "node:crypto";

/** Unguessable token for public links (invoices, customer pay pages). */
export function newToken(bytes = 16) {
  return randomBytes(bytes).toString("base64url");
}

/**
 * Customers created before pay pages existed (or by scripts) may have no link yet.
 * Give them one; returns id → token for the given customers.
 */
export async function ensureShareTokens(rows: { id: string; shareToken: string | null }[]) {
  const { db } = await import("./db");
  const out = new Map<string, string>();
  for (const r of rows) {
    if (r.shareToken) out.set(r.id, r.shareToken);
    else {
      const token = newToken();
      await db.customer.updateMany({ where: { id: r.id, shareToken: null }, data: { shareToken: token } });
      const fresh = await db.customer.findUnique({ where: { id: r.id }, select: { shareToken: true } });
      if (fresh?.shareToken) out.set(r.id, fresh.shareToken);
    }
  }
  return out;
}
