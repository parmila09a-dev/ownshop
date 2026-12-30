import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Pencil, Phone, Plus } from "lucide-react";
import { db } from "@/lib/db";
import { customerBalances, supplierBalances } from "@/lib/ledger";
import { dayKey, formatDate } from "@/lib/dates";
import { formatMoney, num, round2 } from "@/lib/money";
import { methodLabel } from "@/lib/constants";
import { whatsappLink } from "@/lib/whatsapp";
import { reminderMessage } from "@/lib/reminder";
import { ensureShareTokens } from "@/lib/tokens";
import { publicBaseUrl } from "@/lib/urls-server";
import type { Shop } from "@/generated/prisma/client";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import { Card, CardHeader, LinkButton, Row, StatusBadge, buttonClass, cx } from "@/components/ui";
import { PARTY, type PartyKind } from "./config";
import { PaymentButton } from "./PaymentSheet";
import { DeletePaymentButton, DeletePartyButton } from "./PartyButtons";

type Entry = {
  id: string;
  date: Date;
  kind: "opening" | "doc" | "payment";
  label: string;
  sub?: string;
  href?: string;
  debit: number; // increases balance
  credit: number; // decreases balance
  status?: "PAID" | "PARTIAL" | "UNPAID";
  paymentId?: string;
};

export async function PartyDetail({
  kind,
  id,
  shop,
  canManage,
  canPay,
  openPay,
}: {
  kind: PartyKind;
  id: string;
  shop: Shop;
  canManage: boolean;
  canPay: boolean;
  openPay: boolean;
}) {
  const cfg = PARTY[kind];
  const tz = shop.timezone;

  const party =
    kind === "customer"
      ? await db.customer.findFirst({
        where: { id, shopId: shop.id },
        include: {
          sales: { orderBy: { date: "asc" }, select: { id: true, invoiceNo: true, date: true, total: true, due: true, status: true } },
          payments: { orderBy: { date: "asc" } },
        },
      })
      : await db.supplier.findFirst({
        where: { id, shopId: shop.id },
        include: {
          purchases: { orderBy: { date: "asc" }, select: { id: true, billNo: true, date: true, total: true, due: true, status: true } },
          payments: { orderBy: { date: "asc" } },
        },
      });
  if (!party) notFound();

  const balance = (kind === "customer" ? await customerBalances(shop.id, [id]) : await supplierBalances(shop.id, [id])).get(id) ?? 0;

  const docs =
    "sales" in party
      ? party.sales.map((s) => ({ id: s.id, no: s.invoiceNo, date: s.date, total: num(s.total), due: num(s.due), status: s.status, href: `/sales/${s.id}` }))
      : party.purchases.map((p) => ({ id: p.id, no: p.billNo ? `Bill #${p.billNo}` : "Purchase", date: p.date, total: num(p.total), due: num(p.due), status: p.status, href: `/purchases/${p.id}` }));

  const entries: Entry[] = [];
  const opening = num(party.openingBalance);
  if (Math.abs(opening) > 0.005) {
    entries.push({
      id: "opening",
      date: party.createdAt,
      kind: "opening",
      label: "Old dues",
      debit: Math.max(opening, 0),
      credit: Math.max(-opening, 0),
    });
  }
  for (const d of docs) {
    entries.push({ id: d.id, date: d.date, kind: "doc", label: d.no, href: d.href, debit: d.total, credit: 0, status: d.status });
  }
  for (const p of party.payments) {
    entries.push({
      id: p.id,
      paymentId: p.id,
      date: p.date,
      kind: "payment",
      label: `${cfg.paidVerb} by ${methodLabel(p.method)}`,
      sub: [p.reference, p.note, p.saleId || p.purchaseId ? "at billing" : null].filter(Boolean).join(", ") || undefined,
      debit: 0,
      credit: num(p.amount),
    });
  }
  // Old dues always come first, whenever the customer record was created.
  entries.sort((a, b) => (a.kind === "opening" ? -1 : b.kind === "opening" ? 1 : a.date.getTime() - b.date.getTime()));
  let run = 0;
  const withRunning = entries.map((e) => {
    run = round2(run + e.debit - e.credit);
    return { ...e, running: run };
  });
  const latestFirst = withRunning.reverse();

  const lifetime = docs.reduce((s, d) => s + d.total, 0);
  const lastDoc = docs.at(-1);
  const phone = party.phone;
  const token = "shareToken" in party ? (await ensureShareTokens([{ id: party.id, shareToken: party.shareToken }])).get(party.id) : null;
  const payUrl = token ? `${await publicBaseUrl()}/c/${token}` : null;
  const reminder =
    kind === "customer" && balance > 0.005
      ? reminderMessage({ name: party.name, shop: shop.name, balance, payUrl })
      : `Hello ${party.name}, this is ${shop.name}.`;

  return (
    <>
      <PageHeader
        title={party.name}
        subtitle={phone ?? cfg.One}
        back={kind === "customer" ? "/udhaar" : cfg.base}
        mobileActions={
          canManage && (
            <Link href={`${cfg.base}/${id}/edit`} className="grid size-10 place-items-center rounded-full text-ink-2" aria-label="Edit">
              <Pencil className="size-5" />
            </Link>
          )
        }
        actions={
          <>
            {canManage && (
              <LinkButton href={`${cfg.base}/${id}/edit`} variant="secondary">
                <Pencil className="size-4" /> Edit
              </LinkButton>
            )}
            {kind === "customer" ? (
              <LinkButton href={`/sales/new?customer=${id}`} variant="secondary">
                <Plus className="size-4" /> New bill
              </LinkButton>
            ) : (
              <LinkButton href={`/purchases/new?supplier=${id}`} variant="secondary">
                <Plus className="size-4" /> Stock in
              </LinkButton>
            )}
          </>
        }
      />
      <PageBody className="space-y-4 lg:space-y-6">
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_320px] lg:gap-6">
          <div className="space-y-4 lg:order-2">
            <Card className="p-4 lg:p-5">
              <div className="text-[13px] text-ink-3">
                {balance > 0.005 ? (kind === "customer" ? "Customer owes you" : "You owe this supplier") : balance < -0.005 ? "Advance balance" : "Balance"}
              </div>
              <div className={cx("font-display text-[40px] leading-tight font-semibold", balance > 0.005 ? "text-bad" : balance < -0.005 ? "text-good" : "")}>
                {formatMoney(Math.abs(balance))}
              </div>
              {balance <= 0.005 && balance >= -0.005 && <div className="text-[13px] text-good">All settled</div>}
              {kind === "customer" && party && "creditLimit" in party && party.creditLimit && balance > num(party.creditLimit) && (
                <div className="mt-1 text-[13px] text-warn">Over credit limit of {formatMoney(num(party.creditLimit))}</div>
              )}
              <div className="mt-4 grid grid-cols-2 gap-2">
                {canPay && <PaymentButton kind={kind} partyId={id} balance={balance} today={dayKey(new Date(), tz)} defaultOpen={openPay} className="col-span-2" />}
                {phone && (
                  <>
                    <a
                      href={whatsappLink(phone, reminder)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={buttonClass("secondary", "md")}
                    >
                      <MessageCircle className="size-4" /> {kind === "customer" && balance > 0.005 ? "Remind" : "WhatsApp"}
                    </a>
                    <a href={`tel:${phone}`} className={buttonClass("secondary", "md")}>
                      <Phone className="size-4" /> Call
                    </a>
                  </>
                )}
              </div>
              <div className="mt-3 lg:hidden">
                {kind === "customer" ? (
                  <LinkButton href={`/sales/new?customer=${id}`} variant="ghost" className="w-full">
                    <Plus className="size-4" /> New bill for {party.name.split(" ")[0]}
                  </LinkButton>
                ) : (
                  <LinkButton href={`/purchases/new?supplier=${id}`} variant="ghost" className="w-full">
                    <Plus className="size-4" /> Stock in
                  </LinkButton>
                )}
              </div>
            </Card>
            <Card className="p-4 lg:p-5">
              <Row label={kind === "customer" ? "Total bought" : "Total purchased"} value={formatMoney(lifetime)} />
              <Row label={kind === "customer" ? "Bills" : "Purchases"} value={docs.length} />
              <Row label="Last" value={lastDoc ? formatDate(lastDoc.date, tz) : "—"} />
              {party.gstin && <Row label="GSTIN" value={party.gstin} />}
              {party.address && <Row label="Address" value={<span className="text-ink-2">{party.address}</span>} />}
              {party.notes && <p className="mt-2 text-sm text-ink-2">{party.notes}</p>}
            </Card>
            {canManage && docs.length === 0 && party.payments.length === 0 && <DeletePartyButton kind={kind} id={id} />}
          </div>

          <Card className="lg:order-1">
            <CardHeader title="Account" sub="Every bill and payment, newest first" />
            {latestFirst.length === 0 ? (
              <p className="px-5 pb-6 text-sm text-ink-3">No transactions yet.</p>
            ) : (
              <>
                <div className="hidden grid-cols-[1fr_120px_120px_130px_32px] gap-3 border-y border-line bg-surface-2 px-5 py-2.5 text-[12px] font-medium text-ink-3 lg:grid">
                  <span>Entry</span>
                  <span className="text-right">{kind === "customer" ? "Bill" : "Purchase"}</span>
                  <span className="text-right">{cfg.paidVerb}</span>
                  <span className="text-right">Balance</span>
                  <span />
                </div>
                <ul className="divide-y divide-line border-t border-line lg:border-t-0">
                  {latestFirst.map((e) => {
                    const label = (
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium">{e.label}</span>
                          {e.status && e.status !== "PAID" && <StatusBadge status={e.status} />}
                        </div>
                        <div className="truncate text-[12px] text-ink-3">
                          {formatDate(e.date, tz)}
                          {e.sub && `, ${e.sub}`}
                        </div>
                      </div>
                    );
                    return (
                      <li key={e.id} className="flex items-center gap-3 px-4 py-2.5 lg:grid lg:grid-cols-[1fr_120px_120px_130px_32px] lg:px-5">
                        <div className="min-w-0 flex-1">
                          {e.href ? (
                            <Link href={e.href} className="block hover:text-brand">
                              {label}
                            </Link>
                          ) : (
                            label
                          )}
                        </div>
                        <span className="tabular hidden text-right text-sm lg:block">{e.debit ? formatMoney(e.debit) : ""}</span>
                        <span className="tabular hidden text-right text-sm text-good lg:block">{e.credit ? formatMoney(e.credit) : ""}</span>
                        <div className="text-right">
                          <div className={cx("tabular text-sm font-medium lg:hidden", e.credit ? "text-good" : "")}>
                            {e.credit ? `− ${formatMoney(e.credit)}` : `+ ${formatMoney(e.debit)}`}
                          </div>
                          <div className="tabular text-[12px] text-ink-3 lg:text-sm lg:text-ink">Bal. {formatMoney(e.running)}</div>
                        </div>
                        <div className="w-8">{e.paymentId && canPay && <DeletePaymentButton id={e.paymentId} />}</div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </Card>
        </div>
      </PageBody>
    </>
  );
}
