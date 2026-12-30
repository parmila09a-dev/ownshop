"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { requireShop, requireUser, setActiveShop } from "@/lib/auth";
import { formObject, guard, optionalText, zodErrors, type ActionState } from "@/lib/forms";
import { logActivity } from "@/lib/activity";
import { parsePhoto } from "@/lib/photos";
import { TRIAL_DAYS, isServiceKey } from "@/lib/plans";
import { profileFor } from "@/lib/business";

/** Categories a new shop starts with: its business type's list, or one neutral one. */
const categoriesFor = (type?: string | null) => {
  const list = profileFor(type).categories;
  return list.length ? list : ["General"];
};

const gstin = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[0-9]{2}[A-Z0-9]{10}[0-9A-Z]{3}$/, "GSTIN should be 15 characters")
  .optional();

const shopSchema = z.object({
  name: z.string().trim().min(2, "Enter the shop name").max(100),
  businessType: optionalText,
  phone: optionalText,
  email: z.email("Enter a valid email").optional(),
  address: optionalText,
  city: optionalText,
  state: optionalText,
  pincode: optionalText,
  gstin,
});

export async function createShop(_: ActionState, fd: FormData): Promise<ActionState> {
  const { user } = await requireUser();
  const raw = formObject(fd);
  const parsed = shopSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const services = [...new Set(fd.getAll("services").map(String).filter(isServiceKey))];
  if (services.length === 0) return { error: "Pick at least one service.", fieldErrors: { services: "Pick at least one service." } };
  let shopId = "";
  const res = await guard(async () => {
    const shop = await db.$transaction(async (tx) => {
      const shop = await tx.shop.create({
        data: {
          ...parsed.data,
          services,
          trialEndsAt: new Date(Date.now() + TRIAL_DAYS * 86400000),
          // Set the shop up for its kind of business.
          invoiceTerms: profileFor(parsed.data.businessType).billTerms,
          lowStockDefault: profileFor(parsed.data.businessType).lowStockDefault,
          pricesIncludeTax: profileFor(parsed.data.businessType).pricesIncludeTax,
          ownerId: user.id,
          members: { create: { userId: user.id, role: "OWNER" } },
          categories: { create: categoriesFor(parsed.data.businessType).map((name) => ({ name })) },
        },
      });
      await logActivity(tx, { shopId: shop.id, userId: user.id, action: "shop.create", summary: `Created shop ${shop.name}` });
      return shop;
    });
    shopId = shop.id;
    return { ok: true };
  });
  if (!res.ok) return res;
  await setActiveShop(shopId);
  redirect("/dashboard");
}

const settingsSchema = shopSchema.extend({
  pricesIncludeTax: z.literal("on").optional(),
  invoicePrefix: z.string().trim().min(1).max(12).default("INV-"),
  invoiceTerms: optionalText,
  invoiceFooter: optionalText,
  upiId: z
    .string()
    .trim()
    .regex(/^[\w.\-]{2,}@[\w]{2,}$/, "UPI ID looks like name@bank")
    .optional(),
  lowStockDefault: z.coerce.number().min(0).max(1e6).default(5),
  billDiscountPercent: z.coerce.number().min(0, "Cannot be negative").max(50, "At most 50%").optional(),
  expiryAlertDays: z.coerce.number().int().min(0).max(365).optional(),
});

export async function updateShop(_: ActionState, fd: FormData): Promise<ActionState> {
  const { shop, user } = await requireShop("settings.manage");
  const raw = formObject(fd);
  const parsed = settingsSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  return guard(async () => {
    const d = parsed.data;
    const typeChanged = (d.businessType ?? null) !== (shop.businessType ?? null);
    // Bill terms follow the business type unless the owner wrote their own.
    const oldDefault = profileFor(shop.businessType).billTerms;
    const termsAfter =
      typeChanged && (!d.invoiceTerms || d.invoiceTerms === oldDefault) ? profileFor(d.businessType).billTerms : d.invoiceTerms;
    await db.$transaction(async (tx) => {
      await tx.shop.update({
        where: { id: shop.id },
        data: {
          ...d,
          pricesIncludeTax: d.pricesIncludeTax === "on",
          gstin: d.gstin ?? null,
          phone: d.phone ?? null,
          email: d.email ?? null,
          address: d.address ?? null,
          city: d.city ?? null,
          state: d.state ?? null,
          pincode: d.pincode ?? null,
          upiId: d.upiId ?? null,
          invoiceTerms: termsAfter ?? null,
          invoiceFooter: d.invoiceFooter ?? null,
        },
      });
      if (typeChanged) {
        // New kind of business: add its categories (existing ones and items stay as they are).
        for (const name of profileFor(d.businessType).categories) {
          await tx.category.upsert({ where: { shopId_name: { shopId: shop.id, name } }, create: { shopId: shop.id, name }, update: {} });
        }
      }
      await logActivity(tx, {
        shopId: shop.id,
        userId: user.id,
        action: "shop.update",
        summary: typeChanged ? `Changed business type to ${d.businessType ?? "Other"}` : "Updated shop settings",
      });
    });
    revalidatePath("/", "layout");
    return { ok: true, message: typeChanged ? `Saved. OwnShop is now set up for ${(d.businessType ?? "your shop").toLowerCase()}.` : "Settings saved" };
  });
}

export async function switchShop(shopId: string) {
  const { shops } = await requireUser();
  if (!shops.some((s) => s.id === shopId)) throw new Error("Shop not found");
  await setActiveShop(shopId);
  revalidatePath("/", "layout");
  redirect("/dashboard");
}

/** Upload (data URL from the browser) or remove (null) the shop logo printed on invoices. */
export async function setShopLogo(photo: string | null): Promise<ActionState> {
  const { shop, user } = await requireShop("settings.manage");
  return guard(async () => {
    await db.$transaction(async (tx) => {
      if (photo === null) {
        await tx.shopLogo.deleteMany({ where: { shopId: shop.id } });
        await tx.shop.update({ where: { id: shop.id }, data: { logoVersion: 0, logoUrl: null } });
      } else {
        const { mime, data } = parsePhoto(photo);
        await tx.shopLogo.upsert({
          where: { shopId: shop.id },
          create: { shopId: shop.id, mime, data: new Uint8Array(data) },
          update: { mime, data: new Uint8Array(data) },
        });
        await tx.shop.update({ where: { id: shop.id }, data: { logoVersion: { increment: 1 } } });
      }
      await logActivity(tx, { shopId: shop.id, userId: user.id, action: "shop.update", summary: photo ? "Changed the shop logo" : "Removed the shop logo" });
    });
    revalidatePath("/", "layout");
    return { ok: true };
  });
}
