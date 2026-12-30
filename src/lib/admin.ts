import "server-only";
import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { db, type Tx } from "./db";

/**
 * Platform admin auth — completely separate from shop logins:
 * its own users table, its own sessions and its own cookie (scoped to /admin).
 */
export const ADMIN_COOKIE = "os_admin";
const SESSION_HOURS = 12;

const hashToken = (t: string) => createHash("sha256").update(t).digest("hex");

export async function createAdminSession(adminId: string) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_HOURS * 3600 * 1000);
  const h = await headers();
  await db.adminSession.create({
    data: {
      id: hashToken(token),
      adminId,
      expiresAt,
      ip: h.get("x-forwarded-for")?.split(",")[0]?.trim() || h.get("x-real-ip") || null,
      userAgent: h.get("user-agent")?.slice(0, 200) ?? null,
    },
  });
  await db.adminUser.update({ where: { id: adminId }, data: { lastLoginAt: new Date() } });
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/admin",
    expires: expiresAt,
  });
}

export async function destroyAdminSession() {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (token) await db.adminSession.deleteMany({ where: { id: hashToken(token) } });
  jar.delete({ name: ADMIN_COOKIE, path: "/admin" });
}

/** Signed-in admin, or null. Memoised per request. */
export const getAdmin = cache(async () => {
  const jar = await cookies();
  const token = jar.get(ADMIN_COOKIE)?.value;
  if (!token) return null;
  const s = await db.adminSession.findUnique({
    where: { id: hashToken(token) },
    include: { admin: { select: { id: true, name: true, email: true, active: true } } },
  });
  if (!s || s.expiresAt < new Date() || !s.admin.active) return null;
  return s.admin;
});

/** Every admin page and action calls this first. */
export async function requireAdmin() {
  const admin = await getAdmin();
  if (!admin) redirect("/admin/login");
  return admin;
}

export async function adminLog(
  tx: Pick<Tx, "adminLog"> | typeof db,
  a: { adminId: string; action: string; summary: string; shopId?: string | null },
) {
  await tx.adminLog.create({ data: { ...a, shopId: a.shopId ?? null } });
}

/** First admin can only be created with the secret ADMIN_SETUP_KEY from .env, and only once. */
export function setupKeyMatches(typed: string) {
  const key = process.env.ADMIN_SETUP_KEY?.trim();
  if (!key || key.length < 8) return false;
  const a = Buffer.from(createHash("sha256").update(typed).digest("hex"));
  const b = Buffer.from(createHash("sha256").update(key).digest("hex"));
  return timingSafeEqual(a, b);
}

export function setupKeyConfigured() {
  const key = process.env.ADMIN_SETUP_KEY?.trim();
  return !!key && key.length >= 8;
}
