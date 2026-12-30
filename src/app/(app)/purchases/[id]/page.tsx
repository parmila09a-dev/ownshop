import Link from "next/link";
import { notFound } from "next/navigation";
import { can, requireShop } from "@/lib/auth";
import { db } from "@/lib/db";
import { dayKey, formatDate } from "@/lib/dates";
import { formatMoney, formatQty, num } from "@/lib/money";
import { methodLabel } from "@/lib/constants";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { PaymentButton } from "@/components/parties/PaymentSheet";
import { Card, Row, StatusBadge } from "@/components/ui";
import { DeletePurchase } from "./DeletePurchase";

export const metadata = { title: "Purchase" };

export default async function PurchasePage({ params }: PageProps<"/purchases/[id]">) {
  const { shop, role } = await requireShop();
  const { id } = await params;
  const p = await db.purchase.findFirst({
    where: { id, shopId: shop.id },
    include: { items: true, supplier: true, payments: true },
  });
  if (!p) notFound();
  const due = num(p.due);

  return (
    <>
      <PageHeader
        title={p.supplier?.name ?? "Cash purchase"}
        subtitle={`${formatDate(p.date, shop.timezone)}${p.billNo ? `, bill ${p.billNo}` : ""}`}
        back="/purchases"
        actions={can(role, "purchases.manage") && <DeletePurchase id={p.id} />}
      />
      <PageBody>
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px] lg:gap-6">
          <Card className="overflow-hidden">
            <div className="flex items-center justify-between border-b border-line px-4 py-3 lg:px-5">
              <span className="font-semibold">{p.items.length} items</span>
              <StatusBadge status={p.status} />
            </div>
            <ul className="divide-y divide-line">
              {p.items.map((it) => (
                <li key={it.id} className="flex items-center gap-3 px-4 py-3 lg:px-5">
                  <div className="min-w-0 flex-1">
                    {it.productId ? (
                      <Link href={`/inventory/${it.productId}`} className="font-medium hover:text-brand">
                        {it.name}
                      </Link>
                    ) : (
                      <span className="font-medium">{it.name}</span>
                    )}
                    <div className="tabular text-[12px] text-ink-3">
                      {formatQty(it.quantity, it.unit)} × {formatMoney(num(it.rate))}
                      {num(it.taxRate) > 0 && ` + GST ${num(it.taxRate)}%`}
                    </div>
                  </div>
                  <div className="tabular font-medium">{formatMoney(num(it.total))}</div>
                </li>
              ))}
            </ul>
          </Card>
          <div className="space-y-4">
            <Card className="p-4 lg:p-5">
              <Row label="Items" value={formatMoney(num(p.subtotal))} />
              {num(p.discount) > 0 && <Row label="Discount" value={`− ${formatMoney(num(p.discount))}`} />}
              {num(p.taxTotal) > 0 && <Row label="GST" value={formatMoney(num(p.taxTotal))} />}
              <Row label="Total" value={formatMoney(num(p.total))} strong className="border-t border-line pt-2" />
              <Row label="Paid" value={formatMoney(num(p.paid))} />
              {due > 0 && <Row label="Due" value={<span className="text-bad">{formatMoney(due)}</span>} strong />}
              {p.payments.length > 0 && (
                <p className="pt-1 text-right text-[12px] text-ink-3">Paid by {[...new Set(p.payments.map((x) => methodLabel(x.method)))].join(", ")}</p>
              )}
            </Card>
            {due > 0 && p.supplierId && can(role, "payments.manage") && (
              <PaymentButton kind="supplier" partyId={p.supplierId} balance={due} today={dayKey(new Date(), shop.timezone)} className="w-full" />
            )}
            {p.notes && <Card className="p-4 text-sm text-ink-2">{p.notes}</Card>}
          </div>
        </div>
      </PageBody>
    </>
  );
}
