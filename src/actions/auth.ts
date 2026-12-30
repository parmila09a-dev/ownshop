"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { createSession, destroySession, hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { formObject, guard, zodErrors, type ActionState } from "@/lib/forms";
import { clientIp, isLocked, recordAttempt } from "@/lib/ratelimit";
import { normalisePhone } from "@/lib/phone";
import { loginIdProblem, loginIdSchema, normaliseLoginId } from "@/lib/loginId";

const LOCKED = "Too many wrong tries. Please wait 15 minutes and try again, or reset your password.";


const signupSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(80),
  loginId: loginIdSchema,
  phone: z
    .string()
    .trim()
    .transform(normalisePhone)
    .pipe(z.string().regex(/^\+?[0-9]{10,15}$/, "Enter a 10-digit mobile number")),
  email: z
    .email("Enter a valid email")
    .transform((s) => s.toLowerCase())
    .optional(),
  password: z.string().min(8, "Use at least 8 characters").max(100),
});

export async function signup(_: ActionState, fd: FormData): Promise<ActionState> {
  const raw = formObject(fd);
  const parsed = signupSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const res = await guard(async (): Promise<ActionState> => {
    const { name, loginId, phone, email, password } = parsed.data;
    if (await db.user.findUnique({ where: { loginId } })) {
      return { error: "This Shop ID is taken. Try another.", fieldErrors: { loginId: "Already taken — try another" } };
    }
    const existing = await db.user.findFirst({ where: { OR: [{ phone }, ...(email ? [{ email }] : [])] } });
    if (existing) {
      return {
        error: "An account with this mobile number already exists. Log in with your Shop ID, or reset your password.",
        fieldErrors: { phone: "Already has an account" },
      };
    }
    const user = await db.user.create({ data: { name, loginId, phone, email, passwordHash: await hashPassword(password) } });
    await createSession(user.id);
    return { ok: true };
  });
  if (!res.ok) return res;
  redirect("/onboarding");
}

/** Live check while typing a Shop ID at signup (or when changing it in Settings). */
export async function checkLoginId(raw: string): Promise<{ ok: boolean; message: string }> {
  const id = normaliseLoginId(String(raw ?? ""));
  const problem = loginIdProblem(id);
  if (problem) return { ok: false, message: problem };
  const taken = await db.user.findUnique({ where: { loginId: id }, select: { id: true } });
  return taken ? { ok: false, message: "Already taken — try another" } : { ok: true, message: `${id} is available` };
}

const loginSchema = z.object({
  loginId: z.string().trim().min(1, "Enter your Shop ID").transform(normaliseLoginId),
  password: z.string().min(1, "Enter your password"),
});

/** Log in with Shop ID + password (not the mobile number). */
export async function login(_: ActionState, fd: FormData): Promise<ActionState> {
  const raw = formObject(fd);
  const parsed = loginSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const { loginId, password } = parsed.data;
  const key = `id:${loginId}`;
  const ip = await clientIp();
  if (await isLocked(key, ip)) return { error: LOCKED };
  const user = await db.user.findUnique({ where: { loginId } });
  // Same message either way so Shop IDs cannot be probed.
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    await recordAttempt(key, ip, false);
    return { error: "Wrong Shop ID or password." };
  }
  await recordAttempt(key, ip, true);
  const member = await db.shopMember.findFirst({ where: { userId: user.id, active: true }, orderBy: { createdAt: "asc" } });
  await createSession(user.id, member?.shopId);
  const next = fd.get("next");
  const safeNext = typeof next === "string" && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
  redirect(member ? safeNext : "/onboarding");
}

/** Change your own Shop ID (needs your password). */
export async function changeLoginId(_: ActionState, fd: FormData): Promise<ActionState> {
  const { user } = await requireUser();
  const parsed = z.object({ loginId: loginIdSchema, password: z.string().min(1, "Enter your password") }).safeParse(formObject(fd));
  if (!parsed.success) return zodErrors(parsed.error);
  const me = await db.user.findUniqueOrThrow({ where: { id: user.id } });
  if (parsed.data.loginId === me.loginId) return { error: "This is already your Shop ID." };
  if (!(await verifyPassword(parsed.data.password, me.passwordHash))) {
    return { error: "Wrong password.", fieldErrors: { password: "Wrong password" } };
  }
  return guard(async (): Promise<ActionState> => {
    if (await db.user.findUnique({ where: { loginId: parsed.data.loginId } })) {
      return { error: "This Shop ID is taken. Try another.", fieldErrors: { loginId: "Already taken — try another" } };
    }
    await db.user.update({ where: { id: me.id }, data: { loginId: parsed.data.loginId } });
    revalidatePath("/settings");
    return { ok: true, message: `Done. From now on log in with ${parsed.data.loginId}` };
  });
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
