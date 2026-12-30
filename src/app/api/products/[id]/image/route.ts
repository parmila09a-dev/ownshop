import { db } from "@/lib/db";
import { getSession } from "@/lib/auth";

// Product photo. URLs carry ?v=<imageVersion>, so responses can be cached forever.
export async function GET(_req: Request, ctx: RouteContext<"/api/products/[id]/image">) {
  const session = await getSession();
  if (!session) return new Response(null, { status: 401 });
  const { id } = await ctx.params;
  const img = await db.productImage.findUnique({
    where: { productId: id },
    include: { product: { select: { shopId: true } } },
  });
  if (!img) return new Response(null, { status: 404 });
  const member = await db.shopMember.findFirst({ where: { shopId: img.product.shopId, userId: session.userId, active: true } });
  if (!member) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(img.data), {
    headers: { "Content-Type": img.mime, "Cache-Control": "private, max-age=31536000, immutable" },
  });
}
