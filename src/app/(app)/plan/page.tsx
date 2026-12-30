import { BadgeCheck, Clock, Lock, ShieldCheck } from "lucide-react";
import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { num } from "@/lib/money";
import { formatDate } from "@/lib/dates";
import { isServiceKey, planState, serviceName, TRIAL_DAYS } from "@/lib/plans";
import { platformPay } from "@/lib/platform";
import { UpiQr } from "@/components/UpiQr";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { Badge, Card, cx } from "@/components/ui";
import { PlanForm } from "./PlanForm";

export const metadata = { title: "Plan & services" };

export default async function PlanPage({ searchParams }: PageProps<"/plan">) {
  const { shop, role } = await requireShop();
  const sp = await searchParams;
  const need =
    typeof sp.need === "string" && isServiceKey(sp.need) ? sp.need : null;
  const plan = planState(shop);
  const pay = platformPay();
  const tz = shop.timezone;
  const requests = await db.planRequest.findMany({
    where: { shopId: shop.id },
    orderBy: { createdAt: "desc" },
    take: 10,
  });
  const pending = requests.filter((r) => r.status === "PENDING");

  const banner =
    plan.status === "trial"
      ? {
          tone: "bg-brand-soft text-brand",
          icon: <Clock className="size-5" />,
          title: `Free trial: ${plan.daysLeft} ${plan.daysLeft === 1 ? "day" : "days"} left`,
          body: `All chosen services are free for ${TRIAL_DAYS} days, till ${formatDate(plan.trialEndsAt, tz)}. Pay any time to keep using them after that.`,
        }
      : plan.status === "active"
        ? {
            tone: "bg-good-soft text-good",
            icon: <ShieldCheck className="size-5" />,
            title: `Plan active till ${formatDate(plan.paidUntil!, tz)}`,
            body: `${plan.daysLeft} ${plan.daysLeft === 1 ? "day" : "days"} left. Paid services: ${(shop.paidServices ?? []).map(serviceName).join(", ") || "none"}.`,
          }
        : plan.status === "suspended"
          ? {
              tone: "bg-bad-soft text-bad",
              icon: <Lock className="size-5" />,
              title: "Your account is on hold",
              body: `${shop.suspendReason ? `${shop.suspendReason}. ` : ""}Please contact OwnShop support. Your data is safe.`,
            }
          : {
              tone: "bg-bad-soft text-bad",
              icon: <Lock className="size-5" />,
              title: plan.paidUntil
                ? "Your plan has ended"
                : "Your free trial has ended",
              body: "Pay for your plan to open your bills, items and khata again. Nothing is deleted.",
            };

  return (
    <>
      <PageHeader title="Plan & services" subtitle={shop.name} back="/more" />
      <PageBody className="space-y-4">
        {need && !plan.usable.includes(need) && (
          <div className="flex items-start gap-3 rounded-2xl border border-warn/30 bg-warn-soft p-4 text-warn">
            <Lock className="mt-0.5 size-5 shrink-0" />
            <div className="text-[14px]">
              <b>{serviceName(need)}</b>{" "}
              {plan.chosen.includes(need)
                ? "needs an active plan."
                : "is not in your services."}{" "}
              Pick it below
              {plan.status === "trial" ? " and save" : " and pay"} to open it.
            </div>
          </div>
        )}

        <div
          className={cx("flex items-start gap-3 rounded-2xl p-4", banner.tone)}
        >
          <span className="mt-0.5 shrink-0">{banner.icon}</span>
          <div>
            <div className="text-[15px] font-semibold">{banner.title}</div>
            <div className="mt-0.5 text-[13px] opacity-90">{banner.body}</div>
          </div>
        </div>

        {pending.length > 0 && (
          <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
            <BadgeCheck className="mt-0.5 size-5 shrink-0 text-brand" />
            <div className="text-[13px] text-ink-2">
              <div className="text-[15px] font-semibold text-ink">
                Payment received — we are checking it
              </div>
              Your plan turns on as soon as we confirm ₹
              {num(pending[0].amount).toLocaleString("en-IN")} (ref{" "}
              {pending[0].reference}).
            </div>
          </div>
        )}

        <PlanForm
          initial={plan.chosen}
          canEdit={can(role, "settings.manage")}
          pay={pay}
          shopName={shop.name}
          qr={
            pay.upiId ? (
              <UpiQr
                upiId={pay.upiId}
                name={pay.name}
                className="[&_svg]:h-auto [&_svg]:w-full"
              />
            ) : null
          }
        />

        {requests.length > 0 && (
          <Card className="divide-y divide-line overflow-hidden">
            <div className="px-4 py-3 text-[15px] font-semibold lg:px-5">
              Payments
            </div>
            {requests.map((r) => (
              <div
                key={r.id}
                className="flex items-center gap-3 px-4 py-3 lg:px-5"
              >
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[14px] font-medium">
                    {r.months === 12
                      ? "1 year"
                      : `${r.months} ${r.months === 1 ? "month" : "months"}`}{" "}
                    for {r.services.map(serviceName).join(", ")}
                  </div>
                  <div className="truncate text-[12px] text-ink-3">
                    {formatDate(r.createdAt, tz)}, ref {r.reference ?? "—"}
                  </div>
                  {r.status === "REJECTED" && r.note && <div className="text-[12px] text-bad">Not approved: {r.note}</div>}
                </div>
                <div className="shrink-0 text-right">
                  <div className="tabular text-[14px] font-semibold">
                    ₹{num(r.amount).toLocaleString("en-IN")}
                  </div>
                  <Badge
                    tone={
                      r.status === "APPROVED"
                        ? "good"
                        : r.status === "REJECTED"
                          ? "bad"
                          : "warn"
                    }
                  >
                    {r.status === "APPROVED"
                      ? "Approved"
                      : r.status === "REJECTED"
                        ? "Rejected"
                        : "Checking"}
                  </Badge>
                </div>
              </div>
            ))}
          </Card>
        )}
      </PageBody>
    </>
  );
}
