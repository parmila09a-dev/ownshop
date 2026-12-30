import Link from "next/link";
import {
  AlertTriangle,
  BadgeCheck,
  Boxes,
  ChevronRight,
  Lock,
  Package,
  PackageOpen,
  Plus,
  Settings2,
  Wallet,
} from "lucide-react";
import { requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { addDays, dayKey, dayStart, formatDate, formatDateTime, resolveRange } from "@/lib/dates";
import { formatMoney, formatQty, num, round2 } from "@/lib/money";
import {
  activeProductCount,
  dailySeries,
  expiringSoon,
  lowStock,
  moneyIn,
  summary,
  topProducts,
} from "@/lib/reports";
import { totalReceivable } from "@/lib/ledger";
import { planState } from "@/lib/plans";
import { profileFor } from "@/lib/business";
import { PageBody } from "@/components/shell/PageHeader";
import { RangeTabs } from "@/components/RangeTabs";
import { SalesChart } from "@/components/charts/SalesChart";
import { BarList } from "@/components/charts/BarList";
import { Card, CardHeader, EmptyState, LinkButton, cx } from "@/components/ui";
import { ProductThumb } from "@/components/ProductThumb";

export const metadata = { title: "Home" };

const fmt = (v: number) => formatMoney(v, "INR", { decimals: false });

/** Home: how today is going, in the order a shopkeeper asks — sales, where the money went, what to do next. */
export default async function DashboardPage({
  searchParams,
}: PageProps<"/dashboard">) {
  const { shop } = await requireShop();
  const sp = await searchParams;
  const tz = shop.timezone;
  const plan = planState(shop);
  const on = (k: (typeof plan.usable)[number]) => plan.usable.includes(k);
  const B = on("bills");
  const I = on("items");
  const U = on("udhaar");
  const E = on("expenses");
  const range = resolveRange(
    tz,
    typeof sp.range === "string" ? sp.range : undefined,
    undefined,
    "today",
  );

  // A single-day range still gets a useful trend: the 14 days ending that day.
  const singleDay = range.fromKey === range.toKey;
  const chartFromKey = singleDay ? addDays(range.toKey, -13) : range.fromKey;
  const chartRange = {
    fromKey: chartFromKey,
    toKey: range.toKey,
    from: dayStart(chartFromKey, tz),
    to: range.to,
  };

  const profile = profileFor(shop.businessType);
  const showLow = I && profile.trackStock;
  const showExpiry = I && !!profile.fields.expiry;
  const [now, money, series, top, receivable, low, products, recent, expiring] =
    await Promise.all([
      summary(shop.id, range),
      moneyIn(shop.id, range),
      dailySeries(shop.id, tz, chartRange),
      topProducts(shop.id, range, "revenue", 5),
      totalReceivable(shop.id),
      lowStock(shop.id, num(shop.lowStockDefault), 5),
      activeProductCount(shop.id),
      db.sale.findMany({
        where: { shopId: shop.id },
        orderBy: { date: "desc" },
        take: 6,
        select: {
          id: true,
          invoiceNo: true,
          date: true,
          total: true,
          status: true,
          customerName: true,
        },
      }),
      showExpiry ? expiringSoon(shop.id, shop.expiryAlertDays || 30, 5) : Promise.resolve([]),
    ]);

  // Where today's sales went: paid at the counter by method, the rest written as udhaar.
  const paidAtCounter =
    money.atBilling.CASH +
    money.atBilling.UPI +
    money.atBilling.CARD +
    money.atBilling.OTHER;
  const udhaarGiven = round2(Math.max(0, now.salesTotal - paidAtCounter));
  const split = [
    {
      key: "cash",
      label: "Cash",
      value: money.atBilling.CASH + money.atBilling.OTHER,
      bar: "bg-brand",
      dot: "bg-brand",
    },
    {
      key: "upi",
      label: "UPI",
      value: money.atBilling.UPI,
      bar: "bg-upi",
      dot: "bg-upi",
    },
    {
      key: "card",
      label: "Card",
      value: money.atBilling.CARD,
      bar: "bg-ink-2",
      dot: "bg-ink-2",
    },
    {
      key: "udhaar",
      label: "Udhaar",
      value: udhaarGiven,
      bar: "bg-bad",
      dot: "bg-bad",
    },
  ];
  const splitTotal = split.reduce((s, x) => s + x.value, 0);

  const today = formatDate(new Date(), tz, {
    weekday: "long",
    day: "numeric",
    month: "long",
  });
  const when =
    range.key === "today"
      ? "Today's"
      : range.key === "yesterday"
        ? "Yesterday's"
        : `${range.label}:`;
  const brandNew = products === 0 && recent.length === 0;
  const setup = [
    !shop.upiId && {
      label: "Add your UPI ID",
      sub: "Customers can scan and pay from the bill",
    },
    (!shop.phone || !shop.address) && {
      label: "Add shop phone and address",
      sub: "They print at the top of every bill",
    },
  ].filter(Boolean) as { label: string; sub: string }[];

  return (
    <>
      {/* Phone header: date + shop name */}
      <header className="pt-safe lg:hidden">
        <div className="px-4 pt-5">
          <p className="text-[13px] text-ink-3">{today}</p>
          <h1 className="font-display truncate text-[28px] leading-tight font-semibold tracking-tight">
            {shop.name}
          </h1>
        </div>
      </header>

      {/* Desktop header */}
      <div className="hidden items-end justify-between gap-4 px-8 pt-8 pb-6 lg:flex">
        <div>
          <p className="text-sm text-ink-3">{today}</p>
          <h1 className="font-display text-[30px] leading-tight font-semibold tracking-tight">
            {shop.name}
          </h1>
        </div>
        <div className="flex items-center gap-2">
          {I && (
            <LinkButton href="/purchases/new" variant="secondary">
              <PackageOpen className="size-4" /> Stock in
            </LinkButton>
          )}
          {B && (
            <LinkButton href="/sales/new">
              <Plus className="size-4" /> New bill
            </LinkButton>
          )}
        </div>
      </div>

      <PageBody className="space-y-4 lg:space-y-6">
        {plan.status === "expired" || plan.status === "suspended" ? (
          <Link
            href="/plan"
            className="flex items-center gap-3 rounded-2xl bg-bad-soft p-5 text-bad"
          >
            <Lock className="size-6 shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="text-[17px] font-semibold">
                {plan.status === "suspended"
                  ? "Your account is on hold"
                  : plan.paidUntil
                    ? "Your plan has ended"
                    : "Your free trial has ended"}
              </div>
              <div className="text-[13px] opacity-90">
                {plan.status === "suspended"
                  ? "Please contact OwnShop support. All your data is safe."
                  : "Pay for your plan to keep making bills. All your data is safe."}
              </div>
            </div>
            <ChevronRight className="size-5" />
          </Link>
        ) : (
          (plan.status === "trial" || plan.daysLeft <= 7) && (
            <Link
              href="/plan"
              className={cx(
                "flex items-center gap-3 rounded-2xl px-4 py-3",
                plan.daysLeft <= 3
                  ? "bg-warn-soft text-warn"
                  : "bg-brand-soft text-brand",
              )}
            >
              <BadgeCheck className="size-5 shrink-0" />
              <span className="min-w-0 flex-1 text-[14px]">
                <b>
                  {plan.status === "trial" ? "Free trial" : "Your plan"} ends
                  in {plan.daysLeft} {plan.daysLeft === 1 ? "day" : "days"}.
                </b>{" "}
                <span className="opacity-80">
                  {plan.status === "trial"
                    ? "Choose your plan"
                    : "Renew it"}
                </span>
              </span>
              <ChevronRight className="size-4" />
            </Link>
          )
        )}

        {brandNew && B && (
          <section className="rounded-2xl border border-line bg-surface p-5 shadow-card">
            <h2 className="font-display text-[24px] leading-tight font-semibold">
              Start here
            </h2>
            <p className="text-[13px] text-ink-3">
              Three steps and your shop is running on OwnShop.
            </p>
            <ol className="mt-4 space-y-2">
              {[
                I && {
                  href: "/inventory/new",
                  label: profile.itemsLabel === "Menu" ? "Add your menu" : "Add the items you sell",
                  sub: "Name, price and how many you have",
                },
                {
                  href: "/sales/new",
                  label: "Make your first bill",
                  sub: "Send it to the customer on WhatsApp",
                },
                {
                  href: "/settings",
                  label: "Add your UPI ID",
                  sub: "A scan-to-pay code prints on every unpaid bill",
                },
              ]
                .filter(
                  (x): x is { href: string; label: string; sub: string } => !!x,
                )
                .map((step, i) => (
                  <li key={step.href}>
                    <Link
                      href={step.href}
                      className="flex items-center gap-3 rounded-2xl bg-surface-2 p-3 active:bg-surface-3"
                    >
                      <span className="font-display grid size-9 shrink-0 place-items-center rounded-full bg-brand text-[17px] font-semibold text-brand-ink">
                        {i + 1}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-[15px] font-semibold">
                          {step.label}
                        </span>
                        <span className="block text-[13px] text-ink-3">
                          {step.sub}
                        </span>
                      </span>
                      <ChevronRight className="size-4 text-ink-3" />
                    </Link>
                  </li>
                ))}
            </ol>
          </section>
        )}

        {(B || U || E || I) && (
          <RangeTabs
            current={range.key}
            basePath="/dashboard"
            keys={["today", "yesterday", "month"]}
            segmented
          />
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1.25fr_1fr] lg:gap-6">
          {/* Hero: the sales figure, and how it was paid */}
          {B && (
            <section className="flex flex-col overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="bg-brand px-5 pt-5 pb-6 text-brand-ink">
                <div className="flex items-baseline justify-between text-[14px]">
                  <span className="font-medium opacity-90">{when} sales</span>
                  <span className="opacity-80">
                    {now.salesCount} {now.salesCount === 1 ? "bill" : "bills"}
                  </span>
                </div>
                <div className="font-display mt-1 text-[56px] leading-none font-semibold tracking-tight">
                  {fmt(now.salesTotal)}
                </div>
                <div className="mt-2 text-[14px] opacity-90">
                  Profit{" "}
                  <span className="font-semibold">{fmt(now.netProfit)}</span>
                  <span className="opacity-70"> after costs and expenses</span>
                </div>
              </div>
              {now.salesCount === 0 ? (
                <div className="flex flex-1 items-center justify-between gap-3 px-5 py-4">
                  <p className="text-[14px] text-ink-2">
                    {range.key === "today"
                      ? "No bills yet today."
                      : "No bills in this period."}
                  </p>
                  {range.key === "today" && (
                    <LinkButton href="/sales/new" size="sm">
                      <Plus className="size-4" /> Make a bill
                    </LinkButton>
                  )}
                </div>
              ) : (
                <div className="px-5 py-4">
                  <div
                    className="flex h-3 overflow-hidden rounded-full bg-surface-3"
                    aria-hidden
                  >
                    {splitTotal > 0 &&
                      split
                        .filter((x) => x.value > 0)
                        .map((x) => (
                          <div
                            key={x.key}
                            className={cx(
                              x.bar,
                              "h-full border-r-2 border-surface last:border-r-0",
                            )}
                            style={{ width: `${(x.value / splitTotal) * 100}%` }}
                          />
                        ))}
                  </div>
                  <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-2">
                    {split.map((x) => (
                      <div key={x.key} className="flex items-center gap-2">
                        <span
                          className={cx("size-2.5 shrink-0 rounded-full", x.dot)}
                        />
                        <dt className="text-[14px] text-ink-2">{x.label}</dt>
                        <dd
                          className={cx(
                            "tabular ml-auto text-[15px] font-semibold",
                            x.key === "udhaar" && x.value > 0 && "text-bad",
                          )}
                        >
                          {fmt(x.value)}
                        </dd>
                      </div>
                    ))}
                  </dl>
                </div>
              )}
            </section>
          )}

          <div className="space-y-4 lg:space-y-6">
            {(U || E || I) && (
              <section className="overflow-hidden rounded-2xl border border-line bg-surface">
                <div className="flex items-baseline justify-between px-4 pt-3.5 pb-1 lg:px-5">
                  <h2 className="text-[15px] font-semibold">Money</h2>
                  <span className="text-[12px] text-ink-3">{range.label}</span>
                </div>
                <ul className="divide-y divide-line">
                  {U && (
                    <MoneyRow
                      href="/udhaar"
                      label="Collected from udhaar"
                      value={fmt(money.collected)}
                      tone={money.collected > 0 ? "good" : undefined}
                    />
                  )}
                  {U && (
                    <MoneyRow
                      href="/udhaar"
                      label="Still to collect"
                      sub={`${receivable.count} ${receivable.count === 1 ? "customer" : "customers"}, all time`}
                      value={fmt(receivable.amount)}
                      tone={receivable.amount > 0 ? "bad" : undefined}
                    />
                  )}
                  {E && (
                    <MoneyRow
                      href="/expenses"
                      label="Expenses"
                      value={fmt(now.expenses)}
                    />
                  )}
                  {I && (
                    <MoneyRow
                      href="/purchases"
                      label="Stock bought"
                      value={fmt(now.purchasesTotal)}
                    />
                  )}
                </ul>
                {(E || I) && (
                  <div className="flex divide-x divide-line border-t border-line">
                    {E && (
                      <Link
                        href="/expenses?add=1"
                        className="flex flex-1 items-center justify-center gap-2 py-3 text-[14px] font-medium text-brand hover:bg-surface-2"
                      >
                        <Wallet className="size-4" /> Add expense
                      </Link>
                    )}
                    {I && (
                      <Link
                        href="/purchases/new"
                        className="flex flex-1 items-center justify-center gap-2 py-3 text-[14px] font-medium text-brand hover:bg-surface-2"
                      >
                        <PackageOpen className="size-4" /> Stock in
                      </Link>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>

        {!brandNew && B && setup.length > 0 && (
          <Link
            href="/settings"
            className="flex items-center gap-3 rounded-2xl border border-dashed border-line-strong bg-surface p-4 hover:border-brand"
          >
            <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
              <Settings2 className="size-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-[15px] font-semibold">{setup[0].label}</div>
              <div className="text-[13px] text-ink-3">{setup[0].sub}</div>
            </div>
            <ChevronRight className="size-4 text-ink-3" />
          </Link>
        )}

        {showExpiry && expiring.length > 0 && (
          <Card>
            <CardHeader
              title="Expiring soon"
              sub={`Within ${shop.expiryAlertDays || 30} days. Sell these first or return them.`}
            />
            <ul className="divide-y divide-line border-t border-line">
              {expiring.map((e) => {
                const left = Math.ceil(
                  ((e.expiryDate?.getTime() ?? 0) - Date.parse(`${dayKey(new Date(), tz)}T00:00:00Z`)) / 86400000,
                );
                return (
                  <li key={e.id}>
                    <Link
                      href={`/inventory/${e.id}`}
                      className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2 lg:px-5"
                    >
                      <span className="min-w-0 flex-1 truncate text-[15px] lg:text-sm">
                        {e.name}
                        <span className="text-ink-3">, {formatQty(num(e.stock), e.unit)} left</span>
                      </span>
                      <span
                        className={cx(
                          "text-[13px] font-medium",
                          left <= 0 ? "text-bad" : left <= 7 ? "text-warn" : "text-ink-2",
                        )}
                      >
                        {left <= 0 ? "Expired" : left === 1 ? "Expires tomorrow" : `In ${left} days`}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </Card>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
          {showLow && (
            <Card>
              <CardHeader
                title="Running low"
                sub={products > 0 ? "Buy these soon" : undefined}
                action={
                  products > 0 && (
                    <Link
                      href="/inventory?filter=low"
                      className="text-[13px] font-medium text-brand"
                    >
                      View all
                    </Link>
                  )
                }
              />
              {products === 0 ? (
                <EmptyState
                  icon={<Package className="size-5" />}
                  title="Add your first item"
                  body="Add what you sell with its price and stock. Billing gets faster and stock counts itself."
                  action={
                    <LinkButton href="/inventory/new" size="sm">
                      <Plus className="size-4" /> Add item
                    </LinkButton>
                  }
                />
              ) : low.length === 0 ? (
                <EmptyState
                  icon={<Boxes className="size-5" />}
                  title="All stocked up"
                  body="No item is running low."
                />
              ) : (
                <ul className="divide-y divide-line border-t border-line">
                  {low.map((p) => (
                    <li key={p.id}>
                      <Link
                        href={`/inventory/${p.id}`}
                        className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2 lg:px-5"
                      >
                        <ProductThumb
                          id={p.id}
                          name={p.name}
                          imageVersion={p.imageVersion}
                          className="size-9 text-[12px]"
                        />
                        <span className="min-w-0 flex-1 truncate text-[15px] lg:text-sm">
                          {p.name}
                        </span>
                        <span
                          className={`tabular inline-flex items-center gap-1 text-[13px] font-medium ${p.stock <= 0 ? "text-bad" : "text-warn"}`}
                        >
                          <AlertTriangle className="size-3.5" />
                          {p.stock <= 0
                            ? "Out of stock"
                            : `${formatQty(p.stock, p.unit)} left`}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}

          {B && (
            <Card className={showLow ? "lg:col-span-2" : "lg:col-span-3"}>
              <CardHeader
                title="Recent bills"
                action={
                  <Link
                    href="/sales"
                    className="text-[13px] font-medium text-brand"
                  >
                    All bills
                  </Link>
                }
              />
              {recent.length === 0 ? (
                <EmptyState
                  icon={<Package className="size-5" />}
                  title="No bills yet"
                  body="Tap Bill below to make your first one."
                  action={
                    <LinkButton href="/sales/new" size="sm">
                      <Plus className="size-4" /> New bill
                    </LinkButton>
                  }
                />
              ) : (
                <ul className="divide-y divide-line border-t border-line">
                  {recent.map((s) => (
                    <li key={s.id}>
                      <Link
                        href={`/sales/${s.id}`}
                        className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2 lg:px-5"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="truncate text-[15px] font-medium lg:text-sm">
                            {s.customerName ?? "Cash customer"}
                          </div>
                          <div className="truncate text-[13px] text-ink-3">
                            {s.invoiceNo}, {formatDateTime(s.date, tz)}
                          </div>
                        </div>
                        <span className="text-right">
                          <span className="tabular block text-[15px] font-semibold lg:text-sm">
                            {formatMoney(num(s.total))}
                          </span>
                          {s.status !== "PAID" && (
                            <span className="block text-[12px] font-medium text-bad">
                              {s.status === "UNPAID" ? "Unpaid" : "Part paid"}
                            </span>
                          )}
                        </span>
                        <ChevronRight className="size-4 text-ink-3" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </Card>
          )}
        </div>

        {B && (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
            <Card className="lg:col-span-2">
              <CardHeader
                title="Sales and profit"
                sub={singleDay ? "Last 14 days" : range.label}
              />
              <div className="px-3 pb-4 lg:px-5">
                <SalesChart data={series} />
              </div>
            </Card>
            <Card>
              <CardHeader title="Selling most" sub={range.label} />
              <div className="px-4 pb-4 lg:px-5">
                <BarList
                  rows={top.map((t) => ({
                    key: t.productId ?? t.name,
                    label: t.productId ? (
                      <Link
                        href={`/inventory/${t.productId}`}
                        className="hover:underline"
                      >
                        {t.name}
                      </Link>
                    ) : (
                      t.name
                    ),
                    value: t.revenue,
                    sub: formatQty(t.qty, t.unit),
                  }))}
                  empty="No items sold yet"
                />
              </div>
            </Card>
          </div>
        )}
      </PageBody>
    </>
  );
}

function MoneyRow({
  href,
  label,
  sub,
  value,
  tone,
}: {
  href: string;
  label: string;
  sub?: string;
  value: string;
  tone?: "good" | "bad";
}) {
  return (
    <li>
      <Link
        href={href}
        className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2 lg:px-5"
      >
        <span className="min-w-0 flex-1">
          <span className="block text-[15px] lg:text-sm">{label}</span>
          {sub && <span className="block text-[12px] text-ink-3">{sub}</span>}
        </span>
        <span
          className={cx(
            "tabular text-[17px] font-semibold",
            tone === "good" && "text-good",
            tone === "bad" && "text-bad",
          )}
        >
          {value}
        </span>
        <ChevronRight className="size-4 text-ink-3" />
      </Link>
    </li>
  );
}
