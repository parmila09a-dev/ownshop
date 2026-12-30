import "server-only";
import type { Tx } from "./db";

const MAX_BYTES = 400 * 1024; // photos are compressed in the browser to ~20–60 KB
const DATA_URL = /^data:(image\/(?:jpeg|webp|png));base64,([A-Za-z0-9+/=]+)$/;

/** Validate a browser-compressed photo sent as a data URL. */
export function parsePhoto(dataUrl: string) {
  const m = DATA_URL.exec(dataUrl);
  if (!m) throw new Error("That photo could not be read. Please take it again.");
  const data = Buffer.from(m[2], "base64");
  if (data.length > MAX_BYTES) throw new Error("That photo is too large. Please take it again.");
  return { mime: m[1], data };
}

/** Save (or remove, with null) a product's photo and bump its version for cache busting. */
export async function storePhoto(tx: Tx, productId: string, dataUrl: string | null) {
  if (dataUrl === null) {
    await tx.productImage.deleteMany({ where: { productId } });
    await tx.product.update({ where: { id: productId }, data: { imageVersion: 0 } });
    return;
  }
  const { mime, data } = parsePhoto(dataUrl);
  await tx.productImage.upsert({
    where: { productId },
    create: { productId, mime, data: new Uint8Array(data) },
    update: { mime, data: new Uint8Array(data) },
  });
  const p = await tx.product.findUniqueOrThrow({ where: { id: productId }, select: { imageVersion: true } });
  await tx.product.update({ where: { id: productId }, data: { imageVersion: Math.max(p.imageVersion, 0) + 1 } });
}
