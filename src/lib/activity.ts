import "server-only";
import type { Tx } from "./db";

export async function logActivity(
  tx: Pick<Tx, "activityLog">,
  a: { shopId: string; userId?: string; action: string; summary: string; entityId?: string },
) {
  await tx.activityLog.create({ data: a });
}
