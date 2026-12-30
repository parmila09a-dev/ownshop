import Link from "next/link";
import { notFound } from "next/navigation";
import { CheckCircle2, HandCoins } from "lucide-react";
import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatMoney, formatPercent, num } from "@/lib/money";
import { methodLabel } from "@/lib/constants";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { Invoice } from "@/components/Invoice";
import { Card, LinkButton, Row } from "@/components/ui";
import { SaleActions, SavedBillActions } from "./SaleActions";
import { publicBaseUrl } from "@/lib/urls-server";
import { planState } from "@/lib/plans";

export async function generateMetadata({ params }: PageProps<"/sales/[id]">) {
  const { id } = await params;
  const s = await db.sale.findUnique({ where: { id }, select: { invoiceNo: true } });
  return { title: s?.invoiceNo ?? "Bill" };
}

export default async function SalePage({ params, searchParams }: PageProps<"/sales/[id]">) {
  const { shop, role } = await requireShop();
  const { id } = await params;
  const { new: justCreated } = await searchParams;
  const sale = await db.sale.findFirst({
    where: { id, shopId: shop.id },
    include: { items: true, payments: { orderBy: { date: "asc" } } },
  });
  if (!sale) notFound();

  const due = num(sale.due);
  const udhaarOn = planState(shop).usable.includes("udhaar");
  const saved = num(sale.discount) + sale.items.reduce((t, i) => t + num(i.discount), 0);
  const profit = num(sale.subtotal) - num(sale.cogs);
  const message =
    `Hello${sale.customerName ? ` ${sale.customerName}` : ""}, thank you for shopping at ${shop.name}.\n` +
    `Bill ${sale.invoiceNo}: ${formatMoney(num(sale.total))}` +
    (due > 0 ? ` (balance due ${formatMoney(due)})` : ", paid") +
    "." +
    (saved > 0.005 ? `\nYou saved ${formatMoney(saved)} on this bill!` : "") +
    `\nView your bill:`;
  const base = await publicBaseUrl();
  const actionProps = {
    base,
    saleId: sale.id,
    sharePath: `/i/${sale.shareToken}`,
    phone: sale.customerPhone,
    message,
    canDelete: can(role, "sales.delete"),
  };

  return (
    <>
      <PageHeader
        title={sale.invoiceNo}
        subtitle={sale.customerName ?? "Cash customer"}
        back="/sales"
        mobileActions={<SaleActions {...actionProps} compact />}
        actions={<SaleActions {...actionProps} />}
      />
      <PageBody>
        {justCreated && (
          <div className="mb-4 rounded-2xl border border-line bg-surface p-4 shadow-card lg:max-w-md">
            <div className="flex items-center gap-3">
              <div className="grid size-11 shrink-0 place-items-center rounded-full bg-good-soft text-good">
                <CheckCircle2 className="size-6" />
              </div>
              <div className="min-w-0">
                <div className="font-display text-[22px] leading-tight font-semibold">Bill saved: {formatMoney(num(sale.total))}</div>
                <div className="text-[13px] text-ink-3">{due > 0 ? `${formatMoney(due)} added to udhaar` : "Stock is updated"}</div>
              </div>
            </div>
            <SavedBillActions sharePath={actionProps.sharePath} phone={sale.customerPhone} message={message} base={base} />
          </div>
        )}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_300px] lg:gap-6">
          <Card className="overflow-hidden">
            <Invoice sale={sale} shop={shop} />
          </Card>
          <div className="space-y-4">
            {due > 0 && sale.customerId && (
              <Card className="p-4">
                <div className="text-[13px] text-ink-3">Udhaar left on this bill</div>
                <div className="font-display text-[32px] leading-tight font-semibold text-bad">{formatMoney(due)}</div>
                {udhaarOn && (
                  <LinkButton href={`/customers/${sale.customerId}?pay=1`} className="mt-3 w-full">
                    <HandCoins className="size-4" /> Take payment
                  </LinkButton>
                )}
              </Card>
            )}
            {can(role, "reports.view") && (
              <Card className="p-4">
                <div className="mb-1 text-[13px] font-medium text-ink-2">Profit on this bill (only you see this)</div>
                <Row label="Bill amount (without GST)" value={formatMoney(num(sale.subtotal))} />
                <Row label="Cost of items" value={formatMoney(num(sale.cogs))} />
                <Row
                  label="Your profit"
                  value={
                    <span className={profit < 0 ? "text-bad" : "text-good"}>
                      {formatMoney(profit)} ({formatPercent(num(sale.subtotal) ? (profit / num(sale.subtotal)) * 100 : NaN)})
                    </span>
                  }
                  strong
                />
              </Card>
            )}
            {sale.payments.length > 0 && (
              <Card className="p-4">
                <div className="mb-1 text-[13px] font-medium text-ink-2">Payments on this bill</div>
                {sale.payments.map((p) => (
                  <Row key={p.id} label={methodLabel(p.method)} value={formatMoney(num(p.amount))} />
                ))}
              </Card>
            )}
            {sale.customerId && udhaarOn && (
              <Link href={`/customers/${sale.customerId}`} className="block text-center text-sm font-medium text-brand">
                View {sale.customerName}&apos;s account
              </Link>
            )}
          </div>
        </div>
      </PageBody>
    </>
  );
}
