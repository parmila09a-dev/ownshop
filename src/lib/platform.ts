import "server-only";

/** Where shop owners pay for their plan (shown on /plan). */
export function platformPay() {
  const upiId = process.env.PLATFORM_UPI_ID?.trim() || null;
  const name = process.env.PLATFORM_NAME?.trim() || "OwnShop";
  const phone = process.env.PLATFORM_PHONE?.trim() || null;
  return { upiId, name, phone };
}
