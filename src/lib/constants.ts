export { BUSINESS_TYPES } from "./business";

export const INDIAN_STATES = [
  "Andhra Pradesh", "Arunachal Pradesh", "Assam", "Bihar", "Chhattisgarh", "Goa", "Gujarat", "Haryana",
  "Himachal Pradesh", "Jharkhand", "Karnataka", "Kerala", "Madhya Pradesh", "Maharashtra", "Manipur",
  "Meghalaya", "Mizoram", "Nagaland", "Odisha", "Punjab", "Rajasthan", "Sikkim", "Tamil Nadu", "Telangana",
  "Tripura", "Uttar Pradesh", "Uttarakhand", "West Bengal", "Andaman and Nicobar Islands", "Chandigarh",
  "Dadra and Nagar Haveli and Daman and Diu", "Delhi", "Jammu and Kashmir", "Ladakh", "Lakshadweep", "Puducherry",
];

export const UNITS = ["pcs", "kg", "g", "L", "ml", "box", "pack", "dozen", "m", "pair", "bottle", "bag"];

export const GST_RATES = [0, 5, 12, 18, 28];

export const EXPENSE_CATEGORIES = [
  "Rent",
  "Electricity",
  "Salary & wages",
  "Transport",
  "Internet & phone",
  "Repairs & maintenance",
  "Packaging",
  "Marketing",
  "Bank charges",
  "Tea & refreshments",
  "Other",
];

export const PAYMENT_METHODS = [
  { value: "CASH", label: "Cash" },
  { value: "UPI", label: "UPI" },
  { value: "CARD", label: "Card" },
  { value: "BANK", label: "Bank transfer" },
  { value: "CHEQUE", label: "Cheque" },
  { value: "OTHER", label: "Other" },
] as const;

/** The methods offered when taking money. Older records may still hold Bank, Cheque or Other. */
export const CORE_PAYMENT_METHODS = PAYMENT_METHODS.filter((m) => m.value === "CASH" || m.value === "UPI" || m.value === "CARD");

export const methodLabel = (m: string) => PAYMENT_METHODS.find((p) => p.value === m)?.label ?? m;

export const MOVEMENT_LABELS: Record<string, string> = {
  OPENING: "Opening stock",
  PURCHASE: "Purchased",
  SALE: "Sold",
  SALE_RETURN: "Bill cancelled",
  PURCHASE_RETURN: "Purchase removed",
  ADJUSTMENT_IN: "Added (adjustment)",
  ADJUSTMENT_OUT: "Removed (adjustment)",
  DAMAGED: "Damaged",
  EXPIRED: "Expired",
};
