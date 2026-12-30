"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { assertService, planBlock } from "@/lib/plan-gate";
import { requireShop } from "@/lib/auth";
import { formObject, guard, optionalMoney, optionalText, zodErrors, type ActionState } from "@/lib/forms";
import { moveStock } from "@/lib/stock";
import { logActivity } from "@/lib/activity";
import { num, round3 } from "@/lib/money";
import { storePhoto } from "@/lib/photos";
import { profileFor, stripVariant, withVariant } from "@/lib/business";

const productSchema = z.object({
  name: z.string().trim().min(1, "Enter the product name").max(120),
  categoryId: z.string().optional(),
  newCategory: z.string().trim().max(60).optional(),
  sku: z.string().trim().max(40).optional(),
  barcode: z.string().trim().max(60).optional(),
  hsn: z.string().trim().max(12).optional(),
  unit: z.string().trim().min(1).max(12).default("pcs"),
  size: z.string().trim().max(20).optional(),
  color: z.string().trim().max(20).optional(),
  trackStock: z.enum(["0", "1"]).optional(),
  costPrice: optionalMoney,
  sellingPrice: z.coerce.number({ message: "Enter the selling price" }).min(0, "Cannot be negative"),
  mrp: optionalMoney,
  taxRate: z.coerce.number().min(0).max(100).default(0),
  openingStock: z.coerce.number().min(0).max(1e9).optional(),
  lowStockAt: z.preprocess((v) => (v === undefined ? undefined : v), z.coerce.number().min(0).optional()),
  expiryDate: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/)
    .optional(),
});

async function resolveCategory(shopId: string, categoryId?: string, newCategory?: string) {
  if (newCategory) {
    const c = await db.category.upsert({
      where: { shopId_name: { shopId, name: newCategory } },
      create: { shopId, name: newCategory },
      update: {},
    });
    return c.id;
  }
  if (!categoryId) return null;
  const c = await db.category.findFirst({ where: { id: categoryId, shopId } });
  return c?.id ?? null;
}

export async function saveProduct(_: ActionState, fd: FormData): Promise<ActionState> {
  const { shop, user } = await requireShop("inventory.manage");
  const blocked = planBlock(shop, "items");
  if (blocked) return blocked;
  const raw = formObject(fd);
  const id = raw.id;
  const parsed = productSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  let savedId = id ?? "";
  const res = await guard(async () => {
    const categoryId = await resolveCategory(shop.id, d.categoryId, d.newCategory);
    const data = {
      name: d.name,
      categoryId,
      sku: d.sku ?? null,
      barcode: d.barcode ?? null,
      hsn: d.hsn ?? null,
      unit: d.unit,
      size: d.size ?? null,
      color: d.color ?? null,
      sellingPrice: d.sellingPrice,
      mrp: d.mrp ?? null,
      taxRate: d.taxRate,
      lowStockAt: d.lowStockAt ?? null,
      expiryDate: d.expiryDate ? new Date(d.expiryDate) : null,
      ...(d.costPrice !== undefined ? { costPrice: d.costPrice } : {}),
    };
    await db.$transaction(async (tx) => {
      if (id) {
        await tx.product.update({ where: { id, shopId: shop.id }, data });
        if (raw.photo) await storePhoto(tx, id, raw.photo);
        else if (raw.removePhoto === "1") await storePhoto(tx, id, null);
        await logActivity(tx, { shopId: shop.id, userId: user.id, action: "product.update", summary: `Updated ${d.name}`, entityId: id });
      } else {
        const p = await tx.product.create({ data: { ...data, shopId: shop.id, trackStock: d.trackStock !== "0" } });
        savedId = p.id;
        if (raw.photo) await storePhoto(tx, p.id, raw.photo);
        if (d.openingStock && d.openingStock > 0) {
          await moveStock(tx, {
            shopId: shop.id,
            productId: p.id,
            type: "OPENING",
            quantity: d.openingStock,
            note: "Opening stock",
            userId: user.id,
          });
        }
        await logActivity(tx, { shopId: shop.id, userId: user.id, action: "product.create", summary: `Added ${d.name}`, entityId: p.id });
      }
    });
    return { ok: true };
  });
  if (!res.ok) return res;
  revalidatePath("/inventory");
  redirect(`/inventory/${savedId}`);
}

const ADJUST_TYPES = ["ADJUSTMENT_IN", "ADJUSTMENT_OUT", "DAMAGED", "EXPIRED"] as const;

const adjustSchema = z.object({
  productId: z.string().min(1),
  type: z.enum(ADJUST_TYPES),
  quantity: z.coerce.number({ message: "Enter a quantity" }).positive("Must be more than 0").max(1e9),
  note: optionalText,
});

export async function adjustStock(_: ActionState, fd: FormData): Promise<ActionState> {
  const { shop, user } = await requireShop("inventory.manage");
  const blocked = planBlock(shop, "items");
  if (blocked) return blocked;
  const raw = formObject(fd);
  const parsed = adjustSchema.safeParse(raw);
  if (!parsed.success) return zodErrors(parsed.error);
  const { productId, type, quantity, note } = parsed.data;
  return guard(async () => {
    const product = await db.product.findFirst({ where: { id: productId, shopId: shop.id } });
    if (!product) return { error: "Product not found" };
    const signed = type === "ADJUSTMENT_IN" ? quantity : -quantity;
    await db.$transaction(async (tx) => {
      await moveStock(tx, { shopId: shop.id, productId, type, quantity: signed, note, userId: user.id });
      const label = { ADJUSTMENT_IN: "Added", ADJUSTMENT_OUT: "Removed", DAMAGED: "Marked damaged", EXPIRED: "Marked expired" }[type];
      await logActivity(tx, {
        shopId: shop.id,
        userId: user.id,
        action: "stock.adjust",
        summary: `${label} ${quantity} ${product.unit} of ${product.name}`,
        entityId: productId,
      });
    });
    revalidatePath(`/inventory/${productId}`);
    revalidatePath("/inventory");
    return { ok: true, message: "Stock updated" };
  });
}

export async function setProductActive(productId: string, active: boolean) {
  const { shop, user } = await requireShop("inventory.manage");
  assertService(shop, "items");
  const p = await db.product.update({ where: { id: productId, shopId: shop.id }, data: { isActive: active } });
  await logActivity(db, {
    shopId: shop.id,
    userId: user.id,
    action: active ? "product.restore" : "product.archive",
    summary: `${active ? "Restored" : "Archived"} ${p.name}`,
    entityId: p.id,
  });
  revalidatePath("/inventory");
  revalidatePath(`/inventory/${productId}`);
}

export async function deleteCategory(categoryId: string) {
  const { shop } = await requireShop("inventory.manage");
  assertService(shop, "items");
  await db.category.deleteMany({ where: { id: categoryId, shopId: shop.id } });
  revalidatePath("/inventory");
}

export async function createCategory(_: ActionState, fd: FormData): Promise<ActionState> {
  const { shop } = await requireShop("inventory.manage");
  const blocked = planBlock(shop, "items");
  if (blocked) return blocked;
  const name = formObject(fd).name;
  if (!name) return { fieldErrors: { name: "Enter a name" } };
  return guard(async () => {
    await db.category.create({ data: { shopId: shop.id, name: name.slice(0, 60) } });
    revalidatePath("/inventory");
    return { ok: true };
  });
}

const quickSchema = z.object({
  name: z.string().trim().min(1, "Enter the item name").max(120),
  sellingPrice: z.number({ message: "Enter the price" }).min(0).max(1e10),
  costPrice: z.number().min(0).max(1e10).nullish(),
  stock: z.number().min(0).max(1e9).nullish(),
  unit: z.string().trim().min(1).max(12).default("pcs"),
  barcode: z.string().trim().max(60).nullish(),
  photo: z.string().max(600_000).nullish(),
});

export type QuickProductInput = z.input<typeof quickSchema>;

/**
 * Camera-first add: photo + name + price (+ optional stock, barcode).
 * Returns the product in the same shape as productOptions() so the billing
 * screen can put it straight on the bill.
 */
export async function quickAddProduct(input: QuickProductInput): Promise<ActionState & { product?: ProductOption }> {
  const { shop, user } = await requireShop("inventory.manage");
  const blocked = planBlock(shop, "items");
  if (blocked) return blocked;
  const parsed = quickSchema.safeParse(input);
  if (!parsed.success) return zodErrors(parsed.error);
  const d = parsed.data;
  let product: ProductOption | undefined;
  const res = await guard(async () => {
    if (d.barcode) {
      const taken = await db.product.findFirst({ where: { shopId: shop.id, barcode: d.barcode }, select: { name: true } });
      if (taken) return { error: `This barcode already belongs to “${taken.name}”.` };
    }
    const id = await db.$transaction(async (tx) => {
      const p = await tx.product.create({
        data: {
          shopId: shop.id,
          name: d.name,
          unit: d.unit,
          sellingPrice: d.sellingPrice,
          costPrice: d.costPrice ?? 0,
          barcode: d.barcode || null,
          // Set up for the shop's kind of business.
          trackStock: profileFor(shop.businessType).trackStock || (d.stock ?? 0) > 0,
          taxRate: shop.gstin ? profileFor(shop.businessType).defaultTax : 0,
        },
      });
      if (d.photo) await storePhoto(tx, p.id, d.photo);
      if (d.stock && d.stock > 0) {
        await moveStock(tx, { shopId: shop.id, productId: p.id, type: "OPENING", quantity: round3(d.stock), note: "Opening stock", userId: user.id });
      }
      await logActivity(tx, { shopId: shop.id, userId: user.id, action: "product.create", summary: `Added ${d.name}`, entityId: p.id });
      return p.id;
    });
    product = (await loadOptions(shop.id, [id]))[0];
    return { ok: true, id };
  });
  revalidatePath("/inventory");
  return { ...res, product };
}

/** Replace (data URL) or remove (null) a product photo. */
export async function setProductPhoto(productId: string, photo: string | null): Promise<ActionState> {
  const { shop } = await requireShop("inventory.manage");
  const blocked = planBlock(shop, "items");
  if (blocked) return blocked;
  return guard(async () => {
    const p = await db.product.findFirst({ where: { id: productId, shopId: shop.id }, select: { id: true } });
    if (!p) return { error: "Item not found" };
    await db.$transaction((tx) => storePhoto(tx, p.id, photo));
    revalidatePath(`/inventory/${productId}`);
    revalidatePath("/inventory");
    return { ok: true };
  });
}

export type ProductOption = Awaited<ReturnType<typeof loadOptions>>[number];

async function loadOptions(shopId: string, ids?: string[]) {
  const rows = await db.product.findMany({
    where: { shopId, isActive: true, ...(ids ? { id: { in: ids } } : {}) },
    orderBy: { name: "asc" },
    select: { id: true, name: true, size: true, color: true, sku: true, barcode: true, unit: true, sellingPrice: true, costPrice: true, taxRate: true, stock: true, mrp: true, imageVersion: true, trackStock: true },
  });
  return rows.map(({ size, color, ...r }) => ({
    ...r,
    // Bills show the size and colour with the name: "Cotton kurti (M, Red)".
    name: withVariant(r.name, size, color),
    sellingPrice: num(r.sellingPrice),
    costPrice: num(r.costPrice),
    taxRate: num(r.taxRate),
    stock: num(r.stock),
    mrp: r.mrp == null ? null : num(r.mrp),
  }));
}

/** Lightweight product list for billing / purchase pickers. */
export async function productOptions() {
  const { shop } = await requireShop();
  return loadOptions(shop.id);
}

/** Change an item's name and selling price (e.g. right after scanning it). */
export async function updateItemBasics(productId: string, input: { name: string; sellingPrice: number }): Promise<ActionState> {
  const { shop, user } = await requireShop("inventory.manage");
  const blocked = planBlock(shop, "items");
  if (blocked) return blocked;
  const parsed = z.object({ name: z.string().trim().min(1, "Write the item name").max(120), sellingPrice: z.number().min(0).max(1e10) }).safeParse(input);
  if (!parsed.success) return zodErrors(parsed.error);
  return guard(async () => {
    const cur = await db.product.findFirst({ where: { id: productId, shopId: shop.id }, select: { size: true, color: true } });
    if (!cur) return { error: "Item not found" };
    const data = { ...parsed.data, name: stripVariant(parsed.data.name, cur.size, cur.color) };
    const p = await db.product.update({ where: { id: productId, shopId: shop.id }, data });
    await logActivity(db, { shopId: shop.id, userId: user.id, action: "product.update", summary: `Updated ${p.name}`, entityId: p.id });
    revalidatePath("/inventory");
    return { ok: true };
  });
}
