"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireShop } from "@/lib/auth";
import { guard, type ActionState } from "@/lib/forms";
import { logActivity } from "@/lib/activity";
import { PLAN_MONTHS, isServiceKey, quote, serviceName } from "@/lib/plans";

function pickServices(fd: FormData) {
  return [...new Set(fd.getAll("services").map(String).filter(isServiceKey))];
}

/** Owner turns services on or off (what shows in the menus). */
export async function setServices(_: ActionState, fd: FormData): Promise<ActionState> {
  const { shop, user } = await requireShop("settings.manage");
  const services = pickServices(fd);
  if (services.length === 0) return { error: "Pick at least one service." };
  return guard(async () => {
    await db.shop.update({ where: { id: shop.id }, data: { services } });
    await logActivity(db, {
      shopId: shop.id,
      userId: user.id,
      action: "plan.services",
      summary: `Services: ${services.map(serviceName).join(", ")}`,
    });
    revalidatePath("/", "layout");
    return { ok: true, message: "Services saved" };
  });
}

const requestSchema = z.object({
  months: z.coerce.number().refine((m) => (PLAN_MONTHS as readonly number[]).includes(m), "Pick a plan length"),
  reference: z.string().trim().min(4, "Enter the UPI reference / UTR number").max(60),
});

/** Owner says "I have paid" — an admin checks the payment and turns the plan on. */
export async function requestPlan(_: ActionState, fd: FormData): Promise<ActionState> {
  const { shop, user } = await requireShop("settings.manage");
  const services = pickServices(fd);
  if (services.length === 0) return { error: "Pick at least one service." };
  const parsed = requestSchema.safeParse({ months: fd.get("months"), reference: fd.get("reference") ?? "" });
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] = i.message;
    return { error: "Please check the highlighted fields.", fieldErrors };
  }
  const pending = await db.planRequest.count({ where: { shopId: shop.id, status: "PENDING" } });
  if (pending >= 3) return { error: "You already have requests waiting. We will check them soon." };
  const q = quote(services, parsed.data.months);
  return guard(async () => {
    await db.$transaction(async (tx) => {
      await tx.shop.update({ where: { id: shop.id }, data: { services } });
      await tx.planRequest.create({
        data: {
          shopId: shop.id,
          services,
          months: parsed.data.months,
          amount: q.total,
          reference: parsed.data.reference,
          requestedBy: user.id,
        },
      });
      await logActivity(tx, {
        shopId: shop.id,
        userId: user.id,
        action: "plan.request",
        summary: `Plan request ₹${q.total} for ${parsed.data.months} month(s)`,
      });
    });
    revalidatePath("/plan");
    return { ok: true, message: "Thanks! We will check your payment and turn on your plan soon." };
  });
}
