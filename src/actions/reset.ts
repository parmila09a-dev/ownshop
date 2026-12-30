"use server";

import { createHash, randomInt } from "node:crypto";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, hashPassword } from "@/lib/auth";
import { formObject, guard, zodErrors, type ActionState } from "@/lib/forms";
import { normalisePhone } from "@/lib/phone";
import { resetAvailable, sendResetCode } from "@/lib/sms";
import { clientIp, isLocked, recordAttempt } from "@/lib/ratelimit";

const CODE_MINUTES = 10;
const MAX_TRIES = 5;
const MAX_CODES_PER_HOUR = 3;

const hashCode = (userId: string, code: string) => createHash("sha256").update(`${userId}:${code}`).digest("hex");

const phoneSchema = z.object({
  phone: z
    .string()
    .trim()
    .transform(normalisePhone)
    .pipe(z.string().regex(/^\+?[0-9]{10,15}$/, "Enter your 10-digit mobile number")),
});

/** Step 1: send a 6-digit code by SMS. The reply is the same whether or not the number has an account. */
export async function requestReset(_: ActionState, fd: FormData): Promise<ActionState> {
  if (!resetAvailable()) return { error: "Password reset by SMS is not set up yet. Please contact OwnShop support." };
  const parsed = phoneSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const { phone } = parsed.data;
  return guard(async () => {
    const user = await db.user.findUnique({ where: { phone } });
    if (user) {
      const recent = await db.passwordReset.count({ where: { userId: user.id, createdAt: { gte: new Date(Date.now() - 3600_000) } } });
      if (recent >= MAX_CODES_PER_HOUR) return { error: "Too many codes asked for. Please try again in an hour." };
      const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
      await db.passwordReset.create({
        data: { userId: user.id, codeHash: hashCode(user.id, code), expiresAt: new Date(Date.now() + CODE_MINUTES * 60_000) },
      });
      const sent = await sendResetCode(phone, code);
      if (!sent) return { error: "The SMS could not be sent. Please try again in a minute." };
    }
    return { ok: true, message: phone };
  });
}

const confirmSchema = z.object({
  phone: z.string().trim().transform(normalisePhone),
  code: z.string().trim().regex(/^[0-9]{6}$/, "Enter the 6-digit code"),
  password: z.string().min(8, "Use at least 8 characters").max(100),
});

/** Step 2: check the code, set the new password, log out every other device, and log in. */
export async function confirmReset(_: ActionState, fd: FormData): Promise<ActionState> {
  const parsed = confirmSchema.safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const { phone, code, password } = parsed.data;
  const ip = await clientIp();
  const key = `reset:${phone}`;
  if (await isLocked(key, ip)) return { error: "Too many wrong codes. Please wait 15 minutes." };
  const res = await guard(async () => {
    const user = await db.user.findUnique({ where: { phone } });
    const reset = user
      ? await db.passwordReset.findFirst({
          where: { userId: user.id, usedAt: null, expiresAt: { gt: new Date() } },
          orderBy: { createdAt: "desc" },
        })
      : null;
    if (!user || !reset || reset.tries >= MAX_TRIES) {
      await recordAttempt(key, ip, false);
      return { error: "That code has expired. Ask for a new one." };
    }
    if (reset.codeHash !== hashCode(user.id, code)) {
      await db.passwordReset.update({ where: { id: reset.id }, data: { tries: { increment: 1 } } });
      await recordAttempt(key, ip, false);
      return { error: "Wrong code. Check the SMS and try again.", fieldErrors: { code: "Wrong code" } };
    }
    await db.$transaction([
      db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(password) } }),
      db.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
      db.session.deleteMany({ where: { userId: user.id } }),
    ]);
    await recordAttempt(key, ip, true);
    const member = await db.shopMember.findFirst({ where: { userId: user.id, active: true }, orderBy: { createdAt: "asc" } });
    await createSession(user.id, member?.shopId);
    return { ok: true };
  });
  if (!res.ok) return res;
  redirect("/dashboard");
}
