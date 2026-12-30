import { requireFeature } from "@/lib/feature-gate";
import Link from "next/link";
import { requireShop } from "@/lib/auth";
import { resolveRange } from "@/lib/dates";
import { formatMoney, formatPercent, formatQty } from "@/lib/money";
import { dailySeries, expenseBreakdown, summary, topProducts } from "@/lib/reports";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { RangeTabs } from "@/components/RangeTabs";
import { SalesChart } from "@/components/charts/SalesChart";
import { BarList } from "@/components/charts/BarList";
import { Delta } from "@/components/StatTile";
import { Card, CardHeader, cx } from "@/components/ui";

export const metadata = { title: "Profit report" };

export default async function ReportsPage({ searchParams }: PageProps<"/reports">) {
  requireFeature("reports");
  const { shop } = await requireShop("reports.view");
  const sp = await searchParams;
  const tz = shop.timezone;
  const range = resolveRange(tz, typeof sp.range === "string" ? sp.range : undefined, undefined, "month");
  const span = range.to.getTime() - range.from.getTime();
  const prevRange = { from: new Date(range.from.getTime() - span), to: range.from };

  const [s, prev, series, byRevenue, byProfit, expenses] = await Promise.all([
    summary(shop.id, range),
    summary(shop.id, prevRange),
    dailySeries(shop.id, tz, range),
    topProducts(shop.id, range, "revenue", 8),
    topProducts(shop.id, range, "profit", 8),
    expenseBreakdown(shop.id, range),
  ]);
  const m = (v: number) => formatMoney(v);

  const lines: { label: string; value: number; kind?: "sub" | "total" | "minus"; note?: string; prev?: number; invert?: boolean }[] = [
    { label: "Sales (incl. GST)", value: s.salesTotal, note: `${s.salesCount} bills`, prev: prev.salesTotal },
    { label: "GST collected", value: s.tax, kind: "minus", note: "Goes to the government, not yours" },
    { label: "Sales without GST", value: s.revenue, kind: "sub", note: s.discount > 0 ? `after ${m(s.discount)} bill discounts` : undefined, prev: prev.revenue },
    { label: "Cost of items sold", value: s.cogs, kind: "minus", note: "What you paid for the items you sold" },
    { label: "Profit before expenses", value: s.grossProfit, kind: "sub", note: `margin ${formatPercent(s.grossMargin)}`, prev: prev.grossProfit },
    { label: "Expenses", value: s.expenses, kind: "minus", note: `${s.expensesCount} entries`, prev: prev.expenses, invert: true },
    { label: "Stock loss", value: s.stockLoss, kind: "minus", note: "Damaged, expired or missing items" },
    { label: "Your profit", value: s.netProfit, kind: "total", note: `margin ${formatPercent(s.netMargin)}`, prev: prev.netProfit },
  ];

  return (
    <>
      <PageHeader title="Profit report" subtitle={range.label} />
      <PageBody className="space-y-4 lg:space-y-6">
        <RangeTabs current={range.key} basePath="/reports" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[400px_1fr] lg:gap-6">
          <Card className="h-fit">
            <CardHeader title="Statement" sub={`${range.label}, compared with the period before`} />
            <div className="px-4 pb-4 lg:px-5">
              {lines.map((l) => (
                <div
                  key={l.label}
                  className={cx(
                    "flex items-start justify-between gap-3 py-2",
                    l.kind === "sub" && "border-t border-line font-medium",
                    l.kind === "total" && "mt-1 border-t-2 border-ink pt-3 text-[17px] font-semibold",
                  )}
                >
                  <div className="min-w-0">
                    <div className={cx("text-sm", l.kind === "minus" && "text-ink-2", l.kind === "total" && "text-[16px]")}>
                      {l.kind === "minus" ? "− " : ""}
                      {l.label}
                    </div>
                    {l.note && <div className="text-[12px] font-normal text-ink-3">{l.note}</div>}
                  </div>
                  <div className="text-right">
                    <div className={cx("tabular text-sm", l.kind === "total" && "text-[17px]", l.kind === "total" && l.value < 0 && "text-bad")}>{m(l.value)}</div>
                    {l.prev != null && <Delta now={l.value} prev={l.prev} invert={l.invert} />}
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <div className="space-y-4 lg:space-y-6">
            <Card>
              <CardHeader title="Sales and profit" sub={range.label} />
              <div className="px-3 pb-4 lg:px-5">
                <SalesChart data={series} height={260} />
              </div>
            </Card>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:gap-6">
              <Card>
                <CardHeader title="Selling most" />
                <div className="px-4 pb-4 lg:px-5">
                  <BarList
                    rows={byRevenue.map((t) => ({
                      key: t.productId ?? t.name,
                      label: t.productId ? <Link href={`/inventory/${t.productId}`} className="hover:underline">{t.name}</Link> : t.name,
                      value: t.revenue,
                      sub: formatQty(t.qty, t.unit),
                    }))}
                    empty="No sales in this period"
                  />
                </div>
              </Card>
              <Card>
                <CardHeader title="Earning most" />
                <div className="px-4 pb-4 lg:px-5">
                  <BarList
                    rows={byProfit
                      .filter((t) => t.profit > 0)
                      .map((t) => ({
                        key: t.productId ?? t.name,
                        label: t.productId ? <Link href={`/inventory/${t.productId}`} className="hover:underline">{t.name}</Link> : t.name,
                        value: t.profit,
                        sub: t.revenue > 0 ? formatPercent((t.profit / t.revenue) * 100, 0) : undefined,
                      }))}
                    empty="No profit data in this period"
                  />
                </div>
              </Card>
            </div>
            <Card>
              <CardHeader title="Where the money went" sub="Expenses by category" />
              <div className="px-4 pb-4 lg:px-5">
                <BarList rows={expenses.map((e) => ({ key: e.category, label: e.category, value: e.amount }))} empty="No expenses in this period" />
              </div>
            </Card>
          </div>
        </div>
      </PageBody>
    </>
  );
}
