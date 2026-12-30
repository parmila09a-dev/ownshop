import Link from "next/link";
import { ChevronRight, Store } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { formatDate } from "@/lib/dates";
import { planState, serviceName } from "@/lib/plans";
import { FilterChips } from "@/components/FilterChips";
import { SearchBox } from "@/components/SearchBox";
import { EmptyState } from "@/components/ui";
import { PageTitle, Panel, StatusBadge, TZ } from "../../_components/bits";

export const metadata = { title: "Shops" };

const STATUS = ["trial", "active", "expired", "suspended"] as const;

export default async function ShopsPage({ searchParams }: PageProps<"/admin/shops">) {
  await requireAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const status = typeof sp.status === "string" && (STATUS as readonly string[]).includes(sp.status) ? sp.status : "";

  const where: Prisma.ShopWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { city: { contains: q, mode: "insensitive" } },
          { owner: { phone: { contains: q } } },
          { owner: { loginId: { contains: q.toLowerCase() } } },
          { owner: { name: { contains: q, mode: "insensitive" } } },
        ],
      }
    : {};
  const shops = await db.shop.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 500,
    select: {
      id: true,
      name: true,
      city: true,
      businessType: true,
      createdAt: true,
      services: true,
      paidServices: true,
      trialEndsAt: true,
      paidUntil: true,
      suspendedAt: true,
      owner: { select: { name: true, phone: true, loginId: true } },
    },
  });
  const now = new Date();
  const all = shops.map((s) => ({ ...s, plan: planState(s, now) }));
  const list = status ? all.filter((s) => s.plan.status === status) : all;
  const n = (st: string) => all.filter((s) => s.plan.status === st).length;

  return (
    <>
      <PageTitle title="Shops" sub={`${all.length} ${q ? "matching" : "in total"}`} />
      {typeof sp.deleted === "string" && (
        <div className="mb-4 rounded-2xl bg-good-soft px-4 py-3 text-[14px] text-good">
          <b>{sp.deleted}</b> was deleted with all its data.
        </div>
      )}
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBox placeholder="Search shop, Shop ID, owner, phone" className="lg:w-80" />
        <FilterChips
          basePath="/admin/shops"
          param="status"
          current={status}
          params={sp}
          options={[
            { value: "", label: "All", count: all.length },
            { value: "active", label: "Paid", count: n("active") },
            { value: "trial", label: "Trial", count: n("trial") },
            { value: "expired", label: "Expired", count: n("expired") },
            { value: "suspended", label: "On hold", count: n("suspended") },
          ]}
        />
      </div>
      <Panel title="Shops" sub={`${list.length} shown`}>
        {list.length === 0 ? (
          <EmptyState icon={<Store className="size-5" />} title="No shops here" />
        ) : (
          <>
            <div className="hidden grid-cols-[2fr_1.4fr_1.6fr_1fr_20px] gap-3 border-b border-line bg-surface-2 px-5 py-2 text-[12px] font-medium text-ink-3 lg:grid">
              <span>Shop</span>
              <span>Owner</span>
              <span>Services</span>
              <span>Plan</span>
              <span />
            </div>
            <ul className="divide-y divide-line">
              {list.map((s) => {
                const ends =
                  s.plan.status === "active"
                    ? `till ${formatDate(s.plan.paidUntil!, TZ)}`
                    : s.plan.status === "trial"
                      ? `${s.plan.daysLeft}d left`
                      : s.plan.status === "expired"
                        ? `since ${formatDate(s.paidUntil && s.paidUntil > s.trialEndsAt ? s.paidUntil : s.trialEndsAt, TZ)}`
                        : "";
                return (
                  <li key={s.id}>
                    <Link
                      href={`/admin/shops/${s.id}`}
                      className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-3 hover:bg-surface-2 lg:grid-cols-[2fr_1.4fr_1.6fr_1fr_20px] lg:px-5"
                    >
                      <div className="min-w-0">
                        <div className="truncate text-[14px] font-medium">{s.name}</div>
                        <div className="truncate text-[12px] text-ink-3">
                          {[s.businessType, s.city].filter(Boolean).join(", ") || "—"}, joined {formatDate(s.createdAt, TZ)}
                        </div>
                      </div>
                      <div className="text-right lg:hidden">
                        <StatusBadge plan={s.plan} />
                        <div className="text-[11px] text-ink-3">{ends}</div>
                      </div>
                      <div className="col-span-2 min-w-0 truncate text-[12px] text-ink-2 lg:col-span-1 lg:text-[13px]">
                        {s.owner.name} (@{s.owner.loginId}), {s.owner.phone}
                      </div>
                      <div className="col-span-2 truncate text-[12px] text-ink-3 lg:col-span-1">{s.services.map(serviceName).join(", ")}</div>
                      <div className="hidden lg:block">
                        <StatusBadge plan={s.plan} />
                        <div className="text-[11px] text-ink-3">{ends}</div>
                      </div>
                      <ChevronRight className="hidden size-4 text-ink-3 lg:block" />
                    </Link>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </Panel>
    </>
  );
}
