/** Where the shop's logo can be loaded from: an uploaded logo, an old logo URL, or none. */
export function shopLogoSrc(shop: { id: string; logoVersion: number; logoUrl: string | null }) {
  if (shop.logoVersion > 0) return `/api/shops/${shop.id}/logo?v=${shop.logoVersion}`;
  return shop.logoUrl || null;
}
