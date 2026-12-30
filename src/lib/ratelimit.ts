import "server-only";
import { headers } from "next/headers";
import { db } from "./db";

const WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILS_PER_KEY = 5;
export const MAX_FAILS_PER_IP = 20;

/** Best-effort client IP (first hop of x-forwarded-for). */
export async function clientIp() {
  const h = await headers();
  return h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null;
}

/** True when this login name or IP has failed too often in the last 15 minutes. */
export async function isLocked(key: string, ip: string | null) {
  const since = new Date(Date.now() - WINDOW_MS);
  const [byKey, byIp] = await Promise.all([
    db.loginAttempt.count({ where: { key, success: false, createdAt: { gte: since } } }),
    ip ? db.loginAttempt.count({ where: { ip, success: false, createdAt: { gte: since } } }) : Promise.resolve(0),
  ]);
  return byKey >= MAX_FAILS_PER_KEY || byIp >= MAX_FAILS_PER_IP;
}

export async function recordAttempt(key: string, ip: string | null, success: boolean) {
  await db.loginAttempt.create({ data: { key, ip, success } });
  // Now and then, drop rows older than a week so the table stays small.
  if (Math.random() < 0.02) {
    await db.loginAttempt.deleteMany({ where: { createdAt: { lt: new Date(Date.now() - 7 * 86400000) } } });
  }
}
