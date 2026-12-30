"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db, type Tx } from "@/lib/db";
import { hashPassword, verifyPassword } from "@/lib/auth";
import { formObject, guard, zodErrors, type ActionState } from "@/lib/forms";
import { clientIp, isLocked, recordAttempt } from "@/lib/ratelimit";
import {
  adminLog,
  createAdminSession,
  destroyAdminSession,
  requireAdmin,
  setupKeyMatches,
} from "@/lib/admin";
import { PLAN_MONTHS, isServiceKey, quote, serviceName } from "@/lib/plans";

const email = z
  .email("Enter a valid email")
  .transform((s) => s.toLowerCase().trim());
const strongPassword = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(100)
  .refine((p) => /[A-Za-z]/.test(p) && /[0-9]/.test(p), "Use letters and numbers");

// ───────────── Login / setup / logout ─────────────

export async function adminLogin(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z.object({ email, password: z.string().min(1, "Enter your password") }).safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const key = `admin:${parsed.data.email}`;
  const ip = await clientIp();
  if (await isLocked(key, ip)) return { error: "Too many wrong tries. Wait 15 minutes and try again." };
  const admin = await db.adminUser.findUnique({ where: { email: parsed.data.email } });
  if (!admin || !admin.active || !(await verifyPassword(parsed.data.password, admin.passwordHash))) {
    await recordAttempt(key, ip, false);
    return { error: "Wrong email or password." };
  }
  await recordAttempt(key, ip, true);
  await createAdminSession(admin.id);
  await adminLog(db, { adminId: admin.id, action: "admin.login", summary: `Signed in${ip ? ` from ${ip}` : ""}` });
  redirect("/admin");
}

export async function adminSetup(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = z
    .object({
      name: z.string().trim().min(2, "Enter your name").max(80),
      email,
      password: strongPassword,
      setupKey: z.string().min(1, "Enter the setup key from your .env file"),
    })
    .safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const ip = await clientIp();
  if (await isLocked("admin:setup", ip)) return { error: "Too many wrong tries. Wait 15 minutes." };
  if ((await db.adminUser.count()) > 0) return { error: "Admin is already set up. Please log in." };
  if (!setupKeyMatches(parsed.data.setupKey)) {
    await recordAttempt("admin:setup", ip, false);
    return { fieldErrors: { setupKey: "Setup key does not match ADMIN_SETUP_KEY in .env" }, error: "Setup key is wrong." };
  }
  const admin = await db.adminUser.create({
    data: { name: parsed.data.name, email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password) },
  });
  await createAdminSession(admin.id);
  await adminLog(db, { adminId: admin.id, action: "admin.setup", summary: "Created the first admin account" });
  redirect("/admin");
}

export async function adminLogout() {
  await destroyAdminSession();
  redirect("/admin/login");
}

// ───────────── Payments ─────────────

/** Turn a plan on: paid services + end date (extends from the current end date when still running). */
async function applyPlan(tx: Tx, shopId: string, services: string[], months: number) {
  const shop = await tx.shop.findUniqueOrThrow({ where: { id: shopId } });
  const now = new Date();
  const from = shop.paidUntil && shop.paidUntil > now ? shop.paidUntil : now;
  const until = new Date(from);
  until.setMonth(until.getMonth() + months);
  await tx.shop.update({
    where: { id: shopId },
    data: {
      paidServices: services,
      paidUntil: until,
      services: [...new Set([...shop.services, ...services])],
    },
  });
  return { shop, until };
}

export async function decidePlanRequest(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const approve = fd.get("decision") === "approve";
  const note = String(fd.get("note") ?? "").trim().slice(0, 200) || null;
  if (!approve && !note) return { error: "Write why you are rejecting it (the shop sees this)." };
  return guard(async () => {
    await db.$transaction(async (tx) => {
      const req = await tx.planRequest.findUnique({ where: { id }, include: { shop: { select: { name: true } } } });
      if (!req || req.status !== "PENDING") throw new Error("This request was already handled.");
      await tx.planRequest.update({
        where: { id },
        data: { status: approve ? "APPROVED" : "REJECTED", decidedBy: admin.id, decidedAt: new Date(), note },
      });
      let summary = `Rejected ₹${req.amount} from ${req.shop.name}: ${note}`;
      if (approve) {
        const { until } = await applyPlan(tx, req.shopId, req.services, req.months);
        summary = `Approved ₹${req.amount} from ${req.shop.name} · ${req.months} mo · till ${until.toISOString().slice(0, 10)}`;
      }
      await adminLog(tx, { adminId: admin.id, action: approve ? "payment.approve" : "payment.reject", summary, shopId: req.shopId });
    });
    revalidatePath("/admin", "layout");
    return { ok: true, message: approve ? "Approved — plan is on" : "Rejected" };
  });
}

// ───────────── Shop actions ─────────────

const shopId = z.string().min(1);

/** Give a plan by hand, e.g. paid in cash. Recorded as an approved payment. */
export async function grantPlan(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const services = [...new Set(fd.getAll("services").map(String).filter(isServiceKey))];
  const parsed = z
    .object({
      shopId,
      months: z.coerce.number().refine((m) => (PLAN_MONTHS as readonly number[]).includes(m), "Pick months"),
      amount: z.coerce.number().min(0, "Cannot be negative").max(1e7).optional(),
      note: z.string().trim().max(200).optional(),
    })
    .safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  if (services.length === 0) return { error: "Pick at least one service." };
  const d = parsed.data;
  const amount = d.amount ?? quote(services, d.months).total;
  return guard(async () => {
    await db.$transaction(async (tx) => {
      const { shop, until } = await applyPlan(tx, d.shopId, services, d.months);
      await tx.planRequest.create({
        data: {
          shopId: d.shopId,
          services,
          months: d.months,
          amount,
          reference: "Manual",
          status: "APPROVED",
          decidedBy: admin.id,
          decidedAt: new Date(),
          note: d.note ?? "Given by admin",
        },
      });
      await adminLog(tx, {
        adminId: admin.id,
        action: "plan.grant",
        summary: `Gave ${shop.name} ${d.months} mo (${services.map(serviceName).join(", ")}) for ₹${amount} · till ${until.toISOString().slice(0, 10)}`,
        shopId: d.shopId,
      });
    });
    revalidatePath("/admin", "layout");
    return { ok: true, message: "Plan given" };
  });
}

export async function extendTrial(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = z.object({ shopId, days: z.coerce.number().int().min(1, "At least 1 day").max(365) }).safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  return guard(async () => {
    const shop = await db.shop.findUniqueOrThrow({ where: { id: parsed.data.shopId } });
    const now = new Date();
    const from = shop.trialEndsAt > now ? shop.trialEndsAt : now;
    const until = new Date(from.getTime() + parsed.data.days * 86400000);
    await db.shop.update({ where: { id: shop.id }, data: { trialEndsAt: until } });
    await adminLog(db, {
      adminId: admin.id,
      action: "trial.extend",
      summary: `Extended ${shop.name}'s trial by ${parsed.data.days} days · till ${until.toISOString().slice(0, 10)}`,
      shopId: shop.id,
    });
    revalidatePath("/admin", "layout");
    return { ok: true, message: `Trial extended by ${parsed.data.days} days` };
  });
}

export async function setSuspended(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = z
    .object({ shopId, suspend: z.enum(["yes", "no"]), reason: z.string().trim().max(200).optional() })
    .safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const suspend = parsed.data.suspend === "yes";
  if (suspend && !parsed.data.reason) return { fieldErrors: { reason: "Write a reason" }, error: "Write a reason." };
  return guard(async () => {
    const shop = await db.shop.update({
      where: { id: parsed.data.shopId },
      data: suspend ? { suspendedAt: new Date(), suspendReason: parsed.data.reason } : { suspendedAt: null, suspendReason: null },
    });
    await adminLog(db, {
      adminId: admin.id,
      action: suspend ? "shop.suspend" : "shop.unsuspend",
      summary: suspend ? `Put ${shop.name} on hold: ${parsed.data.reason}` : `Opened ${shop.name} again`,
      shopId: shop.id,
    });
    revalidatePath("/admin", "layout");
    return { ok: true, message: suspend ? "Shop is on hold" : "Shop opened again" };
  });
}

// ───────────── Admins ─────────────

export async function addAdmin(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = z
    .object({ name: z.string().trim().min(2, "Enter a name").max(80), email, password: strongPassword })
    .safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  return guard(async () => {
    const exists = await db.adminUser.findUnique({ where: { email: parsed.data.email } });
    if (exists) return { fieldErrors: { email: "Already an admin" }, error: "This email is already an admin." };
    await db.adminUser.create({
      data: { name: parsed.data.name, email: parsed.data.email, passwordHash: await hashPassword(parsed.data.password) },
    });
    await adminLog(db, { adminId: admin.id, action: "admin.add", summary: `Added admin ${parsed.data.email}` });
    revalidatePath("/admin/admins");
    return { ok: true, message: "Admin added" };
  });
}

export async function setAdminActive(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = String(fd.get("id") ?? "");
  const active = fd.get("active") === "yes";
  if (id === admin.id) return { error: "You cannot turn off your own account." };
  return guard(async () => {
    const other = await db.adminUser.update({ where: { id }, data: { active } });
    if (!active) await db.adminSession.deleteMany({ where: { adminId: id } });
    await adminLog(db, { adminId: admin.id, action: active ? "admin.enable" : "admin.disable", summary: `${active ? "Turned on" : "Turned off"} admin ${other.email}` });
    revalidatePath("/admin/admins");
    return { ok: true };
  });
}

export async function changeAdminPassword(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = z
    .object({ current: z.string().min(1, "Enter your current password"), password: strongPassword, confirm: z.string() })
    .refine((d) => d.password === d.confirm, { message: "Passwords do not match", path: ["confirm"] })
    .safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const me = await db.adminUser.findUniqueOrThrow({ where: { id: admin.id } });
  if (!(await verifyPassword(parsed.data.current, me.passwordHash))) {
    return { fieldErrors: { current: "Wrong password" }, error: "Current password is wrong." };
  }
  return guard(async () => {
    await db.adminUser.update({ where: { id: admin.id }, data: { passwordHash: await hashPassword(parsed.data.password) } });
    // Sign out every other device.
    await db.adminSession.deleteMany({ where: { adminId: admin.id } });
    await createAdminSession(admin.id);
    await adminLog(db, { adminId: admin.id, action: "admin.password", summary: "Changed password (other devices signed out)" });
    return { ok: true, message: "Password changed. Other devices are signed out." };
  });
}

// ───────── Delete shop (permanent) ─────────

/**
 * Deletes a shop and everything in it (bills, items, customers, payments, plan history).
 * Needs the exact shop name and the admin's own password. The owner's login stays,
 * so they can sign in and set up a new shop.
 */
export async function deleteShop(_: ActionState, fd: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const parsed = z
    .object({
      shopId,
      confirmName: z.string().trim().min(1, "Type the shop name"),
      password: z.string().min(1, "Enter your admin password"),
    })
    .safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;

  const shop = await db.shop.findUnique({
    where: { id: d.shopId },
    select: { id: true, name: true, owner: { select: { name: true, phone: true } } },
  });
  if (!shop) return { error: "This shop is already deleted." };
  if (d.confirmName.toLowerCase() !== shop.name.trim().toLowerCase()) {
    return { fieldErrors: { confirmName: "Name does not match" }, error: "Type the shop name exactly as shown." };
  }

  const me = await db.adminUser.findUniqueOrThrow({ where: { id: admin.id } });
  const key = `admin:${me.email}`;
  const ip = await clientIp();
  if (await isLocked(key, ip)) return { error: "Too many wrong tries. Wait 15 minutes and try again." };
  if (!(await verifyPassword(d.password, me.passwordHash))) {
    await recordAttempt(key, ip, false);
    return { fieldErrors: { password: "Wrong password" }, error: "Your admin password is wrong." };
  }

  const res = await guard(async () => {
    await db.$transaction(async (tx) => {
      await tx.shop.delete({ where: { id: shop.id } });
      await adminLog(tx, {
        adminId: admin.id,
        action: "shop.delete",
        summary: `Deleted shop ${shop.name} (owner ${shop.owner.name}, ${shop.owner.phone}) and all its data`,
        shopId: null,
      });
    });
    return { ok: true };
  });
  if (!res.ok) return res;
  revalidatePath("/admin", "layout");
  redirect(`/admin/shops?deleted=${encodeURIComponent(shop.name)}`);
}
