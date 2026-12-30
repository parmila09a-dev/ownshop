import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft, MessageCircle, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { num } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/dates";
import { planState, serviceName } from "@/lib/plans";
import { whatsappLink } from "@/lib/whatsapp";
import { Badge, EmptyState, Row } from "@/components/ui";
import { Panel, StatusBadge, TZ, rupees } from "../../../_components/bits";
import { DecideForm } from "../../../_components/DecideForm";
import { DeleteShop, ExtendTrial, GrantPlan, HoldShop } from "../../../_components/ShopActions";

export const metadata = { title: "Shop" };


export default async function AdminShopPage({ params }: PageProps<"/admin/shops/[id]">) {
  await requireAdmin();
  const { id } = await params;
  const shop = await db.shop.findUnique({
    where: { id },
    include: {
      owner: { select: { name: true, phone: true, email: true, loginId: true, createdAt: true } },
      members: { where: { active: true }, select: { role: true, user: { select: { name: true, phone: true } } } },
      planRequests: { orderBy: { createdAt: "desc" }, take: 20 },
    },
  });
  if (!shop) notFound();

  const logs = await db.adminLog.findMany({
    where: { shopId: id },
    orderBy: { createdAt: "desc" },
    take: 15,
    include: { admin: { select: { name: true } } },
  });
  const plan = planState(shop);

  return (
    <>
      <Link href="/admin/shops" className="mb-3 inline-flex items-center gap-1 text-[13px] font-medium text-ink-3 hover:text-ink">
        <ChevronLeft className="size-4" /> Shops
      </Link>
      <div className="mb-5 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h1 className="font-display text-[28px] leading-tight font-semibold tracking-tight lg:text-[32px]">{shop.name}</h1>
          <p className="text-[13px] text-ink-3">
            {[shop.businessType, shop.city, shop.state].filter(Boolean).join(", ") || "No details yet"}. Joined {formatDate(shop.createdAt, TZ)}
          </p>
        </div>
        <StatusBadge plan={plan} />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3 lg:gap-6">
        <div className="min-w-0 space-y-4 lg:col-span-2">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Panel title="Owner">
              <div className="px-4 py-3 lg:px-5">
                <div className="text-[15px] font-semibold">{shop.owner.name}</div>
                <div className="text-[13px] text-ink-3">
                  Shop ID <b className="font-semibold text-ink-2">{shop.owner.loginId}</b>, {shop.owner.phone}
                </div>
                {shop.owner.email && <div className="text-[13px] text-ink-3">{shop.owner.email}</div>}
                <div className="mt-3 flex gap-2">
                  <a href={`tel:${shop.owner.phone}`} className="inline-flex items-center gap-1.5 rounded-full bg-surface-3 px-3 py-1.5 text-[12px] font-semibold">
                    <Phone className="size-3.5" /> Call
                  </a>
                  <a
                    href={whatsappLink(shop.owner.phone, `Hello ${shop.owner.name}, this is OwnShop support about ${shop.name}.`)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-full bg-good-soft px-3 py-1.5 text-[12px] font-semibold text-good"
                  >
                    <MessageCircle className="size-3.5" /> WhatsApp
                  </a>
                </div>
                {shop.members.length > 1 && (
                  <div className="mt-3 border-t border-line pt-2 text-[12px] text-ink-3">
                    Staff: {shop.members.filter((m) => m.role !== "OWNER").map((m) => `${m.user.name} (${m.role.toLowerCase()})`).join(", ")}
                  </div>
                )}
              </div>
            </Panel>
            <Panel title="Plan">
              <div className="px-4 py-2 lg:px-5">
                <Row label="Status" value={<StatusBadge plan={plan} />} />
                <Row label="Free trial till" value={formatDate(shop.trialEndsAt, TZ)} />
                <Row label="Paid till" value={shop.paidUntil ? formatDate(shop.paidUntil, TZ) : "—"} />
                <div className="py-1.5 text-sm">
                  <div className="text-ink-2">Chosen services</div>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {plan.chosen.map((s) => (
                      <Badge key={s} tone={plan.usable.includes(s) ? "good" : "neutral"}>
                        {serviceName(s)}
                      </Badge>
                    ))}
                  </div>
                </div>
                <Row label="Paid services" value={(shop.paidServices ?? []).map(serviceName).join(", ") || "—"} />
              </div>
            </Panel>
          </div>

          <Panel title="Payments">
            {shop.planRequests.length === 0 ? (
              <EmptyState title="No payments yet" />
            ) : (
              <ul className="divide-y divide-line">
                {shop.planRequests.map((r) => (
                  <li key={r.id} className="space-y-2 px-4 py-3 lg:px-5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div className="truncate text-[14px] font-medium">
                          {r.months === 12 ? "1 year" : `${r.months} mo`}: {r.services.map(serviceName).join(", ")}
                        </div>
                        <div className="truncate text-[12px] text-ink-3">
                          {formatDateTime(r.createdAt, TZ)}, UTR {r.reference ?? "—"}
                          {r.note ? `. ${r.note}` : ""}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="tabular text-[14px] font-semibold">{rupees(num(r.amount))}</div>
                        <Badge tone={r.status === "APPROVED" ? "good" : r.status === "REJECTED" ? "bad" : "warn"}>
                          {r.status === "APPROVED" ? "Approved" : r.status === "REJECTED" ? "Rejected" : "Waiting"}
                        </Badge>
                      </div>
                    </div>
                    {r.status === "PENDING" && <DecideForm id={r.id} amount={rupees(num(r.amount))} />}
                  </li>
                ))}
              </ul>
            )}
          </Panel>

          <Panel title="Admin history" sub="What admins changed on this shop">
            {logs.length === 0 ? (
              <EmptyState title="No changes yet" />
            ) : (
              <ul className="divide-y divide-line">
                {logs.map((l) => (
                  <li key={l.id} className="px-4 py-2.5 text-[13px] lg:px-5">
                    <div>{l.summary}</div>
                    <div className="text-[12px] text-ink-3">
                      {l.admin?.name ?? "Admin"}, {formatDateTime(l.createdAt, TZ)}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Panel>
        </div>

        <div className="min-w-0 space-y-4">
          <GrantPlan shopId={shop.id} initial={plan.chosen} />
          <ExtendTrial shopId={shop.id} />
          <HoldShop shopId={shop.id} suspended={!!shop.suspendedAt} reason={shop.suspendReason} />
          <DeleteShop shopId={shop.id} shopName={shop.name} />
        </div>
      </div>
    </>
  );
}
