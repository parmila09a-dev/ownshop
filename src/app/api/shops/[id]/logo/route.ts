import { db } from "@/lib/db";

// Shop logo. Public on purpose: it prints on invoices that customers open from WhatsApp.
// URLs carry ?v=<logoVersion>, so responses can be cached for a long time.
export async function GET(_req: Request, ctx: RouteContext<"/api/shops/[id]/logo">) {
  const { id } = await ctx.params;
  const logo = await db.shopLogo.findUnique({ where: { shopId: id } });
  if (!logo) return new Response(null, { status: 404 });
  return new Response(new Uint8Array(logo.data), {
    headers: { "Content-Type": logo.mime, "Cache-Control": "public, max-age=31536000, immutable" },
  });
}
