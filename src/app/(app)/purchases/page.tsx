import Link from "next/link";
import { ChevronRight, Plus, ShoppingCart } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, resolveRange } from "@/lib/dates";
import { formatMoney, num } from "@/lib/money";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { RangeTabs } from "@/components/RangeTabs";
import { SearchBox } from "@/components/SearchBox";
import { PAGE_SIZE, Pager, pageFrom } from "@/components/Pager";
import { Card, EmptyState, Figures, LinkButton, StatusBadge } from "@/components/ui";

export const metadata = { title: "Stock in" };

export default async function PurchasesPage({ searchParams }: PageProps<"/purchases">) {
  const { shop, role } = await requireShop();
  const sp = await searchParams;
  const tz = shop.timezone;
  const range = resolveRange(tz, typeof sp.range === "string" ? sp.range : undefined, undefined, "30d");
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const page = pageFrom(sp);
  const where: Prisma.PurchaseWhereInput = {
    shopId: shop.id,
    date: { gte: range.from, lt: range.to },
    ...(q
      ? {
          OR: [
            { billNo: { contains: q, mode: "insensitive" } },
            { supplier: { name: { contains: q, mode: "insensitive" } } },
            { items: { some: { name: { contains: q, mode: "insensitive" } } } },
          ],
        }
      : {}),
  };
  const [rows, count, agg] = await Promise.all([
    db.purchase.findMany({
      where,
      orderBy: { date: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { supplier: { select: { name: true } }, _count: { select: { items: true } } },
    }),
    db.purchase.count({ where }),
    db.purchase.aggregate({ where, _sum: { total: true, paid: true, due: true } }),
  ]);
  const canManage = can(role, "purchases.manage");

  return (
    <>
      <PageHeader
        title="Stock in"
        subtitle={`Stock you bought, ${range.label.toLowerCase()}`}
        back="/more"
        mobileActions={
          canManage && (
            <Link href="/purchases/new" className="grid size-10 place-items-center rounded-full text-brand" aria-label="Add stock in">
              <Plus className="size-6" />
            </Link>
          )
        }
        actions={
          canManage && (
            <LinkButton href="/purchases/new">
              <Plus className="size-4" /> Stock in
            </LinkButton>
          )
        }
      />
      <PageBody className="space-y-4">
        <RangeTabs current={range.key} basePath="/purchases" keys={["today", "7d", "30d", "month", "lastmonth"]} />
        <Figures
          items={[
            { label: "Bought", value: formatMoney(num(agg._sum.total), "INR", { decimals: false }), sub: `${count} bills` },
            { label: "Paid", value: formatMoney(num(agg._sum.paid), "INR", { decimals: false }) },
            { label: "You still owe", value: formatMoney(num(agg._sum.due), "INR", { decimals: false }), tone: num(agg._sum.due) > 0 ? "bad" : undefined },
          ]}
        />
        <SearchBox placeholder="Search supplier, bill no. or item" className="lg:w-80" />
        {rows.length === 0 ? (
          <Card>
            <EmptyState
              icon={<ShoppingCart className="size-5" />}
              title={q ? "Nothing matches" : "No stock in for this period"}
              body="Write down stock you buy. Your item stock and what you owe update by themselves."
              action={
                canManage && (
                  <LinkButton href="/purchases/new" size="sm">
                    <Plus className="size-4" /> Stock in
                  </LinkButton>
                )
              }
            />
          </Card>
        ) : (
          <>
            <Card className="divide-y divide-line lg:hidden">
              {rows.map((p) => (
                <Link key={p.id} href={`/purchases/${p.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-surface-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{p.supplier?.name ?? "Cash purchase"}</div>
                    <div className="text-[12px] text-ink-3">
                      {formatDate(p.date, tz)}
                      {p.billNo && `, bill ${p.billNo}`}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="tabular text-[15px] font-semibold">{formatMoney(num(p.total))}</div>
                    {num(p.due) > 0 ? <div className="tabular text-[12px] text-bad">Due {formatMoney(num(p.due))}</div> : <div className="text-[12px] text-good">Paid</div>}
                  </div>
                  <ChevronRight className="size-4 text-ink-3" />
                </Link>
              ))}
            </Card>
            <Card className="hidden overflow-hidden lg:block">
              <table className="w-full text-sm">
                <thead className="bg-surface-2 text-left text-[12px] font-medium text-ink-3">
                  <tr>
                    <th className="px-5 py-3 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Supplier</th>
                    <th className="px-3 py-3 font-medium">Bill no.</th>
                    <th className="px-3 py-3 text-right font-medium">Items</th>
                    <th className="px-3 py-3 text-right font-medium">Total</th>
                    <th className="px-3 py-3 text-right font-medium">Due</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {rows.map((p) => (
                    <tr key={p.id} className="hover:bg-surface-2">
                      <td className="px-5 py-3">
                        <Link href={`/purchases/${p.id}`} className="font-medium hover:text-brand">
                          {formatDate(p.date, tz)}
                        </Link>
                      </td>
                      <td className="px-3 py-3">{p.supplier?.name ?? <span className="text-ink-3">Cash purchase</span>}</td>
                      <td className="px-3 py-3 text-ink-2">{p.billNo ?? "—"}</td>
                      <td className="tabular px-3 py-3 text-right text-ink-2">{p._count.items}</td>
                      <td className="tabular px-3 py-3 text-right font-medium">{formatMoney(num(p.total))}</td>
                      <td className={`tabular px-3 py-3 text-right ${num(p.due) > 0 ? "text-bad" : "text-ink-3"}`}>{num(p.due) > 0 ? formatMoney(num(p.due)) : "—"}</td>
                      <td className="px-5 py-3">
                        <StatusBadge status={p.status} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Pager basePath="/purchases" params={sp} page={page} total={count} />
          </>
        )}
      </PageBody>
    </>
  );
}
