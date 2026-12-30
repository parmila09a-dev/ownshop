import Link from "next/link";
import { ChevronRight, Plus, ReceiptText } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, formatDateTime, resolveRange } from "@/lib/dates";
import { formatMoney, num } from "@/lib/money";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { RangeTabs } from "@/components/RangeTabs";
import { SearchBox } from "@/components/SearchBox";
import { FilterChips } from "@/components/FilterChips";
import { PAGE_SIZE, Pager, pageFrom } from "@/components/Pager";
import { Card, EmptyState, Figures, LinkButton, StatusBadge } from "@/components/ui";

export const metadata = { title: "Bills" };

export default async function SalesPage({ searchParams }: PageProps<"/sales">) {
  const { shop } = await requireShop();
  const sp = await searchParams;
  const tz = shop.timezone;
  const range = resolveRange(tz, typeof sp.range === "string" ? sp.range : undefined, undefined, "30d");
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" && ["PAID", "PARTIAL", "UNPAID"].includes(sp.status) ? sp.status : "";
  const page = pageFrom(sp);

  const where: Prisma.SaleWhereInput = {
    shopId: shop.id,
    date: { gte: range.from, lt: range.to },
    ...(status === "UNPAID" ? { due: { gt: 0 } } : status ? { status: status as "PAID" | "PARTIAL" } : {}),
    ...(q
      ? {
          OR: [
            { invoiceNo: { contains: q, mode: "insensitive" } },
            { customerName: { contains: q, mode: "insensitive" } },
            { customerPhone: { contains: q } },
          ],
        }
      : {}),
  };

  const [sales, count, agg] = await Promise.all([
    db.sale.findMany({
      where,
      orderBy: { date: "desc" },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      include: { _count: { select: { items: true } } },
    }),
    db.sale.count({ where }),
    db.sale.aggregate({ where, _sum: { total: true, paid: true, due: true } }),
  ]);

  return (
    <>
      <PageHeader
        title="Bills"
        subtitle={range.label}
        actions={
          <LinkButton href="/sales/new">
            <Plus className="size-4" /> New bill
          </LinkButton>
        }
      />
      <PageBody className="space-y-4">
        <RangeTabs current={range.key} basePath="/sales" extra={q ? { q } : undefined} />

        <Figures
          items={[
            { label: "Billed", value: formatMoney(num(agg._sum.total), "INR", { decimals: false }), sub: `${count} bills` },
            { label: "Collected", value: formatMoney(num(agg._sum.paid), "INR", { decimals: false }) },
            { label: "On udhaar", value: formatMoney(num(agg._sum.due), "INR", { decimals: false }), tone: num(agg._sum.due) > 0 ? "bad" : undefined },
          ]}
        />

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchBox placeholder="Search bill number, name or phone" className="lg:w-80" />
          <FilterChips
            basePath="/sales"
            param="status"
            current={status}
            params={sp}
            options={[
              { value: "", label: "All" },
              { value: "PAID", label: "Paid" },
              { value: "PARTIAL", label: "Partly paid" },
              { value: "UNPAID", label: "Udhaar left" },
            ]}
          />
        </div>

        {sales.length === 0 ? (
          <Card>
            <EmptyState
              icon={<ReceiptText className="size-5" />}
              title={q || status ? "No bills match" : "No bills in this period"}
              body={q || status ? "Try a different search or filter." : "Bills you make will show up here."}
              action={
                <LinkButton href="/sales/new" size="sm">
                  <Plus className="size-4" /> New bill
                </LinkButton>
              }
            />
          </Card>
        ) : (
          <>
            {/* Phone: cards */}
            <Card className="divide-y divide-line lg:hidden">
              {sales.map((s) => (
                <Link key={s.id} href={`/sales/${s.id}`} className="flex items-center gap-3 px-4 py-3 active:bg-surface-3">
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[15px] font-medium">{s.customerName ?? "Cash customer"}</div>
                    <div className="text-[12px] text-ink-3">
                      {s.invoiceNo}, {formatDateTime(s.date, tz)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="tabular text-[15px] font-semibold">{formatMoney(num(s.total))}</div>
                    {s.status !== "PAID" ? (
                      <div className="tabular text-[12px] text-bad">Due {formatMoney(num(s.due))}</div>
                    ) : (
                      <div className="text-[12px] text-good">Paid</div>
                    )}
                  </div>
                  <ChevronRight className="size-4 text-ink-3" />
                </Link>
              ))}
            </Card>

            {/* Desktop: table */}
            <Card className="hidden overflow-hidden lg:block">
              <table className="w-full text-sm">
                <thead className="bg-surface-2 text-left text-[12px] font-medium text-ink-3">
                  <tr>
                    <th className="px-5 py-3 font-medium">Bill</th>
                    <th className="px-3 py-3 font-medium">Date</th>
                    <th className="px-3 py-3 font-medium">Customer</th>
                    <th className="px-3 py-3 text-right font-medium">Items</th>
                    <th className="px-3 py-3 text-right font-medium">Total</th>
                    <th className="px-3 py-3 text-right font-medium">Due</th>
                    <th className="px-5 py-3 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {sales.map((s) => (
                    <tr key={s.id} className="group hover:bg-surface-2">
                      <td className="px-5 py-3 font-medium">
                        <Link href={`/sales/${s.id}`} className="hover:text-brand">
                          {s.invoiceNo}
                        </Link>
                      </td>
                      <td className="px-3 py-3 text-ink-2">{formatDate(s.date, tz, { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}</td>
                      <td className="px-3 py-3">
                        {s.customerId ? (
                          <Link href={`/customers/${s.customerId}`} className="hover:text-brand">
                            {s.customerName}
                          </Link>
                        ) : (
                          <span className="text-ink-3">{s.customerName ?? "Cash customer"}</span>
                        )}
                      </td>
                      <td className="tabular px-3 py-3 text-right text-ink-2">{s._count.items}</td>
                      <td className="tabular px-3 py-3 text-right font-medium">{formatMoney(num(s.total))}</td>
                      <td className={`tabular px-3 py-3 text-right ${num(s.due) > 0 ? "text-bad" : "text-ink-3"}`}>
                        {num(s.due) > 0 ? formatMoney(num(s.due)) : "—"}
                      </td>
                      <td className="px-5 py-3">
                        <Link href={`/sales/${s.id}`} className="flex items-center justify-between">
                          <StatusBadge status={s.status} />
                          <ChevronRight className="size-4 text-ink-3 opacity-0 group-hover:opacity-100" />
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
            <Pager basePath="/sales" params={sp} page={page} total={count} />
          </>
        )}
      </PageBody>
    </>
  );
}
