import Link from "next/link";
import { ChevronRight, MessageCircle } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { num } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { planState, quote } from "@/lib/plans";
import { whatsappLink } from "@/lib/whatsapp";
import { EmptyState, Figures } from "@/components/ui";
import { PageTitle, Panel, StatusBadge, TZ, rupees } from "../_components/bits";

export const metadata = { title: "Overview" };

const DAY = 86400000;

export default async function AdminOverview() {
  await requireAdmin();
  const now = new Date();
  const monthKeys = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - (5 - i), 1);
    return { key: `${d.getFullYear()}-${d.getMonth()}`, label: d.toLocaleString("en-IN", { month: "short" }), start: d };
  });

  const [shops, approved, allTime, pending] = await Promise.all([
    db.shop.findMany({
      select: {
        id: true,
        name: true,
        createdAt: true,
        services: true,
        paidServices: true,
        trialEndsAt: true,
        paidUntil: true,
        suspendedAt: true,
        owner: { select: { name: true, phone: true, loginId: true } },
      },
      orderBy: { createdAt: "desc" },
    }),
    db.planRequest.findMany({
      where: { status: "APPROVED", decidedAt: { gte: monthKeys[0].start } },
      select: { amount: true, decidedAt: true },
    }),
    db.planRequest.aggregate({ where: { status: "APPROVED" }, _sum: { amount: true } }),
    db.planRequest.aggregate({ where: { status: "PENDING" }, _sum: { amount: true }, _count: true }),
  ]);

  const withPlan = shops.map((s) => ({ ...s, plan: planState(s, now) }));
  const count = (st: string) => withPlan.filter((s) => s.plan.status === st).length;
  const mrr = withPlan.filter((s) => s.plan.status === "active").reduce((t, s) => t + quote(s.paidServices, 1).monthly, 0);
  const new7 = shops.filter((s) => s.createdAt.getTime() > now.getTime() - 7 * DAY).length;
  const new30 = shops.filter((s) => s.createdAt.getTime() > now.getTime() - 30 * DAY).length;

  const byMonth = new Map(monthKeys.map((m) => [m.key, 0]));
  for (const r of approved) {
    if (!r.decidedAt) continue;
    const k = `${r.decidedAt.getFullYear()}-${r.decidedAt.getMonth()}`;
    if (byMonth.has(k)) byMonth.set(k, byMonth.get(k)! + num(r.amount));
  }
  const months = monthKeys.map((m) => ({ ...m, value: byMonth.get(m.key) ?? 0 }));
  const thisMonth = months[months.length - 1].value;
  const maxMonth = Math.max(1, ...months.map((m) => m.value));

  // Trials and paid plans that end in the next 7 days — call or WhatsApp them.
  const ending = withPlan
    .filter((s) => (s.plan.status === "trial" || s.plan.status === "active") && s.plan.daysLeft <= 7)
    .sort((a, b) => a.plan.daysLeft - b.plan.daysLeft)
    .slice(0, 8);

  return (
    <>
      <PageTitle title="Overview" sub={`Today, ${formatDate(now, TZ, { weekday: "long", day: "numeric", month: "long" })}`} />

      {pending._count > 0 && (
        <Link href="/admin/payments" className="mb-4 flex items-center gap-3 rounded-2xl bg-warn-soft p-4 text-warn">
          <span className="font-display text-[28px] leading-none font-semibold">{pending._count}</span>
          <span className="flex-1 text-[14px]">
            <b>{pending._count === 1 ? "payment is" : "payments are"} waiting</b> for your approval, {rupees(num(pending._sum.amount ?? 0))} in all
          </span>
          <ChevronRight className="size-5" />
        </Link>
      )}

      <Figures
        items={[
          { label: "Revenue this month", value: rupees(thisMonth), sub: `${rupees(num(allTime._sum.amount ?? 0))} all time`, tone: "good" },
          { label: "Monthly recurring", value: rupees(mrr), sub: "from paid shops" },
          { label: "Shops", value: String(shops.length), sub: `${new7} new this week, ${new30} in 30 days` },
        ]}
      />
      <Figures
        className="mt-3 lg:mt-4"
        items={[
          { label: "Paid", st: "active", tone: "good" as const },
          { label: "On trial", st: "trial" },
          { label: "Expired", st: "expired", tone: "warn" as const },
          { label: "On hold", st: "suspended", tone: "bad" as const },
        ].map((x) => ({ label: x.label, value: count(x.st), tone: count(x.st) > 0 ? x.tone : undefined, href: `/admin/shops?status=${x.st}` }))}
      />

      <div className="mt-4 grid grid-cols-1 gap-4 lg:mt-6 lg:grid-cols-2 lg:gap-6">
        <Panel title="Revenue" sub="Approved payments, last 6 months">
          <div className="flex h-48 items-end gap-3 px-4 pt-4 pb-3 lg:px-5">
            {months.map((m) => (
              <div key={m.key} className="flex h-full flex-1 flex-col items-center justify-end gap-1.5">
                <span className="tabular text-[11px] text-ink-3">{m.value > 0 ? rupees(m.value) : ""}</span>
                <div className="w-full max-w-10 rounded-t-md bg-brand" style={{ height: `${Math.max(2, (m.value / maxMonth) * 100)}%`, opacity: m.value > 0 ? 1 : 0.2 }} />
                <span className="text-[12px] text-ink-3">{m.label}</span>
              </div>
            ))}
          </div>
        </Panel>

        <Panel title="Ending in 7 days" sub="Remind them to pay">
          {ending.length === 0 ? (
            <EmptyState title="Nothing ending soon" />
          ) : (
            <ul className="divide-y divide-line">
              {ending.map((s) => (
                <li key={s.id} className="flex items-center gap-3 px-4 py-2.5 lg:px-5">
                  <Link href={`/admin/shops/${s.id}`} className="min-w-0 flex-1">
                    <div className="truncate text-[14px] font-medium">{s.name}</div>
                    <div className="truncate text-[12px] text-ink-3">
                      {s.plan.status === "trial" ? "Trial" : "Plan"} ends in {s.plan.daysLeft} {s.plan.daysLeft === 1 ? "day" : "days"}, {s.owner.phone}
                    </div>
                  </Link>
                  <a
                    href={whatsappLink(
                      s.owner.phone,
                      `Hello ${s.owner.name}, your OwnShop ${s.plan.status === "trial" ? "free trial" : "plan"} for ${s.name} ends in ${s.plan.daysLeft} day(s). Open More → Plan & services in the app to keep using it. Thank you!`,
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 rounded-full bg-good-soft px-3 py-1.5 text-[12px] font-semibold text-good"
                  >
                    <MessageCircle className="size-3.5" /> Remind
                  </a>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>

      <Panel
        title="New shops"
        className="mt-4 lg:mt-6"
        action={
          <Link href="/admin/shops" className="text-[13px] font-medium text-brand">
            All shops
          </Link>
        }
      >
        <ul className="divide-y divide-line">
          {withPlan.slice(0, 6).map((s) => (
            <li key={s.id}>
              <Link href={`/admin/shops/${s.id}`} className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-2 lg:px-5">
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium">{s.name}</div>
                  <div className="truncate text-[12px] text-ink-3">
                    {s.owner.name} (@{s.owner.loginId}), joined {formatDate(s.createdAt, TZ)}
                  </div>
                </div>
                <StatusBadge plan={s.plan} />
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  );
}
