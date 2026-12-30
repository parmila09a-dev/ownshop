import Link from "next/link";
import { CreditCard } from "lucide-react";
import type { Prisma } from "@/generated/prisma/client";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { num } from "@/lib/money";
import { formatDateTime } from "@/lib/dates";
import { serviceName } from "@/lib/plans";
import { FilterChips } from "@/components/FilterChips";
import { SearchBox } from "@/components/SearchBox";
import { Badge, EmptyState } from "@/components/ui";
import { PageTitle, Panel, TZ, rupees } from "../../_components/bits";
import { DecideForm } from "../../_components/DecideForm";

export const metadata = { title: "Payments" };

const STATUSES = ["PENDING", "APPROVED", "REJECTED"] as const;

export default async function PaymentsPage({ searchParams }: PageProps<"/admin/payments">) {
  await requireAdmin();
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : "";
  const filter = (STATUSES as readonly string[]).includes(status) ? (status as (typeof STATUSES)[number]) : status === "all" ? null : "PENDING";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";

  const where: Prisma.PlanRequestWhereInput = {
    ...(filter ? { status: filter } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q, mode: "insensitive" } },
            { shop: { name: { contains: q, mode: "insensitive" } } },
            { shop: { owner: { phone: { contains: q } } } },
            { shop: { owner: { loginId: { contains: q.toLowerCase() } } } },
          ],
        }
      : {}),
  };

  const [rows, counts, admins] = await Promise.all([
    db.planRequest.findMany({
      where,
      orderBy: filter === "PENDING" ? { createdAt: "asc" } : { createdAt: "desc" },
      take: 100,
      include: { shop: { select: { id: true, name: true, owner: { select: { name: true, phone: true, loginId: true } } } } },
    }),
    db.planRequest.groupBy({ by: ["status"], _count: true }),
    db.adminUser.findMany({ select: { id: true, name: true } }),
  ]);
  const countOf = (s: string) => counts.find((c) => c.status === s)?._count ?? 0;
  const adminName = new Map(admins.map((a) => [a.id, a.name]));

  return (
    <>
      <PageTitle title="Payments" sub="Match the UTR with your bank or UPI app before approving." />
      <div className="mb-4 flex flex-col gap-3 lg:flex-row lg:items-center">
        <SearchBox placeholder="Search shop, Shop ID, phone or UTR" className="lg:w-80" />
        <FilterChips
          basePath="/admin/payments"
          param="status"
          current={filter === "PENDING" ? "" : (filter ?? "all")}
          params={sp}
          options={[
            { value: "PENDING", label: "Waiting", count: countOf("PENDING") },
            { value: "APPROVED", label: "Approved", count: countOf("APPROVED") },
            { value: "REJECTED", label: "Rejected", count: countOf("REJECTED") },
            { value: "all", label: "All" },
          ].map((o) => (o.value === "PENDING" ? { ...o, value: "" } : o))}
        />
      </div>

      <Panel title={filter === "PENDING" ? "Waiting for approval" : filter === "APPROVED" ? "Approved" : filter === "REJECTED" ? "Rejected" : "All payments"} sub={`${rows.length} shown`}>
        {rows.length === 0 ? (
          <EmptyState icon={<CreditCard className="size-5" />} title={q ? "Nothing matches" : "Nothing here"} body={filter === "PENDING" ? "New “I have paid” requests from shops show up here." : undefined} />
        ) : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.id} className="space-y-2.5 px-4 py-4 lg:px-5">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/admin/shops/${r.shop.id}`} className="block truncate text-[15px] font-semibold hover:underline">
                      {r.shop.name}
                    </Link>
                    <div className="truncate text-[13px] text-ink-3">
                      {r.shop.owner.name} (@{r.shop.owner.loginId}), {r.shop.owner.phone}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="font-display tabular text-[24px] leading-none font-semibold">{rupees(num(r.amount))}</div>
                    <div className="mt-1 text-[12px] text-ink-3">{r.months === 12 ? "1 year" : `${r.months} ${r.months === 1 ? "month" : "months"}`}</div>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {r.services.map((s) => (
                    <Badge key={s}>{serviceName(s)}</Badge>
                  ))}
                </div>
                <div className="text-[13px] text-ink-2">
                  UTR <b className="tabular font-semibold text-ink">{r.reference ?? "—"}</b>, {formatDateTime(r.createdAt, TZ)}
                </div>
                {r.status === "PENDING" ? (
                  <DecideForm id={r.id} amount={rupees(num(r.amount))} />
                ) : (
                  <div className="flex flex-wrap items-center gap-2 text-[12px] text-ink-3">
                    <Badge tone={r.status === "APPROVED" ? "good" : "bad"}>{r.status === "APPROVED" ? "Approved" : "Rejected"}</Badge>
                    {r.decidedAt && <span>{formatDateTime(r.decidedAt, TZ)}</span>}
                    {r.decidedBy && <span>by {adminName.get(r.decidedBy) ?? "admin"}</span>}
                    {r.note && <span>{r.note}</span>}
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </Panel>
    </>
  );
}
