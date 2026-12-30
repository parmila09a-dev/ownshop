import Link from "next/link";
import { HandCoins, MessageCircle, Plus, UserPlus } from "lucide-react";
import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { customerBalances, supplierBalances } from "@/lib/ledger";
import { formatMoney } from "@/lib/money";
import { daysSince } from "@/lib/dates";
import { whatsappLink } from "@/lib/whatsapp";
import { reminderMessage } from "@/lib/reminder";
import { publicBaseUrl } from "@/lib/urls-server";
import { planState } from "@/lib/plans";
import { ensureShareTokens } from "@/lib/tokens";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { SearchBox } from "@/components/SearchBox";
import { FilterChips } from "@/components/FilterChips";
import { Card, EmptyState, LinkButton, cx } from "@/components/ui";

export const metadata = { title: "Udhaar" };

/** One screen for customers and the udhaar they owe. */
export default async function UdhaarPage({ searchParams }: PageProps<"/udhaar">) {
  const { shop, role } = await requireShop();
  const sp = await searchParams;
  const show = sp.show === "all" ? "all" : "";
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const canManage = can(role, "parties.manage");
  const suppliersOn = planState(shop).usable.includes("suppliers");

  const [customers, balances, oldestSale, base, payable] = await Promise.all([
    db.customer.findMany({
      where: {
        shopId: shop.id,
        ...(q ? { OR: [{ name: { contains: q, mode: "insensitive" as const } }, { phone: { contains: q } }] } : {}),
      },
      select: { id: true, name: true, phone: true, shareToken: true },
      orderBy: { name: "asc" },
    }),
    customerBalances(shop.id),
    db.sale.groupBy({ by: ["customerId"], where: { shopId: shop.id, due: { gt: 0 }, customerId: { not: null } }, _min: { date: true } }),
    publicBaseUrl(),
    suppliersOn ? supplierBalances(shop.id) : Promise.resolve(new Map<string, number>()),
  ]);

  const oldest = new Map<string, Date>();
  for (const r of oldestSale) if (r.customerId && r._min.date) oldest.set(r.customerId, r._min.date);

  const all = customers.map((c) => ({ ...c, balance: balances.get(c.id) ?? 0 }));
  const owing = all.filter((c) => c.balance > 0.005).sort((a, b) => b.balance - a.balance);
  const list = show === "all" ? all : owing;
  const tokens = await ensureShareTokens(owing.filter((c) => c.phone));
  let totalIn = 0;
  for (const v of balances.values()) if (v > 0.005) totalIn += v;
  const owingCount = [...balances.values()].filter((v) => v > 0.005).length;
  let totalOut = 0;
  for (const v of payable.values()) if (v > 0.005) totalOut += v;

  const add = canManage && (
    <LinkButton href="/customers/new">
      <UserPlus className="size-4" /> Add customer
    </LinkButton>
  );

  return (
    <>
      <PageHeader
        title="Udhaar"
        subtitle="Customers and the money they owe you"
        large
        actions={add}
        mobileActions={
          canManage && (
            <Link href="/customers/new" className="grid size-10 place-items-center rounded-full bg-brand-soft text-brand" aria-label="Add customer">
              <Plus className="size-5" />
            </Link>
          )
        }
      />
      <PageBody className="space-y-4">
        <div className={cx("grid gap-3 lg:max-w-2xl", suppliersOn && "grid-cols-2")}>
          <div className="rounded-2xl bg-bad-soft p-5">
            <div className="text-[13px] font-medium text-bad">You&apos;ll get</div>
            <div className="font-display mt-0.5 text-[40px] leading-none font-semibold text-bad">{formatMoney(totalIn, "INR", { decimals: false })}</div>
            <div className="mt-1.5 text-[13px] text-ink-2">
              from {owingCount} {owingCount === 1 ? "customer" : "customers"}
            </div>
          </div>
          {suppliersOn && (
            <Link href="/suppliers?filter=dues" className="rounded-2xl border border-line bg-surface p-5">
              <div className="text-[13px] font-medium text-ink-3">You&apos;ll give</div>
              <div className="font-display mt-0.5 text-[40px] leading-none font-semibold">{formatMoney(totalOut, "INR", { decimals: false })}</div>
              <div className="mt-1.5 text-[13px] text-ink-2">to suppliers</div>
            </Link>
          )}
        </div>

        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <SearchBox placeholder="Search name or phone" className="lg:w-80" />
          <FilterChips
            basePath="/udhaar"
            param="show"
            current={show}
            params={sp}
            options={[
              { value: "", label: "Owes money", count: owing.length },
              { value: "all", label: "All customers", count: all.length },
            ]}
          />
        </div>

        {list.length === 0 ? (
          <Card>
            <EmptyState
              icon={<HandCoins className="size-5" />}
              title={q ? "No customer matches" : show === "all" ? "No customers yet" : "No one owes you"}
              body={
                q
                  ? "Try another name or phone number."
                  : "Give a bill on udhaar and the customer shows up here. You can also add a customer with old dues."
              }
              action={
                canManage && !q && (
                  <LinkButton href="/customers/new" size="sm">
                    <UserPlus className="size-4" /> Add customer
                  </LinkButton>
                )
              }
            />
          </Card>
        ) : (
          <Card className="divide-y divide-line overflow-hidden">
            {list.map((r) => {
              const since = oldest.get(r.id);
              const age = since ? daysSince(since) : null;
              const late = age != null && age > 30;
              const msg = reminderMessage({
                name: r.name,
                shop: shop.name,
                balance: r.balance,
                payUrl: tokens.has(r.id) ? `${base}/c/${tokens.get(r.id)}` : null,
              });
              return (
                <div key={r.id} className="flex items-center gap-3 px-4 py-3 lg:px-5">
                  <Link href={`/customers/${r.id}`} className="flex min-w-0 flex-1 items-center gap-3">
                    <div className="grid size-10 shrink-0 place-items-center rounded-full bg-surface-3 text-sm font-semibold text-ink-2">
                      {r.name.slice(0, 1).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-[15px] font-medium">{r.name}</div>
                      <div className={cx("truncate text-[13px]", late ? "font-medium text-bad" : "text-ink-3")}>
                        {r.balance > 0.005 && age != null
                          ? age === 0
                            ? "Due since today"
                            : `Due ${age} ${age === 1 ? "day" : "days"}`
                          : (r.phone ?? "No phone")}
                      </div>
                    </div>
                  </Link>
                  <div className="shrink-0 text-right">
                    {r.balance > 0.005 ? (
                      <div className="tabular text-[16px] font-semibold text-bad">{formatMoney(r.balance)}</div>
                    ) : r.balance < -0.005 ? (
                      <div className="tabular text-[15px] font-semibold text-good">{formatMoney(-r.balance)} advance</div>
                    ) : (
                      <div className="text-[13px] text-ink-3">Settled</div>
                    )}
                    {r.balance > 0.005 && r.phone && (
                      <a
                        href={whatsappLink(r.phone, msg)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-0.5 inline-flex items-center gap-1 text-[13px] font-medium text-good"
                        aria-label={`Send WhatsApp reminder to ${r.name}`}
                      >
                        <MessageCircle className="size-3.5" /> Remind
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </Card>
        )}
      </PageBody>
    </>
  );
}
