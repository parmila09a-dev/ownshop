"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/lib/db";
import { planBlock } from "@/lib/plan-gate";
import { requireShop } from "@/lib/auth";
import { dayKeySchema, formObject, guard, money, optionalText, paymentMethod, zodErrors, type ActionState } from "@/lib/forms";
import { logActivity } from "@/lib/activity";
import { instantForDay } from "@/lib/dates";
import { formatMoney } from "@/lib/money";

const expenseSchema = z.object({
  category: z.string().trim().min(1, "Pick a category").max(60),
  amount: money.refine((v) => v > 0, "Enter an amount"),
  method: paymentMethod.default("CASH"),
  date: dayKeySchema,
  note: optionalText,
});

export async function createExpense(_: ActionState, fd: FormData): Promise<ActionState> {
  const { shop, user } = await requireShop("expenses.manage");
  const blocked = planBlock(shop, "expenses");
  if (blocked) return blocked;
  const raw = formObject(fd);
  const parsed = expenseSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  return guard(async () => {
    await db.$transaction(async (tx) => {
      const e = await tx.expense.create({
        data: {
          shopId: shop.id,
          category: d.category,
          amount: d.amount,
          method: d.method,
          date: instantForDay(d.date, shop.timezone),
          note: d.note,
          createdById: user.id,
        },
      });
      await logActivity(tx, {
        shopId: shop.id,
        userId: user.id,
        action: "expense.create",
        summary: `${d.category} expense ${formatMoney(d.amount)}`,
        entityId: e.id,
      });
    });
    revalidatePath("/expenses");
    revalidatePath("/dashboard");
    return { ok: true, message: "Expense added" };
  });
}

export async function deleteExpense(id: string): Promise<ActionState> {
  const { shop, user } = await requireShop("expenses.manage");
  const blocked = planBlock(shop, "expenses");
  if (blocked) return blocked;
  return guard(async () => {
    const e = await db.expense.findFirst({ where: { id, shopId: shop.id } });
    if (!e) return { error: "Not found" };
    await db.expense.delete({ where: { id } });
    await logActivity(db, {
      shopId: shop.id,
      userId: user.id,
      action: "expense.delete",
      summary: `Deleted ${e.category} expense ${formatMoney(e.amount.toNumber())}`,
    });
    revalidatePath("/expenses");
    revalidatePath("/dashboard");
    return { ok: true };
  });
}
