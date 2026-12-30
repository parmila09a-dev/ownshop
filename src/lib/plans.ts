/**
 * Services a shop can choose, their monthly prices, and the bundle discount.
 * Change prices here. Payment is manual: the owner pays by UPI and an admin
 * approves the request on /admin.
 */

export const SERVICES = [
  { key: "bills", name: "Billing", price: 149, about: "Bills, WhatsApp and print invoices, UPI QR" },
  { key: "items", name: "Items & stock", price: 99, about: "Item list, stock count, low-stock alerts, Stock in" },
  { key: "udhaar", name: "Udhaar", price: 99, about: "Customer khata, payments, WhatsApp reminders" },
  { key: "suppliers", name: "Suppliers", price: 49, about: "Suppliers list and what you owe them" },
  { key: "expenses", name: "Expenses & profit", price: 49, about: "Rent, salary and bills; profit on Home" },
] as const;

export type ServiceKey = (typeof SERVICES)[number]["key"];
export const SERVICE_KEYS = SERVICES.map((s) => s.key) as ServiceKey[];

export const TRIAL_DAYS = 14;
/** Services a new shop starts with (matches the database default). */
export const DEFAULT_SERVICES: ServiceKey[] = ["bills", "items", "udhaar", "expenses"];
export const PLAN_MONTHS = [1, 3, 6, 12] as const;

/** Taking more services together is cheaper. */
export function bundleDiscountPercent(count: number) {
  if (count >= 4) return 20;
  if (count === 3) return 15;
  if (count === 2) return 10;
  return 0;
}

export function serviceName(key: string) {
  return SERVICES.find((s) => s.key === key)?.name ?? key;
}

export function isServiceKey(v: string): v is ServiceKey {
  return (SERVICE_KEYS as string[]).includes(v);
}

/** Price for a set of services over some months (rupees, rounded). */
export function quote(services: readonly string[], months = 1) {
  const chosen = SERVICES.filter((s) => services.includes(s.key));
  const list = chosen.reduce((t, s) => t + s.price, 0);
  const pct = bundleDiscountPercent(chosen.length);
  const monthly = Math.round(list * (1 - pct / 100));
  return { list, pct, monthly, saving: list - monthly, months, total: monthly * months };
}

export type PlanState = {
  /** Services the owner chose (shown in menus). */
  chosen: ServiceKey[];
  /** Services that can be used right now. */
  usable: ServiceKey[];
  status: "trial" | "active" | "expired" | "suspended";
  trialEndsAt: Date;
  paidUntil: Date | null;
  daysLeft: number;
};

/**
 * What a shop can use: during the free trial every chosen service works; after it,
 * only chosen services that are paid for and not expired.
 */
export function planState(
  shop: { services?: string[] | null; paidServices?: string[] | null; trialEndsAt?: Date | null; paidUntil?: Date | null; suspendedAt?: Date | null },
  now = new Date(),
): PlanState {
  const day = 86400000;
  // Older database / Prisma client without the plan columns: behave like a fresh trial instead of crashing.
  const chosen = (shop.services ?? DEFAULT_SERVICES).filter(isServiceKey);
  const trialEndsAt = shop.trialEndsAt ?? new Date(now.getTime() + TRIAL_DAYS * day);
  const paidUntil = shop.paidUntil ?? null;
  if (shop.suspendedAt) return { chosen, usable: [], status: "suspended", trialEndsAt, paidUntil, daysLeft: 0 };
  if (paidUntil && paidUntil > now) {
    const paid = new Set(shop.paidServices ?? []);
    // A paid plan never removes trial access early.
    const inTrial = trialEndsAt > now;
    return {
      chosen,
      usable: inTrial ? chosen : chosen.filter((s) => paid.has(s)),
      status: "active",
      trialEndsAt,
      paidUntil,
      daysLeft: Math.ceil((paidUntil.getTime() - now.getTime()) / day),
    };
  }
  if (trialEndsAt > now) {
    return { chosen, usable: chosen, status: "trial", trialEndsAt, paidUntil, daysLeft: Math.ceil((trialEndsAt.getTime() - now.getTime()) / day) };
  }
  return { chosen, usable: [], status: "expired", trialEndsAt, paidUntil, daysLeft: 0 };
}

/** Which service a screen belongs to (null = always open: Home, More, Settings, Plan). */
export function serviceForPath(path: string): ServiceKey | null {
  if (path.startsWith("/sales")) return "bills";
  if (path.startsWith("/inventory") || path.startsWith("/purchases")) return "items";
  if (path.startsWith("/udhaar") || path.startsWith("/customers")) return "udhaar";
  if (path.startsWith("/suppliers")) return "suppliers";
  if (path.startsWith("/expenses")) return "expenses";
  return null;
}
