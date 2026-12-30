import Link from "next/link";
import { ChevronRight, Plus, Users } from "lucide-react";
import { db } from "@/lib/db";
import { customerBalances, supplierBalances } from "@/lib/ledger";
import { formatMoney } from "@/lib/money";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { SearchBox } from "@/components/SearchBox";
import { FilterChips } from "@/components/FilterChips";
import { Card, EmptyState, LinkButton } from "@/components/ui";
import { PARTY, type PartyKind } from "./config";

export async function PartyList({
  kind,
  shopId,
  sp,
  canManage,
}: {
  kind: PartyKind;
  shopId: string;
  sp: Record<string, string | string[] | undefined>;
  canManage: boolean;
}) {
  const cfg = PARTY[kind];
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const filter = typeof sp.filter === "string" ? sp.filter : "";
  const where = {
    shopId,
    ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }] } : {}),
  };
  const [rows, balances] = await Promise.all([
    kind === "customer"
      ? db.customer.findMany({ where, orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } })
      : db.supplier.findMany({ where, orderBy: { name: "asc" }, select: { id: true, name: true, phone: true } }),
    kind === "customer" ? customerBalances(shopId) : supplierBalances(shopId),
  ]);
  let list = rows.map((r) => ({ ...r, balance: balances.get(r.id) ?? 0 }));
  const withDues = list.filter((r) => r.balance > 0.005);
  if (filter === "dues") list = withDues.sort((a, b) => b.balance - a.balance);
  const totalDue = withDues.reduce((s, r) => s + r.balance, 0);

  return (
    <>
      <PageHeader
        title={cfg.title}
        subtitle={`${rows.length} ${cfg.title.toLowerCase()}, ${formatMoney(totalDue, "INR", { decimals: false })} ${cfg.owesLabel.toLowerCase()}`}
        mobileActions={
          canManage && (
            <Link href={`${cfg.base}/new`} className="grid size-10 place-items-center rounded-full text-brand" aria-label={`Add ${cfg.one}`}>
              <Plus className="size-6" />
            </Link>
          )
        }
        actions={
          canManage && (
            <LinkButton href={`${cfg.base}/new`}>
              <Plus className="size-4" /> Add {cfg.one}
            </LinkButton>
          )
        }
      />
      <PageBody className="space-y-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchBox placeholder="Search name or phone" className="lg:w-80" />
          <FilterChips
            basePath={cfg.base}
            param="filter"
            current={filter}
            params={sp}
            options={[
              { value: "", label: "All" },
              { value: "dues", label: kind === "customer" ? "Owe you" : "You owe", count: withDues.length },
            ]}
          />
        </div>
        {list.length === 0 ? (
          <Card>
            <EmptyState
              icon={<Users className="size-5" />}
              title={q || filter ? `No ${cfg.title.toLowerCase()} match` : `No ${cfg.title.toLowerCase()} yet`}
              body={
                kind === "customer"
                  ? "Customers are added when you bill them, or add one here to track udhaar."
                  : "Suppliers are added when you record a purchase, or add one here."
              }
              action={
                canManage && (
                  <LinkButton href={`${cfg.base}/new`} size="sm">
                    <Plus className="size-4" /> Add {cfg.one}
                  </LinkButton>
                )
              }
            />
          </Card>
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            <div className="hidden grid-cols-[1fr_200px_180px_24px] gap-3 bg-surface-2 px-5 py-3 text-[12px] font-medium text-ink-3 lg:grid">
              <span>Name</span>
              <span>Phone</span>
              <span className="text-right">Balance</span>
              <span />
            </div>
            {list.map((r) => (
              <Link
                key={r.id}
                href={`${cfg.base}/${r.id}`}
                className="flex items-center gap-3 px-4 py-3 hover:bg-surface-2 active:bg-surface-3 lg:grid lg:grid-cols-[1fr_200px_180px_24px] lg:px-5"
              >
                <div className="flex min-w-0 flex-1 items-center gap-3">
                  <div className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-sm font-semibold text-ink-2 lg:size-8 lg:text-[13px]">
                    {r.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="truncate text-[15px] font-medium lg:text-sm">{r.name}</div>
                    <div className="text-[12px] text-ink-3 lg:hidden">{r.phone ?? "No phone"}</div>
                  </div>
                </div>
                <span className="hidden text-sm text-ink-2 lg:block">{r.phone ?? "—"}</span>
                <div className="text-right">
                  {r.balance > 0.005 ? (
                    <>
                      <div className="tabular text-[15px] font-semibold text-bad lg:text-sm">{formatMoney(r.balance)}</div>
                      <div className="text-[11px] text-ink-3">{cfg.owes}</div>
                    </>
                  ) : r.balance < -0.005 ? (
                    <>
                      <div className="tabular text-[15px] font-semibold text-good lg:text-sm">{formatMoney(-r.balance)}</div>
                      <div className="text-[11px] text-ink-3">advance</div>
                    </>
                  ) : (
                    <span className="text-[13px] text-ink-3">Settled</span>
                  )}
                </div>
                <ChevronRight className="size-4 text-ink-3" />
              </Link>
            ))}
          </Card>
        )}
      </PageBody>
    </>
  );
}
