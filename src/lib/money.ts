// Money helpers shared by server and client code. All money math is done in
// numbers rounded to paise; Prisma Decimals are converted at the boundary.

type DecimalLike = { toNumber(): number } | number | string | null | undefined;

export function num(v: DecimalLike): number {
  if (v == null) return 0;
  if (typeof v === "number") return v;
  if (typeof v === "string") return Number(v) || 0;
  return v.toNumber();
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100;
}

export function round3(n: number): number {
  return Math.round((n + Number.EPSILON) * 1000) / 1000;
}

const formatters = new Map<string, Intl.NumberFormat>();

function formatter(currency: string, compact: boolean, digits: 0 | 2) {
  const key = `${currency}|${compact}|${digits}`;
  let f = formatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      notation: compact ? "compact" : "standard",
      maximumFractionDigits: compact ? 1 : digits,
      minimumFractionDigits: compact ? 0 : digits,
    });
    formatters.set(key, f);
  }
  return f;
}

/**
 * Money for display. One rule across the app: paise are shown only when they
 * are not zero (₹1,134 but ₹98.50). Invoices pass `decimals: true` to always
 * print two decimals; `decimals: false` always rounds to the rupee.
 */
export function formatMoney(value: DecimalLike, currency = "INR", opts?: { compact?: boolean; decimals?: boolean }) {
  const n = num(value);
  if (opts?.compact) return formatter(currency, true, 0).format(n);
  const digits: 0 | 2 = opts?.decimals === true ? 2 : opts?.decimals === false ? 0 : hasPaise(n) ? 2 : 0;
  return formatter(currency, false, digits).format(n);
}

function hasPaise(n: number) {
  return Math.abs(round2(n) - Math.round(n)) >= 0.005;
}

export function formatQty(value: DecimalLike, unit?: string) {
  const n = num(value);
  const s = Number.isInteger(n) ? String(n) : n.toFixed(3).replace(/\.?0+$/, "");
  return unit ? `${s} ${unit}` : s;
}

export function formatPercent(value: number, digits = 1) {
  if (!Number.isFinite(value)) return "—";
  return `${value.toFixed(digits)}%`;
}
