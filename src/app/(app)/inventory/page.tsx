import Link from "next/link";
import { AlertTriangle, ChevronRight, Package } from "lucide-react";
import { Prisma } from "@/generated/prisma/client";
import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoney, formatPercent, formatQty, num } from "@/lib/money";
import { stockValue } from "@/lib/reports";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { SearchBox } from "@/components/SearchBox";
import { FilterChips } from "@/components/FilterChips";
import { PAGE_SIZE, Pager, pageFrom } from "@/components/Pager";
import { Badge, Card, EmptyState, Figures } from "@/components/ui";
import { FEATURES } from "@/lib/features";
import { profileFor, unitsFor, withVariant } from "@/lib/business";
import { daysSince } from "@/lib/dates";
import { ProductThumb } from "@/components/ProductThumb";
import { AddFirstItem, AddItemButtons } from "./AddItemButtons";

export const metadata = { title: "Items" };

type Row = {
  id: string;
  name: string;
  sku: string | null;
  unit: string;
  stock: Prisma.Decimal;
  costPrice: Prisma.Decimal;
  sellingPrice: Prisma.Decimal;
  threshold: Prisma.Decimal;
  category: string | null;
  isActive: boolean;
  imageVersion: number;
  trackStock: boolean;
  size: string | null;
  color: string | null;
  expiryDate: Date | null;
};

export default async function InventoryPage({ searchParams }: PageProps<"/inventory">) {
  const { shop, role } = await requireShop();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const filter = typeof sp.filter === "string" ? sp.filter : "";
  const profile = profileFor(shop.businessType);
  // Categories, size/colour and expiry show for the kinds of shop that use them.
  const useCats = FEATURES.categories || profile.categories.length > 0;
  const setup = { units: unitsFor(shop.businessType), example: profile.examples[0], countStock: profile.trackStock, itemWord: profile.itemWord };
  const category = useCats && typeof sp.category === "string" ? sp.category : "";
  const page = pageFrom(sp);
  const def = num(shop.lowStockDefault);

  const conds: Prisma.Sql[] = [Prisma.sql`p."shopId" = ${shop.id}`];
  conds.push(filter === "archived" ? Prisma.sql`p."isActive" = false` : Prisma.sql`p."isActive" = true`);
  if (filter === "low") conds.push(Prisma.sql`p."trackStock" AND p.stock <= COALESCE(p."lowStockAt", ${def}) AND p.stock > 0`);
  if (filter === "out") conds.push(Prisma.sql`p."trackStock" AND p.stock <= 0`);
  if (category) conds.push(Prisma.sql`p."categoryId" = ${category}`);
  if (q) {
    const like = `%${q}%`;
    conds.push(Prisma.sql`(p.name ILIKE ${like} OR p.sku ILIKE ${like} OR p.size ILIKE ${like} OR p.color ILIKE ${like} OR p.barcode = ${q})`);
  }
  const where = Prisma.join(conds, " AND ");

  const [rows, [{ count }], counts, categories, value] = await Promise.all([
    db.$queryRaw<Row[]>`
      SELECT p.id, p.name, p.sku, p.unit, p.stock, p."costPrice", p."sellingPrice", p."isActive", p."imageVersion", p."trackStock", p.size, p.color, p."expiryDate",
             COALESCE(p."lowStockAt", ${def}) AS threshold, c.name AS category
      FROM "Product" p LEFT JOIN "Category" c ON c.id = p."categoryId"
      WHERE ${where}
      ORDER BY p.name ASC
      LIMIT ${PAGE_SIZE} OFFSET ${(page - 1) * PAGE_SIZE}`,
    db.$queryRaw<{ count: bigint }[]>`SELECT COUNT(*) AS count FROM "Product" p WHERE ${where}`,
    db.$queryRaw<{ low: bigint; out: bigint; all: bigint }[]>`
      SELECT COUNT(*) FILTER (WHERE "trackStock" AND stock <= COALESCE("lowStockAt", ${def}) AND stock > 0) AS low,
             COUNT(*) FILTER (WHERE "trackStock" AND stock <= 0) AS out, COUNT(*) AS all
      FROM "Product" WHERE "shopId" = ${shop.id} AND "isActive" = true`,
    db.category.findMany({ where: { shopId: shop.id }, orderBy: { name: "asc" }, select: { id: true, name: true } }),
    stockValue(shop.id),
  ]);
  const c = counts[0];
  const canManage = can(role, "inventory.manage");

  return (
    <>
      <PageHeader
        title={profile.itemsLabel}
        large
        subtitle={`${Number(c.all)} ${Number(c.all) === 1 ? profile.itemWord : `${profile.itemWord === "dish" ? "dishes" : `${profile.itemWord}s`}`}`}
        mobileActions={canManage && <AddItemButtons compact setup={setup} />}
        actions={canManage && <AddItemButtons setup={setup} />}
      />
      <PageBody className="space-y-4">
        {profile.trackStock && (
          <Figures
            items={[
              { label: "Stock worth", value: formatMoney(value.value, "INR", { decimals: false }), sub: "at buying price" },
              { label: "Running low", value: Number(c.low), tone: Number(c.low) > 0 ? "warn" : undefined, href: "/inventory?filter=low" },
              { label: "Out of stock", value: Number(c.out), tone: Number(c.out) > 0 ? "bad" : undefined, href: "/inventory?filter=out" },
              { label: "Worth at selling price", value: formatMoney(value.retail, "INR", { decimals: false }), wide: true },
            ]}
          />
        )}

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchBox placeholder={profile.fields.sizeColour ? "Search name, size or colour" : `Search ${profile.itemsLabel.toLowerCase()}`} className="lg:w-80" />
          <FilterChips
            basePath="/inventory"
            param="filter"
            current={filter}
            params={sp}
            options={[
              { value: "", label: "All" },
              ...(profile.trackStock
                ? [
                  { value: "low", label: "Running low", count: Number(c.low) },
                  { value: "out", label: "Out of stock", count: Number(c.out) },
                ]
                : []),
              { value: "archived", label: "Hidden" },
            ]}
          />
        </div>
        {useCats && categories.length > 0 && (
          <FilterChips
            basePath="/inventory"
            param="category"
            current={category}
            params={sp}
            options={[{ value: "", label: "All categories" }, ...categories.map((x) => ({ value: x.id, label: x.name }))]}
          />
        )}

        {rows.length === 0 ? (
          <Card>
            {!(q || filter || category) && canManage ? (
              <AddFirstItem setup={setup} />
            ) : (
              <EmptyState icon={<Package className="size-5" />} title="No items match" body="Try another search or filter." />
            )}
          </Card>
        ) : (
          <>
            <Card className="divide-y divide-line lg:hidden">
              {rows.map((p) => {
                const stock = num(p.stock);
                const low = stock <= num(p.threshold);
                return (
                  <Link key={p.id} href={`/inventory/${p.id}`} className="flex items-center gap-3 px-4 py-2.5 active:bg-surface-3">
                    <ProductThumb id={p.id} name={p.name} imageVersion={p.imageVersion} className="size-12 text-[14px]" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-medium">{withVariant(p.name, p.size, p.color)}</div>
                      <div className="tabular truncate text-[13px] text-ink-3">
                        {formatMoney(num(p.sellingPrice))}
                        {useCats && p.category && `, ${p.category}`}
                        <Expiry date={p.expiryDate} on={!!profile.fields.expiry} />
                      </div>
                    </div>
                    {p.trackStock ? (
                      <div className={`tabular flex items-center gap-1 text-right text-sm font-medium ${stock <= 0 ? "text-bad" : low ? "text-warn" : ""}`}>
                        {low && <AlertTriangle className="size-3.5" />}
                        {formatQty(stock, p.unit)}
                      </div>
                    ) : profile.trackStock ? (
                      <div className="text-right text-[13px] text-ink-3">Stock not counted</div>
                    ) : null}
                    <ChevronRight className="size-4 text-ink-3" />
                  </Link>
                );
              })}
            </Card>

            <Card className="hidden overflow-hidden lg:block">
              <table className="w-full text-sm">
                <thead className="bg-surface-2 text-left text-[13px] text-ink-3">
                  <tr>
                    <th className="px-5 py-3 font-medium">Item</th>
                    {useCats && <th className="px-3 py-3 font-medium">Category</th>}
                    <th className="px-3 py-3 text-right font-medium">In stock</th>
                    <th className="px-3 py-3 text-right font-medium">Buying price</th>
                    <th className="px-3 py-3 text-right font-medium">Selling price</th>
                    <th className="px-3 py-3 text-right font-medium">Margin</th>
                    <th className="px-5 py-3 text-right font-medium">Stock value</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((p) => {
                    const stock = num(p.stock);
                    const cost = num(p.costPrice);
                    const price = num(p.sellingPrice);
                    const low = stock <= num(p.threshold);
                    return (
                      <tr key={p.id} className="hover:bg-surface-2">
                        <td className="px-5 py-2">
                          <Link href={`/inventory/${p.id}`} className="flex items-center gap-3 font-medium hover:text-brand">
                            <ProductThumb id={p.id} name={p.name} imageVersion={p.imageVersion} className="size-8 text-[11px]" />
                            <span>
                              {withVariant(p.name, p.size, p.color)}
                              <Expiry date={p.expiryDate} on={!!profile.fields.expiry} />
                            </span>
                          </Link>
                        </td>
                        {useCats && <td className="px-3 py-3 text-ink-2">{p.category ?? "—"}</td>}
                        <td className="tabular px-3 py-3 text-right">
                          {!p.trackStock ? (
                            <span className="text-[13px] text-ink-3">{profile.trackStock ? "Not counted" : "—"}</span>
                          ) : stock <= 0 ? (
                            <Badge tone="bad">
                              <AlertTriangle className="size-3" /> {formatQty(stock, p.unit)}
                            </Badge>
                          ) : low ? (
                            <Badge tone="warn">
                              <AlertTriangle className="size-3" /> {formatQty(stock, p.unit)}
                            </Badge>
                          ) : (
                            formatQty(stock, p.unit)
                          )}
                        </td>
                        <td className="tabular px-3 py-3 text-right text-ink-2">{formatMoney(cost)}</td>
                        <td className="tabular px-3 py-3 text-right font-medium">{formatMoney(price)}</td>
                        <td className="tabular px-3 py-3 text-right text-ink-2">{price > 0 && cost > 0 ? formatPercent(((price - cost) / price) * 100) : "—"}</td>
                        <td className="tabular px-5 py-3 text-right">{formatMoney(Math.max(stock, 0) * cost, "INR", { decimals: false })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Card>
            <Pager basePath="/inventory" params={sp} page={page} total={Number(count)} />
          </>
        )}
      </PageBody>
    </>
  );
}

/** "Expires in 12 days" / "Expired" for shops that track expiry (only when it matters: within 60 days). */
function Expiry({ date, on }: { date: Date | null; on: boolean }) {
  if (!on || !date) return null;
  const left = -daysSince(date);
  if (left > 60) return null;
  return (
    <span className={left <= 0 ? "ml-1.5 font-medium text-bad" : left <= 30 ? "ml-1.5 font-medium text-warn" : "ml-1.5"}>
      {left <= 0 ? "Expired" : `Expires in ${left} ${left === 1 ? "day" : "days"}`}
    </span>
  );
}
