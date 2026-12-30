import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, CalendarDays, Pencil } from "lucide-react";
import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { daysAgo, formatDateTime } from "@/lib/dates";
import { formatMoney, formatPercent, formatQty, num } from "@/lib/money";
import { MOVEMENT_LABELS } from "@/lib/constants";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { FEATURES } from "@/lib/features";
import { profileFor, withVariant } from "@/lib/business";
import { Badge, Card, CardHeader, LinkButton, Row, cx } from "@/components/ui";
import { StockActions } from "./StockActions";
import { PhotoEditor } from "./PhotoEditor";

export async function generateMetadata({ params }: PageProps<"/inventory/[id]">) {
  const { id } = await params;
  const p = await db.product.findUnique({ where: { id }, select: { name: true } });
  return { title: p?.name ?? "Product" };
}

export default async function ProductPage({ params }: PageProps<"/inventory/[id]">) {
  const { shop, role } = await requireShop();
  const { id } = await params;
  const since = daysAgo(30);
  const [p, movements, sold] = await Promise.all([
    db.product.findFirst({ where: { id, shopId: shop.id }, include: { category: true } }),
    db.stockMovement.findMany({ where: { productId: id, shopId: shop.id }, orderBy: { createdAt: "desc" }, take: 50 }),
    db.saleItem.aggregate({
      where: { productId: id, sale: { shopId: shop.id, date: { gte: since } } },
      _sum: { quantity: true, taxable: true },
    }),
  ]);
  if (!p) notFound();

  const stock = num(p.stock);
  const cost = num(p.costPrice);
  const price = num(p.sellingPrice);
  const threshold = p.lowStockAt != null ? num(p.lowStockAt) : num(shop.lowStockDefault);
  const soldQty = num(sold._sum.quantity);
  const perDay = soldQty / 30;
  const daysLeft = perDay > 0 && stock > 0 ? Math.floor(stock / perDay) : null;
  const canManage = can(role, "inventory.manage");
  const expired = p.expiryDate && p.expiryDate < new Date();
  const profile = profileFor(shop.businessType);
  const useCats = FEATURES.categories || profile.categories.length > 0;

  return (
    <>
      <PageHeader
        title={withVariant(p.name, p.size, p.color)}
        subtitle={useCats ? p.category?.name : undefined}
        back="/inventory"
        mobileActions={
          canManage && (
            <Link href={`/inventory/${p.id}/edit`} className="grid size-10 place-items-center rounded-full text-ink-2" aria-label="Edit">
              <Pencil className="size-5" />
            </Link>
          )
        }
        actions={
          canManage && (
            <LinkButton href={`/inventory/${p.id}/edit`} variant="secondary">
              <Pencil className="size-4" /> Edit
            </LinkButton>
          )
        }
      />
      <PageBody className="space-y-4 lg:space-y-6">
        {!p.isActive && (
          <div className="rounded-2xl bg-surface-3 px-4 py-3 text-sm text-ink-2">This item is hidden and does not show while billing.</div>
        )}
        {(canManage || p.imageVersion > 0) && (
          <div className="max-w-sm">
            <PhotoEditor
              productId={p.id}
              url={p.imageVersion > 0 ? `/api/products/${p.id}/image?v=${p.imageVersion}` : null}
              canEdit={canManage}
            />
          </div>
        )}
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-line bg-line lg:grid-cols-4">
          {p.trackStock ? (
            <div className="bg-surface p-4">
              <div className="text-[13px] text-ink-3">In stock</div>
              <div className={cx("font-display text-[28px] leading-tight font-semibold", stock <= 0 ? "text-bad" : stock <= threshold && "text-warn")}>
                {formatQty(stock, p.unit)}
              </div>
              <div className="mt-1 text-[12px] text-ink-3">
                {stock <= 0 ? (
                  <span className="inline-flex items-center gap-1 text-bad">
                    <AlertTriangle className="size-3.5" /> Out of stock
                  </span>
                ) : stock <= threshold ? (
                  <span className="inline-flex items-center gap-1 text-warn">
                    <AlertTriangle className="size-3.5" /> Low (alert at {formatQty(threshold)})
                  </span>
                ) : (
                  `Alert at ${formatQty(threshold)}`
                )}
              </div>
            </div>
          ) : (
            <div className="bg-surface p-4">
              <div className="text-[13px] text-ink-3">In stock</div>
              <div className="font-display text-[28px] leading-tight font-semibold text-ink-3">Not counted</div>
              <div className="mt-1 text-[12px] text-ink-3">Added while billing. Use Stock in or Add stock to start counting.</div>
            </div>
          )}
          <div className="bg-surface p-4">
            <div className="text-[13px] text-ink-3">Selling price</div>
            <div className="font-display text-[28px] leading-tight font-semibold">{formatMoney(price)}</div>
            <div className="mt-1 text-[12px] text-ink-3">
              {shop.gstin ? (num(p.taxRate) > 0 ? `GST ${num(p.taxRate)}%` : "No GST") : `per ${p.unit}`}
            </div>
          </div>
          <div className="bg-surface p-4">
            <div className="text-[13px] text-ink-3">Buying price</div>
            <div className="font-display text-[28px] leading-tight font-semibold">{formatMoney(cost)}</div>
            <div className="mt-1 text-[12px] text-ink-3">Margin {price > 0 && cost > 0 ? formatPercent(((price - cost) / price) * 100) : "—"}</div>
          </div>
          <div className="bg-surface p-4">
            <div className="text-[13px] text-ink-3">Sold in 30 days</div>
            <div className="font-display text-[28px] leading-tight font-semibold">{formatQty(soldQty, p.unit)}</div>
            <div className="mt-1 text-[12px] text-ink-3">
              {daysLeft != null ? `Stock lasts ~${daysLeft} days` : soldQty ? "" : "No sales yet"}
            </div>
          </div>
        </div>

        {canManage && <StockActions productId={p.id} unit={p.unit} isActive={p.isActive} />}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px] lg:gap-6">
          <Card>
            <CardHeader title="Stock history" sub="Every change to this product's stock" />
            {movements.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-ink-3">No stock movements yet.</p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {movements.map((m) => {
                  const q = num(m.quantity);
                  const link = m.saleId ? `/sales/${m.saleId}` : m.purchaseId ? `/purchases/${m.purchaseId}` : null;
                  const body = (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="text-sm font-medium">{MOVEMENT_LABELS[m.type] ?? m.type}</div>
                        <div className="truncate text-[12px] text-ink-3">
                          {formatDateTime(m.createdAt, shop.timezone)}
                          {m.note && `, ${m.note}`}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className={cx("tabular text-sm font-semibold", q >= 0 ? "text-good" : "text-ink")}>
                          {q >= 0 ? "+" : "−"}
                          {formatQty(Math.abs(q), p.unit)}
                        </div>
                        <div className="tabular text-[12px] text-ink-3">Bal. {formatQty(m.balance)}</div>
                      </div>
                    </>
                  );
                  return (
                    <li key={m.id}>
                      {link ? (
                        <Link href={link} className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2 lg:px-5">
                          {body}
                        </Link>
                      ) : (
                        <div className="flex items-center gap-3 px-4 py-2.5 lg:px-5">{body}</div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
          <Card className="h-fit p-4 lg:p-5">
            <div className="mb-1 font-semibold">Details</div>
            <Row label="Unit" value={p.unit} />
            {profile.fields.sizeColour && <Row label="Size" value={p.size ?? "—"} />}
            {profile.fields.sizeColour && <Row label="Colour" value={p.color ?? "—"} />}
            {useCats && <Row label="Category" value={p.category?.name ?? "—"} />}
            {profile.fields.batch && <Row label="Batch no." value={p.sku ?? "—"} />}
            {profile.fields.mrp && <Row label="MRP" value={p.mrp != null ? formatMoney(num(p.mrp)) : "—"} />}
            <Row label="Barcode" value={p.barcode ?? "—"} />
            {shop.gstin && <Row label="HSN" value={p.hsn ?? "—"} />}
            <Row label="Stock worth" value={formatMoney(Math.max(stock, 0) * cost)} />
            {(FEATURES.expiry || profile.fields.expiry) && p.expiryDate && (
              <Row
                label="Expiry"
                value={
                  <Badge tone={expired ? "bad" : "neutral"}>
                    <CalendarDays className="size-3" />
                    {p.expiryDate.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" })}
                  </Badge>
                }
              />
            )}
          </Card>
        </div>
      </PageBody>
    </>
  );
}
