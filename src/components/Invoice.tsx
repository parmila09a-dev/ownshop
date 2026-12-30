import type { Payment, Sale, SaleItem, Shop } from "@/generated/prisma/client";
import { formatDate } from "@/lib/dates";
import { formatMoney, formatQty, num, round2 } from "@/lib/money";
import { amountInWords } from "@/lib/words";
import { methodLabel } from "@/lib/constants";
import { shopLogoSrc } from "@/lib/logo";
import { UpiQr } from "./UpiQr";

export type InvoiceSale = Sale & { items: SaleItem[]; payments: Payment[] };

// Fixed print colours (an invoice is a document: it looks the same in dark mode and on paper).
const ACCENT = "#0a6b52";

/**
 * Printable A4-friendly invoice. Server-rendered: used in-app and on the public
 * link customers open from WhatsApp. On phones each item is a two-line block.
 */
export async function Invoice({ sale, shop }: { sale: InvoiceSale; shop: Shop }) {
  const tz = shop.timezone;
  // Invoices always print two decimals.
  const m = (v: unknown) => formatMoney(num(v as number), "INR", { decimals: true });
  const logo = shopLogoSrc(shop);
  const due = num(sale.due);
  const gst = !!shop.gstin;
  const hasHsn = sale.items.some((i) => i.hsn);
  const hasDiscount = sale.items.some((i) => num(i.discount) > 0);

  // Tax summary by rate; intra-state supplies split equally into CGST + SGST.
  const byRate = new Map<number, { taxable: number; tax: number }>();
  for (const it of sale.items) {
    const r = num(it.taxRate);
    if (r <= 0) continue;
    const cur = byRate.get(r) ?? { taxable: 0, tax: 0 };
    cur.taxable = round2(cur.taxable + num(it.taxable));
    cur.tax = round2(cur.tax + num(it.taxAmount));
    byRate.set(r, cur);
  }
  const itemsTotal = round2(sale.items.reduce((s, i) => s + num(i.total), 0));
  const billDiscount = num(sale.discount);
  const lineDiscounts = round2(sale.items.reduce((s, i) => s + num(i.discount), 0));
  const saved = round2(billDiscount + lineDiscounts);
  const pct = itemsTotal > 0 ? (billDiscount / itemsTotal) * 100 : 0;
  const pctLabel = billDiscount > 0 && Math.abs(pct - Math.round(pct)) < 0.05 ? ` (${Math.round(pct)}%)` : "";
  const address = [shop.address, shop.city, shop.state, shop.pincode].filter(Boolean).join(", ");
  const contact = [shop.phone && `Ph: ${shop.phone}`, shop.email].filter(Boolean).join("  |  ");
  const status =
    sale.status === "PAID"
      ? { label: "Paid", cls: "bg-green-50 text-green-800 ring-green-200" }
      : sale.status === "PARTIAL"
        ? { label: "Partly paid", cls: "bg-amber-50 text-amber-800 ring-amber-200" }
        : { label: "Unpaid", cls: "bg-red-50 text-red-800 ring-red-200" };
  const methods = [...new Set(sale.payments.map((p) => methodLabel(p.method)))].join(" + ");
  const label = "text-[12px] font-medium text-neutral-500";

  return (
    <article className="mx-auto w-full max-w-3xl bg-white text-[13px] text-neutral-900 [print-color-adjust:exact] print:max-w-none">
      <div className="h-1.5" style={{ background: ACCENT }} />
      <div className="p-5 sm:p-8 print:p-6">
        {/* Shop and invoice number */}
        <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex min-w-0 items-start gap-3.5">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-14 shrink-0 rounded-xl object-contain ring-1 ring-neutral-200" />
            ) : (
              <div className="font-display grid size-14 shrink-0 place-items-center rounded-xl text-2xl font-semibold text-white" style={{ background: ACCENT }}>
                {shop.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-display text-[24px] leading-tight font-semibold tracking-tight">{shop.name}</h1>
              {address && <p className="mt-0.5 text-neutral-600">{address}</p>}
              {contact && <p className="text-neutral-600">{contact}</p>}
              {shop.gstin && <p className="mt-0.5 font-medium">GSTIN {shop.gstin}</p>}
            </div>
          </div>
          <div className="shrink-0 rounded-xl border border-neutral-200 px-4 py-3 sm:min-w-48 sm:text-right">
            <div className={label}>{gst ? "Tax invoice" : "Invoice"}</div>
            <div className="mt-0.5 text-[18px] font-semibold tabular-nums">{sale.invoiceNo}</div>
            <div className="text-neutral-600">
              {formatDate(sale.date, tz, { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" })}
            </div>
          </div>
        </header>

        {/* Customer and payment */}
        <section className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-neutral-200 bg-neutral-200">
          <div className="bg-neutral-50 px-4 py-3">
            <div className={label}>Bill to</div>
            <div className="mt-0.5 font-semibold">{sale.customerName ?? "Cash customer"}</div>
            {sale.customerPhone && <div className="text-neutral-600">{sale.customerPhone}</div>}
          </div>
          <div className="bg-neutral-50 px-4 py-3 text-right">
            <div className={label}>Payment</div>
            <span className={`mt-1 inline-block rounded-full px-2.5 py-0.5 text-[12px] font-semibold ring-1 ${status.cls}`}>{status.label}</span>
            {methods && <div className="mt-0.5 text-[12px] text-neutral-600">by {methods}</div>}
          </div>
        </section>

        {/* Items — phones: one block per item */}
        <ul className="mt-6 divide-y divide-neutral-200 border-y border-neutral-200 sm:hidden print:hidden">
          {sale.items.map((it, i) => (
            <li key={it.id} className="flex gap-3 py-3">
              <span className="w-5 shrink-0 text-neutral-400 tabular-nums">{i + 1}</span>
              <div className="min-w-0 flex-1">
                <div className="flex items-start justify-between gap-3">
                  <span className="min-w-0 font-medium">{it.name}</span>
                  <span className="shrink-0 font-semibold tabular-nums">{m(it.total)}</span>
                </div>
                <div className="mt-0.5 text-[12px] text-neutral-600 tabular-nums">
                  {formatQty(it.quantity, it.unit)} × {m(it.rate)}
                  {num(it.discount) > 0 && ` − ${m(it.discount)} off`}
                  {num(it.taxRate) > 0 && `, GST ${num(it.taxRate)}%`}
                  {hasHsn && it.hsn && `, HSN ${it.hsn}`}
                </div>
              </div>
            </li>
          ))}
        </ul>

        {/* Items — larger screens and print */}
        <div className="mt-6 hidden overflow-hidden rounded-xl border border-neutral-200 sm:block print:block">
          <table className="w-full border-collapse">
            <thead>
              <tr className="bg-neutral-100 text-left text-[12px] font-medium text-neutral-600 ">
                <th className="w-10 py-2.5 pl-4 font-semibold">#</th>
                <th className="py-2.5 pr-2 font-semibold">Item</th>
                {hasHsn && <th className="py-2.5 pr-2 font-semibold">HSN</th>}
                <th className="py-2.5 pr-2 text-right font-semibold">Qty</th>
                <th className="py-2.5 pr-2 text-right font-semibold">Rate</th>
                {hasDiscount && <th className="py-2.5 pr-2 text-right font-semibold">Disc.</th>}
                {byRate.size > 0 && <th className="py-2.5 pr-2 text-right font-semibold">GST</th>}
                <th className="py-2.5 pr-4 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-neutral-200">
              {sale.items.map((it, i) => (
                <tr key={it.id} className="align-top">
                  <td className="py-2.5 pl-4 text-neutral-400 tabular-nums">{i + 1}</td>
                  <td className="py-2.5 pr-2 font-medium">{it.name}</td>
                  {hasHsn && <td className="py-2.5 pr-2 text-neutral-600">{it.hsn ?? ""}</td>}
                  <td className="py-2.5 pr-2 text-right tabular-nums">{formatQty(it.quantity, it.unit)}</td>
                  <td className="py-2.5 pr-2 text-right tabular-nums">{m(it.rate)}</td>
                  {hasDiscount && <td className="py-2.5 pr-2 text-right tabular-nums">{num(it.discount) > 0 ? m(it.discount) : ""}</td>}
                  {byRate.size > 0 && <td className="py-2.5 pr-2 text-right tabular-nums">{num(it.taxRate) > 0 ? `${num(it.taxRate)}%` : "—"}</td>}
                  <td className="py-2.5 pr-4 text-right font-medium tabular-nums">{m(it.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Totals and words */}
        <section className="mt-6 flex flex-col-reverse gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0 sm:max-w-[52%]">
            <div className={label}>Amount in words</div>
            <p className="mt-0.5 font-medium">{amountInWords(num(sale.total))}</p>
            {byRate.size > 0 && (
              <table className="mt-4 w-full text-[12px]">
                <thead>
                  <tr className="text-left text-neutral-500">
                    <th className="py-1 font-medium">GST rate</th>
                    <th className="py-1 text-right font-medium">Taxable</th>
                    {gst ? (
                      <>
                        <th className="py-1 text-right font-medium">CGST</th>
                        <th className="py-1 text-right font-medium">SGST</th>
                      </>
                    ) : (
                      <th className="py-1 text-right font-medium">Tax</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {[...byRate.entries()].map(([rate, v]) => (
                    <tr key={rate} className="border-t border-neutral-200">
                      <td className="py-1">{rate}%</td>
                      <td className="py-1 text-right tabular-nums">{m(v.taxable)}</td>
                      {gst ? (
                        <>
                          <td className="py-1 text-right tabular-nums">{m(round2(v.tax / 2))}</td>
                          <td className="py-1 text-right tabular-nums">{m(round2(v.tax - round2(v.tax / 2)))}</td>
                        </>
                      ) : (
                        <td className="py-1 text-right tabular-nums">{m(v.tax)}</td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
            {sale.notes && (
              <p className="mt-4 text-neutral-600">
                <span className="font-medium text-neutral-900">Note:</span> {sale.notes}
              </p>
            )}
          </div>

          <div className="w-full sm:w-72">
            <Line label="Subtotal" value={m(itemsTotal)} />
            {billDiscount > 0 && <Line label={`Discount${pctLabel}`} value={`− ${m(billDiscount)}`} tone="text-green-700" />}
            {num(sale.taxTotal) > 0 && <Line label={shop.pricesIncludeTax ? "GST (included)" : "GST"} value={m(sale.taxTotal)} />}
            {num(sale.roundOff) !== 0 && <Line label="Round off" value={`${num(sale.roundOff) > 0 ? "+" : "−"} ${Math.abs(num(sale.roundOff)).toFixed(2)}`} />}
            <div className="mt-2 flex items-baseline justify-between rounded-lg px-3.5 py-2.5 text-white" style={{ background: ACCENT }}>
              <span className="text-[14px] font-semibold">Total</span>
              <span className="font-display text-[22px] leading-none font-semibold tabular-nums">{m(sale.total)}</span>
            </div>
            <div className="mt-2 px-1">
              <Line label="Paid" value={m(sale.paid)} />
              {due > 0 && <Line label="Balance due" value={m(due)} tone="font-semibold text-red-700" />}
            </div>
            {saved > 0.005 && (
              <div className="mt-3 rounded-lg border border-green-200 bg-green-50 px-3 py-2 text-center text-[13px] font-semibold text-green-800">
                You saved {m(saved)} on this bill
              </div>
            )}
          </div>
        </section>

        {/* Pay, terms, thanks */}
        <footer className="mt-8 border-t border-neutral-200 pt-5 text-neutral-600">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            {shop.upiId && due > 0 ? (
              <div className="flex items-center gap-4">
                <UpiQr upiId={shop.upiId} name={shop.name} amount={due} note={sale.invoiceNo} className="size-24 shrink-0 [&_svg]:size-full" />
                <div>
                  <p className="font-semibold text-neutral-900">Scan to pay {m(due)}</p>
                  <p className="mt-0.5">Pay with any UPI app: {shop.upiId}</p>
                </div>
              </div>
            ) : (
              <div />
            )}
            {shop.invoiceTerms && <p className="text-[12px] whitespace-pre-line sm:max-w-[50%] sm:text-right">{shop.invoiceTerms}</p>}
          </div>
          {shop.invoiceFooter && <p className="mt-5 text-center text-[14px] font-medium text-neutral-800">{shop.invoiceFooter}</p>}
        </footer>
      </div>
    </article>
  );
}

function Line({ label, value, tone }: { label: string; value: string; tone?: string }) {
  return (
    <div className={`flex justify-between py-1 ${tone ?? ""}`}>
      <span className={tone ? "" : "text-neutral-600"}>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  );
}
