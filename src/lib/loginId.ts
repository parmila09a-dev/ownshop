import { z } from "zod";

/**
 * Shop ID — the name an owner logs in with, like a username.
 * Small letters, numbers, dot, underscore or dash; 3–30 characters;
 * starts with a letter and ends with a letter or number. Stored lowercase.
 */
export const LOGIN_ID_RULES = "3–30 small letters or numbers; you can use . _ -";

const RESERVED = new Set([
  "admin",
  "administrator",
  "root",
  "support",
  "help",
  "ownshop",
  "system",
  "login",
  "signup",
  "api",
  "test",
  "null",
  "undefined",
]);

export const normaliseLoginId = (v: string) => v.trim().toLowerCase();

/** Returns a reason when the ID is not allowed, or null when the format is fine. */
export function loginIdProblem(raw: string): string | null {
  const v = normaliseLoginId(raw);
  if (v.length < 3) return "Use at least 3 characters";
  if (v.length > 30) return "Use at most 30 characters";
  if (!/^[a-z]/.test(v)) return "Start with a letter";
  if (!/^[a-z0-9._-]+$/.test(v)) return "Only small letters, numbers and . _ -";
  if (!/[a-z0-9]$/.test(v)) return "End with a letter or number";
  if (/[._-]{2}/.test(v)) return "Don't put two of . _ - together";
  if (RESERVED.has(v)) return "This ID is reserved, try another";
  return null;
}

export const loginIdSchema = z
  .string({ message: "Choose a Shop ID" })
  .transform(normaliseLoginId)
  .superRefine((v, ctx) => {
    const p = loginIdProblem(v);
    if (p) ctx.addIssue({ code: "custom", message: p });
  });

/** A starting suggestion from a name: "Pooja Ladies Collection" → "poojaladiescollection". */
export function suggestLoginId(name: string) {
  let s = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 24);
  if (!/^[a-z]/.test(s) || s.length < 3) s = `shop${s}`.slice(0, 24);
  return s;
}
