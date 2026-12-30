import type { ServiceKey } from "./plans";

/**
 * How OwnShop sets itself up for each kind of shop. Picking a business type at
 * signup (or in Settings) changes units, item fields, default GST, categories,
 * suggested services, expense heads, bill terms and some wording.
 * Everything here is a default: the owner can still change any of it.
 */
export type BusinessProfile = {
  type: string;
  /** Units offered first, most used first. The first is the default for new items. */
  units: string[];
  /** GST % suggested for new items (only used when the shop has a GSTIN). */
  defaultTax: number;
  /** Shelf prices already include GST (MRP-style retail) or GST is added on top (B2B). */
  pricesIncludeTax: boolean;
  /** Name of the Items section. */
  itemsLabel: string;
  /** One item, for buttons and messages ("Add item", "Add dish"). */
  itemWord: string;
  /** Example item names for placeholders. */
  examples: string[];
  /** Categories created for a new shop. Empty = categories are not shown. */
  categories: string[];
  /** Extra item fields. */
  fields: {
    sizeColour?: boolean;
    batch?: boolean;
    expiry?: boolean;
    mrp?: boolean;
  };
  /** Count stock for new items (a restaurant menu usually doesn't). */
  trackStock: boolean;
  /** Warn when stock falls to this. */
  lowStockDefault: number;
  /** Services ticked for this kind of shop at signup. */
  services: ServiceKey[];
  /** Expense heads shown first for this kind of shop. */
  expenseHeads: string[];
  /** Printed at the bottom of every bill. */
  billTerms: string;
};

const COMMON_EXPENSES = ["Rent", "Electricity", "Salary & wages", "Transport", "Internet & phone", "Repairs & maintenance", "Packaging", "Marketing", "Bank charges", "Tea & refreshments", "Other"];

const base: Omit<BusinessProfile, "type"> = {
  units: ["pcs", "kg", "g", "L", "ml", "pack", "box", "dozen"],
  defaultTax: 18,
  pricesIncludeTax: true,
  itemsLabel: "Items",
  itemWord: "item",
  examples: ["Tata Salt 1kg", "Parle-G 100g", "Surf Excel 1kg"],
  categories: [],
  fields: {},
  trackStock: true,
  lowStockDefault: 5,
  services: ["bills", "items", "udhaar", "expenses"],
  expenseHeads: [],
  billTerms: "Goods once sold will not be taken back or exchanged.",
};

const p = (type: string, o: Partial<Omit<BusinessProfile, "type">>): BusinessProfile => ({ ...base, ...o, type, fields: { ...base.fields, ...o.fields } });

export const PROFILES: BusinessProfile[] = [
  p("Kirana / General store", {
    units: ["pcs", "kg", "g", "L", "ml", "pack", "dozen", "box"],
    defaultTax: 5,
    examples: ["Aashirvaad Atta 5kg", "Tata Salt 1kg", "Amul Butter 100g"],
    fields: { mrp: true },
    lowStockDefault: 5,
    services: ["bills", "items", "udhaar", "expenses"],
    expenseHeads: ["Stock transport", "Packaging"],
  }),
  p("Supermarket", {
    units: ["pcs", "kg", "g", "L", "ml", "pack", "dozen", "box"],
    defaultTax: 5,
    examples: ["Fortune Oil 1L", "Maggi 12-pack", "Dettol Soap 3-pack"],
    categories: ["Groceries", "Dairy", "Snacks & drinks", "Personal care", "Home care"],
    fields: { mrp: true, expiry: true },
    lowStockDefault: 10,
    services: ["bills", "items", "udhaar", "suppliers", "expenses"],
    expenseHeads: ["Stock transport", "Packaging", "Security"],
  }),
  p("Medical / Pharmacy", {
    units: ["strip", "tablet", "bottle", "tube", "pcs", "box", "ml"],
    defaultTax: 12,
    examples: ["Dolo 650 strip", "Crocin Advance", "Benadryl syrup 100ml"],
    categories: ["Tablets & capsules", "Syrups", "Ointments & creams", "Surgical", "Baby care", "OTC & wellness"],
    fields: { batch: true, expiry: true, mrp: true },
    lowStockDefault: 10,
    services: ["bills", "items", "udhaar", "suppliers", "expenses"],
    expenseHeads: ["Expired medicine loss", "Cold storage"],
    billTerms: "Medicines once sold will not be taken back. Please check the expiry date before use.",
  }),
  p("Clothing & footwear", {
    units: ["pcs", "pair", "set", "m"],
    defaultTax: 5,
    itemWord: "item",
    examples: ["Cotton kurti", "Men's formal shirt", "Sports shoes"],
    categories: ["Women", "Men", "Kids", "Footwear", "Accessories"],
    fields: { sizeColour: true, mrp: true },
    lowStockDefault: 2,
    services: ["bills", "items", "udhaar", "expenses"],
    expenseHeads: ["Tailoring & alteration", "Shop decoration", "Packaging"],
    billTerms: "Exchange within 7 days with this bill and tags on. No return or exchange on sale items.",
  }),
  p("Electronics & mobile", {
    units: ["pcs", "set", "box"],
    defaultTax: 18,
    examples: ["Redmi Note 13 128GB", "boAt earphones", "Type-C charger 25W"],
    categories: ["Mobiles", "Accessories", "Chargers & cables", "Audio", "Repairs"],
    fields: { mrp: true },
    lowStockDefault: 2,
    services: ["bills", "items", "udhaar", "suppliers", "expenses"],
    expenseHeads: ["Repair parts", "Courier"],
    billTerms: "Warranty as per the brand. Keep this bill for warranty claims. No return after sale.",
  }),
  p("Hardware & paints", {
    units: ["pcs", "kg", "L", "ft", "m", "box", "bag", "set"],
    defaultTax: 18,
    examples: ["Asian Paints 1L", "PVC pipe 1 inch", "Cement bag 50kg"],
    categories: ["Paints", "Plumbing", "Electrical", "Tools", "Cement & building"],
    pricesIncludeTax: false,
    lowStockDefault: 5,
    services: ["bills", "items", "udhaar", "suppliers", "expenses"],
    expenseHeads: ["Loading & unloading", "Stock transport"],
  }),
  p("Stationery & books", {
    units: ["pcs", "pack", "set", "dozen", "box"],
    defaultTax: 12,
    examples: ["Classmate notebook", "Reynolds pen", "A4 paper ream"],
    categories: ["Notebooks", "Pens & pencils", "Books", "Art & craft", "Office"],
    fields: { mrp: true },
    lowStockDefault: 10,
    expenseHeads: ["Photocopy & printing", "Packaging"],
  }),
  p("Cosmetics & beauty", {
    units: ["pcs", "ml", "g", "set", "box"],
    defaultTax: 18,
    examples: ["Lakme lipstick", "Nivea cream 100ml", "Hair oil 200ml"],
    categories: ["Skin care", "Hair care", "Makeup", "Fragrance", "Bangles & jewellery"],
    fields: { mrp: true, expiry: true },
    lowStockDefault: 3,
    expenseHeads: ["Packaging", "Shop decoration"],
  }),
  p("Bakery & sweets", {
    units: ["kg", "g", "pcs", "box", "pack"],
    defaultTax: 5,
    examples: ["Kaju katli", "Black forest cake 1kg", "Bread 400g"],
    categories: ["Sweets", "Cakes", "Bread & buns", "Namkeen", "Biscuits"],
    fields: { expiry: true },
    lowStockDefault: 2,
    services: ["bills", "items", "udhaar", "expenses"],
    expenseHeads: ["Gas cylinder", "Milk & raw material", "Packaging"],
    billTerms: "Best eaten fresh. Food items once sold will not be taken back.",
  }),
  p("Restaurant / Café", {
    units: ["plate", "pcs", "glass", "cup", "bowl", "half", "full"],
    defaultTax: 5,
    itemsLabel: "Menu",
    itemWord: "dish",
    examples: ["Masala dosa", "Paneer butter masala", "Cold coffee"],
    categories: ["Starters", "Main course", "Breads", "Drinks", "Desserts"],
    trackStock: false,
    lowStockDefault: 0,
    services: ["bills", "items", "expenses"],
    expenseHeads: ["Gas cylinder", "Vegetables & groceries", "Milk", "Staff food"],
    billTerms: "Thank you for dining with us. Please visit again!",
  }),
  p("Wholesale / Distributor", {
    units: ["box", "case", "pcs", "kg", "bag", "dozen", "pack"],
    defaultTax: 18,
    pricesIncludeTax: false,
    examples: ["Parle-G case (48 pcs)", "Sugar bag 50kg", "Surf Excel box"],
    categories: [],
    fields: { mrp: true },
    lowStockDefault: 5,
    services: ["bills", "items", "udhaar", "suppliers", "expenses"],
    expenseHeads: ["Loading & unloading", "Stock transport", "Godown rent"],
    billTerms: "Payment due within 15 days. Goods once sold will not be taken back.",
  }),
  p("Other", {}),
];

export const BUSINESS_TYPES = PROFILES.map((x) => x.type);

/** The profile for a shop's business type (the general one when not set or unknown). */
export function profileFor(type: string | null | undefined): BusinessProfile {
  return PROFILES.find((x) => x.type === type) ?? PROFILES[PROFILES.length - 1];
}

/** Units for a shop: its own first, then the rest, no repeats. */
export function unitsFor(type: string | null | undefined) {
  const all = ["pcs", "kg", "g", "L", "ml", "box", "pack", "dozen", "m", "pair", "bottle", "bag", "set", "strip", "tablet", "tube", "ft", "case", "plate", "glass", "cup", "bowl", "half", "full"];
  return [...new Set([...profileFor(type).units, ...all])];
}

/** Expense heads for a shop: its own first, then the common ones. */
export function expenseHeadsFor(type: string | null | undefined) {
  return [...new Set([...profileFor(type).expenseHeads, ...COMMON_EXPENSES])].sort((a, b) => (a === "Other" ? 1 : b === "Other" ? -1 : 0));
}

/** "Cotton kurti" + M + Red → "Cotton kurti (M, Red)". */
export function withVariant(name: string, size?: string | null, color?: string | null) {
  const v = [size, color].map((x) => x?.trim()).filter(Boolean);
  return v.length ? `${name} (${v.join(", ")})` : name;
}

/** Undo withVariant when a bill sends the full name back. */
export function stripVariant(name: string, size?: string | null, color?: string | null) {
  const full = withVariant("", size, color).trim();
  return full && name.endsWith(` ${full}`) ? name.slice(0, -full.length - 1) : name;
}

/** Short list of what OwnShop sets up for this type, shown when the owner picks it. */
export function profileSummary(type: string | null | undefined): string[] {
  const pr = profileFor(type);
  const out: string[] = [];
  if (pr.categories.length) out.push(`Categories: ${pr.categories.slice(0, 4).join(", ")}${pr.categories.length > 4 ? "…" : ""}`);
  out.push(`Units: ${pr.units.slice(0, 4).join(", ")}`);
  const f: string[] = [];
  if (pr.fields.sizeColour) f.push("size and colour");
  if (pr.fields.batch) f.push("batch number");
  if (pr.fields.expiry) f.push("expiry date");
  if (pr.fields.mrp) f.push("MRP");
  if (f.length) out.push(`Item details: ${f.join(", ")}`);
  if (!pr.trackStock) out.push(`${pr.itemsLabel} without stock counting`);
  out.push(`GST ${pr.defaultTax}% on new items (if you have a GSTIN)`);
  return out;
}
