import { z } from "zod";

export type ActionState = {
  ok?: boolean;
  error?: string;
  fieldErrors?: Record<string, string>;
  message?: string;
  id?: string;
};

/** FormData → plain object (empty strings become undefined). */
export function formObject(fd: FormData): Record<string, string | undefined> {
  const out: Record<string, string | undefined> = {};
  for (const [k, v] of fd.entries()) {
    if (typeof v !== "string") continue;
    const t = v.trim();
    out[k] = t === "" ? undefined : t;
  }
  return out;
}

export function zodErrors(err: z.ZodError): ActionState {
  const fieldErrors: Record<string, string> = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".") || "_";
    if (!fieldErrors[key]) fieldErrors[key] = issue.message;
  }
  return { error: "Please fix the highlighted fields.", fieldErrors };
}

/** Run an action body and turn thrown errors into a user-facing message. */
export async function guard(fn: () => Promise<ActionState>): Promise<ActionState> {
  try {
    return await fn();
  } catch (e) {
    // Let Next.js redirects / notFound propagate.
    if (e && typeof e === "object" && "digest" in e && typeof (e as { digest: unknown }).digest === "string") {
      const d = (e as { digest: string }).digest;
      if (d.startsWith("NEXT_REDIRECT") || d.startsWith("NEXT_HTTP_ERROR")) throw e;
    }
    if (e && typeof e === "object" && "code" in e && (e as { code: string }).code === "P2002") {
      const target = String((e as { meta?: { target?: unknown } }).meta?.target ?? "");
      return { error: `That ${target.includes("phone") ? "phone number" : target.includes("sku") ? "SKU" : target.includes("barcode") ? "barcode" : "value"} is already in use.` };
    }
    console.error(e);
    return { error: e instanceof Error ? e.message : "Something went wrong." };
  }
}

// Reusable field schemas
export const optionalText = z.string().trim().max(500).optional();
export const money = z.coerce.number({ message: "Enter an amount" }).min(0, "Cannot be negative").max(1e11);
export const optionalMoney = z.preprocess((v) => (v === undefined || v === "" ? undefined : v), money.optional());
export const phone = z
  .string()
  .trim()
  .regex(/^[+0-9 ()-]{6,20}$/, "Enter a valid phone number")
  .optional();
export const paymentMethod = z.enum(["CASH", "UPI", "CARD", "BANK", "CHEQUE", "OTHER"]);
export const dayKeySchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .optional();
