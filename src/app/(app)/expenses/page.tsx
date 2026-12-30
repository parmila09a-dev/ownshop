import { Wallet } from "lucide-react";
import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayKey, formatDate, resolveRange } from "@/lib/dates";
import { formatMoney, num } from "@/lib/money";
import { expenseBreakdown } from "@/lib/reports";
import { methodLabel } from "@/lib/constants";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { RangeTabs } from "@/components/RangeTabs";
import { BarList } from "@/components/charts/BarList";
import { Card, CardHeader, EmptyState } from "@/components/ui";
import { AddExpense, DeleteExpense } from "./ExpenseControls";
import { expenseHeadsFor } from "@/lib/business";

export const metadata = { title: "Expenses" };

export default async function ExpensesPage({ searchParams }: PageProps<"/expenses">) {
  const { shop, role } = await requireShop();
  const sp = await searchParams;
  const tz = shop.timezone;
  const range = resolveRange(tz, typeof sp.range === "string" ? sp.range : undefined, undefined, "month");
  const where = { shopId: shop.id, date: { gte: range.from, lt: range.to } };
  const [rows, breakdown] = await Promise.all([
    db.expense.findMany({ where, orderBy: { date: "desc" }, take: 200 }),
    expenseBreakdown(shop.id, range),
  ]);
  const total = breakdown.reduce((s, b) => s + b.amount, 0);
  const canManage = can(role, "expenses.manage");
  const heads = expenseHeadsFor(shop.businessType);
  const add = canManage && <AddExpense today={dayKey(new Date(), tz)} defaultOpen={sp.add === "1"} heads={heads} />;

  return (
    <>
      <PageHeader title="Expenses" subtitle={`${formatMoney(total, "INR", { decimals: false })} spent, ${range.label.toLowerCase()}`} actions={add} mobileActions={add && <AddExpense today={dayKey(new Date(), tz)} defaultOpen={sp.add === "1"} heads={heads} compact />} />
      <PageBody className="space-y-4">
        <RangeTabs current={range.key} basePath="/expenses" />
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px] lg:gap-6">
          <Card className="lg:order-2 lg:h-fit">
            <CardHeader title="By category" sub={`Total ${formatMoney(total)}`} />
            <div className="px-4 pb-4 lg:px-5">
              <BarList rows={breakdown.map((b) => ({ key: b.category, label: b.category, value: b.amount }))} empty="No expenses in this period" />
            </div>
          </Card>
          <Card className="lg:order-1">
            {rows.length === 0 ? (
              <EmptyState
                icon={<Wallet className="size-5" />}
                title="No expenses in this period"
                body="Track rent, electricity, salaries and other costs to see your real profit."
              />
            ) : (
              <ul className="divide-y divide-line">
                {rows.map((e) => (
                  <li key={e.id} className="flex items-center gap-3 px-4 py-3 lg:px-5">
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-[15px] font-medium lg:text-sm">{e.category}</div>
                      <div className="truncate text-[12px] text-ink-3">
                        {methodLabel(e.method)}
                        {e.note && `, ${e.note}`}
                      </div>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="tabular text-[15px] font-semibold lg:text-sm">{formatMoney(num(e.amount))}</div>
                      <div className="text-[12px] text-ink-3">{formatDate(e.date, tz, { day: "numeric", month: "short" })}</div>
                    </div>
                    {canManage && <DeleteExpense id={e.id} />}
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </PageBody>
    </>
  );
}
