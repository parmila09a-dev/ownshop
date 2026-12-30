/**
 * Public base URL for links that leave the app (WhatsApp invoices, payment
 * pages). Set APP_URL in production, e.g. https://app.ownshop.in — otherwise a
 * link shared from a laptop on the shop's Wi-Fi would point at 192.168.x.x,
 * which customers cannot open.
 */
export function appUrl() {
  const u = process.env.APP_URL?.trim();
  return u ? u.replace(/\/+$/, "") : null;
}

/** Absolute URL for a path, falling back to the request origin on the client. */
export function absoluteUrl(path: string, base: string | null) {
  if (base) return `${base}${path}`;
  if (typeof window !== "undefined") return `${window.location.origin}${path}`;
  return path;
}
