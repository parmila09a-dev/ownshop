import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { db } from "./db";
import type { MemberRole } from "@/generated/prisma/client";

export const SESSION_COOKIE = "os_session";
const SESSION_DAYS = 30;

export async function hashPassword(password: string) {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(password: string, hash: string) {
  return bcrypt.compare(password, hash);
}

function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

export async function createSession(userId: string, shopId?: string | null) {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 3600 * 1000);
  await db.session.create({ data: { id: hashToken(token), userId, shopId: shopId ?? null, expiresAt } });
  const jar = await cookies();
  jar.set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await db.session.deleteMany({ where: { id: hashToken(token) } });
  jar.delete(SESSION_COOKIE);
}

/** Current session + user, or null. Memoised per request. */
export const getSession = cache(async () => {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { id: hashToken(token) },
    include: { user: { select: { id: true, name: true, phone: true, email: true, loginId: true } } },
  });
  if (!session || session.expiresAt < new Date()) return null;
  return session;
});

export async function setActiveShop(shopId: string) {
  const session = await getSession();
  if (!session) return;
  await db.session.update({ where: { id: session.id }, data: { shopId } });
}

export type ShopContext = NonNullable<Awaited<ReturnType<typeof loadContext>>>;

const loadContext = cache(async () => {
  const session = await getSession();
  if (!session) return null;
  const memberships = await db.shopMember.findMany({
    where: { userId: session.userId, active: true },
    include: { shop: true },
    orderBy: { createdAt: "asc" },
  });
  const member = memberships.find((m) => m.shopId === session.shopId) ?? memberships[0] ?? null;
  return {
    session,
    user: session.user,
    member,
    shop: member?.shop ?? null,
    role: member?.role ?? null,
    shops: memberships.map((m) => ({ id: m.shop.id, name: m.shop.name, role: m.role })),
  };
});

/** Signed-in user, redirecting to login otherwise. */
export async function requireUser() {
  const ctx = await loadContext();
  if (!ctx) redirect("/login");
  return ctx;
}

/** Signed-in user with an active shop (and optional permission). */
export async function requireShop(permission?: Permission) {
  const ctx = await requireUser();
  if (!ctx.shop || !ctx.role) redirect("/onboarding");
  if (permission && !can(ctx.role, permission)) {
    throw new Error("You do not have permission to do this.");
  }
  return { ...ctx, shop: ctx.shop, role: ctx.role };
}

// ───────────── Permissions ─────────────

export type Permission =
  | "sales.create"
  | "sales.delete"
  | "purchases.manage"
  | "inventory.manage"
  | "parties.manage"
  | "payments.manage"
  | "expenses.manage"
  | "reports.view"
  | "settings.manage";

const ROLE_PERMISSIONS: Record<MemberRole, Permission[] | "all"> = {
  OWNER: "all",
  MANAGER: [
    "sales.create",
    "sales.delete",
    "purchases.manage",
    "inventory.manage",
    "parties.manage",
    "payments.manage",
    "expenses.manage",
    "reports.view",
  ],
  CASHIER: ["sales.create", "parties.manage", "payments.manage"],
  STAFF: ["sales.create"],
};

export function can(role: MemberRole, permission: Permission) {
  const allowed = ROLE_PERMISSIONS[role];
  return allowed === "all" || allowed.includes(permission);
}
