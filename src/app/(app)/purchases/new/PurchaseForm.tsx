"use client";

import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, Trash2 } from "lucide-react";
import { createPurchase } from "@/actions/purchases";
import { computeBill } from "@/lib/calc";
import { formatMoney, round2 } from "@/lib/money";
import { CORE_PAYMENT_METHODS, GST_RATES } from "@/lib/constants";
import { Button, Card, Field, FormError, Input, Select, cx, inputClass } from "@/components/ui";

type Product = { id: string; name: string; unit: string; costPrice: number; sellingPrice: number; taxRate: number; stock: number };
type Line = {
  key: string;
  productId: string | null;
  name: string;
  unit: string;
  quantity: string;
  rate: string;
  taxRate: number;
  sellingPrice: string;
};

let seq = 0;
const blank = (): Line => ({ key: `p${++seq}`, productId: null, name: "", unit: "pcs", quantity: "1", rate: "", taxRate: 0, sellingPrice: "" });

export function PurchaseForm({
  products,
  suppliers,
  today,
  preselectSupplierId,
  gst,
  units,
}: {
  /** The shop has a GSTIN: show GST per item. */
  gst: boolean;
  /** Units for new items, most used first for this kind of shop. */
  units: string[];
  products: Product[];
  suppliers: { id: string; name: string; phone: string | null }[];
  today: string;
  preselectSupplierId?: string;
}) {
  const router = useRouter();
  const [supplierId, setSupplierId] = useState(preselectSupplierId ?? "");
  const [newSupplier, setNewSupplier] = useState({ name: "", phone: "" });
  const [billNo, setBillNo] = useState("");
  const [date, setDate] = useState(today);
  const [lines, setLines] = useState<Line[]>([]);
  const [discount, setDiscount] = useState("");
  const [paid, setPaid] = useState<string | null>(null); // null = follow total
  const [method, setMethod] = useState<string>("CASH");
  const [notes, setNotes] = useState("");
  const [query, setQuery] = useState("");
  const [more, setMore] = useState(false);
  const [error, setError] = useState<string>();
  const [saving, start] = useTransition();

  const bill = useMemo(
    () =>
      computeBill(
        lines.map((l) => ({ quantity: Number(l.quantity) || 0, rate: Number(l.rate) || 0, taxRate: l.taxRate })),
        { billDiscount: Number(discount) || 0, roundOff: false },
      ),
    [lines, discount],
  );
  const paidNum = paid == null ? bill.total : Math.min(Number(paid) || 0, bill.total);
  const due = round2(bill.total - paidNum);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return products.filter((p) => p.name.toLowerCase().includes(q)).slice(0, 8);
  }, [products, query]);

  const addProduct = (p: Product) => {
    setLines((ls) => [
      ...ls,
      {
        key: `p${++seq}`,
        productId: p.id,
        name: p.name,
        unit: p.unit,
        quantity: "1",
        rate: p.costPrice ? String(p.costPrice) : "",
        taxRate: gst ? p.taxRate : 0,
        sellingPrice: String(p.sellingPrice || ""),
      },
    ]);
    setQuery("");
  };
  const addNew = () => {
    setLines((ls) => [...ls, { ...blank(), name: query.trim() }]);
    setQuery("");
  };
  const update = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));

  const save = () => {
    setError(undefined);
    if (!lines.length) return setError("Add at least one item.");
    if (lines.some((l) => !l.name.trim() || !(Number(l.quantity) > 0))) return setError("Every item needs a name and quantity.");
    start(async () => {
      const res = await createPurchase({
        supplierId: supplierId && supplierId !== "__new" ? supplierId : null,
        newSupplier: supplierId === "__new" && newSupplier.name.trim() ? { name: newSupplier.name, phone: newSupplier.phone || undefined } : null,
        billNo: billNo || undefined,
        date,
        items: lines.map((l) => ({
          productId: l.productId,
          name: l.name.trim(),
          unit: l.unit,
          quantity: Number(l.quantity),
          rate: Number(l.rate) || 0,
          taxRate: l.taxRate,
          sellingPrice: l.sellingPrice ? Number(l.sellingPrice) : null,
        })),
        discount: Number(discount) || 0,
        paid: paidNum,
        method: method as "CASH",
        notes: notes || undefined,
      });
      if (res.ok && res.id) router.push(`/purchases/${res.id}`);
      else setError(res.error ?? "Could not save.");
    });
  };

  return (
    <div className="px-4 pt-4 pb-40 lg:px-8 lg:pt-0 lg:pb-10">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_340px] lg:gap-6">
        <div className="space-y-4">
          <Card className="space-y-4 p-4 lg:p-5">
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Bought from (optional)">
                <Select value={supplierId} onChange={(e) => setSupplierId(e.target.value)}>
                  <option value="">Not saved (paid in cash)</option>
                  {suppliers.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name}
                    </option>
                  ))}
                  <option value="__new">+ New supplier…</option>
                </Select>
              </Field>
              {supplierId === "__new" && (
                <Field label="Supplier name">
                  <Input value={newSupplier.name} onChange={(e) => setNewSupplier({ ...newSupplier, name: e.target.value })} autoFocus />
                </Field>
              )}
            </div>
            {supplierId === "__new" && (
              <Field label="Supplier phone (optional)">
                <Input value={newSupplier.phone} onChange={(e) => setNewSupplier({ ...newSupplier, phone: e.target.value })} type="tel" />
              </Field>
            )}
            {more ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Supplier bill no.">
                  <Input value={billNo} onChange={(e) => setBillNo(e.target.value)} placeholder="Optional" />
                </Field>
                <Field label="Date">
                  <Input type="date" value={date} max={today} onChange={(e) => setDate(e.target.value || today)} />
                </Field>
              </div>
            ) : (
              <button suppressHydrationWarning type="button" onClick={() => setMore(true)} className="text-[13px] font-medium text-brand">
                Add bill number or change date
              </button>
            )}
          </Card>

          <Card>
            <div className="p-4 lg:p-5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-3" />
                <input suppressHydrationWarning
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      if (matches[0]) addProduct(matches[0]);
                      else if (query.trim()) addNew();
                    }
                  }}
                  placeholder="Add item: search or type a new name"
                  className={cx(inputClass, "pl-9")}
                />
                {query.trim() && (
                  <div className="absolute inset-x-0 top-full z-20 mt-1 overflow-hidden rounded-xl border border-line bg-surface shadow-pop">
                    {matches.map((p) => (
                      <button suppressHydrationWarning key={p.id} onClick={() => addProduct(p)} className="flex w-full items-center justify-between px-3 py-2.5 text-left text-sm hover:bg-surface-2">
                        <span>{p.name}</span>
                        <span className="text-[12px] text-ink-3">
                          cost {formatMoney(p.costPrice)}, {p.stock} {p.unit} in stock
                        </span>
                      </button>
                    ))}
                    <button suppressHydrationWarning onClick={addNew} className="flex w-full items-center gap-2 border-t border-line px-3 py-2.5 text-left text-sm font-medium text-brand hover:bg-surface-2">
                      <Plus className="size-4" /> New product “{query.trim()}”
                    </button>
                  </div>
                )}
              </div>
            </div>

            {lines.length === 0 ? (
              <p className="border-t border-line px-5 py-10 text-center text-sm text-ink-3">
                Search an item you already sell, or type a new name. Stock goes up when you save.
              </p>
            ) : (
              <ul className="divide-y divide-line border-t border-line">
                {lines.map((l, i) => (
                  <li key={l.key} className="space-y-3 p-4 lg:px-5">
                    <div className="flex items-center gap-2">
                      {l.productId ? (
                        <span className="flex-1 truncate font-medium">{l.name}</span>
                      ) : (
                        <Input value={l.name} onChange={(e) => update(l.key, { name: e.target.value })} placeholder="New product name" className="flex-1" />
                      )}
                      {!l.productId && <span className="rounded-full bg-brand-soft px-2 py-0.5 text-[11px] font-medium text-brand">New</span>}
                      <button suppressHydrationWarning onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))} className="grid size-9 place-items-center text-ink-3 hover:text-bad" aria-label="Remove">
                        <Trash2 className="size-4" />
                      </button>
                    </div>
                    <div className={`grid grid-cols-2 gap-2 ${gst ? "sm:grid-cols-5" : "sm:grid-cols-4"}`}>
                      <Field label="Qty">
                        <div className="flex gap-1">
                          <Input value={l.quantity} onChange={(e) => update(l.key, { quantity: e.target.value.replace(/[^0-9.]/g, "") })} inputMode="decimal" />
                          {!l.productId && (
                            <Select value={l.unit} onChange={(e) => update(l.key, { unit: e.target.value })} className="w-20 px-2">
                              {units.map((u) => (
                                <option key={u}>{u}</option>
                              ))}
                            </Select>
                          )}
                        </div>
                      </Field>
                      <Field label={`Buying price / ${l.unit}`}>
                        <Input value={l.rate} onChange={(e) => update(l.key, { rate: e.target.value.replace(/[^0-9.]/g, "") })} inputMode="decimal" placeholder="0" />
                      </Field>
                      {gst && (
                        <Field label="GST">
                          <Select value={String(l.taxRate)} onChange={(e) => update(l.key, { taxRate: Number(e.target.value) })}>
                            {GST_RATES.map((r) => (
                              <option key={r} value={r}>
                                {r}%
                              </option>
                            ))}
                          </Select>
                        </Field>
                      )}
                      <Field label="Selling price">
                        <Input value={l.sellingPrice} onChange={(e) => update(l.key, { sellingPrice: e.target.value.replace(/[^0-9.]/g, "") })} inputMode="decimal" placeholder={l.productId ? "Same" : "0"} />
                      </Field>
                      <div className="col-span-2 flex items-end justify-end pb-2.5 sm:col-span-1">
                        <span className="tabular font-semibold">{formatMoney(bill.lines[i] ? bill.lines[i].taxable + bill.lines[i].taxAmount : 0)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <div className="space-y-4">
          <Card className="space-y-3 p-4 lg:sticky lg:top-6 lg:p-5">
            {(more || Number(discount) > 0) && (
              <div className="flex items-center justify-between text-sm">
                <span className="text-ink-2">Discount</span>
                <input suppressHydrationWarning
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value.replace(/[^0-9.]/g, ""))}
                  inputMode="decimal"
                  placeholder="0"
                  className="tabular h-9 w-24 rounded-lg border border-line bg-surface px-2 text-right focus:border-brand focus:outline-none"
                />
              </div>
            )}
            {bill.taxTotal > 0 && (
              <div className="flex justify-between text-sm">
                <span className="text-ink-2">GST</span>
                <span className="tabular">{formatMoney(bill.taxTotal)}</span>
              </div>
            )}
            <div className="flex items-baseline justify-between">
              <span className="text-[15px] font-semibold">Total</span>
              <span className="font-display text-[30px] leading-none font-semibold">{formatMoney(bill.total)}</span>
            </div>
            <div>
              <span className="mb-2 block text-[13px] font-medium text-ink-2">Did you pay for it?</span>
              <div className="grid grid-cols-3 gap-2">
                {[
                  { key: "full", label: "Paid full", active: paid == null, on: () => setPaid(null) },
                  { key: "none", label: "Not paid", active: paid === "0", on: () => setPaid("0") },
                  { key: "part", label: "Part paid", active: paid != null && paid !== "0", on: () => setPaid(String(Math.round(bill.total / 2) || "")) },
                ].map((o) => (
                  <button suppressHydrationWarning
                    key={o.key}
                    type="button"
                    aria-pressed={o.active}
                    onClick={o.on}
                    className={cx("h-11 rounded-xl border-2 text-sm font-semibold", o.active ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2")}
                  >
                    {o.label}
                  </button>
                ))}
              </div>
            </div>
            {paid != null && paid !== "0" && (
              <Field label="Amount paid">
                <Input value={paid} onChange={(e) => setPaid(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" className="tabular h-12 text-lg font-semibold" />
              </Field>
            )}
            {paidNum > 0 && (
              <div className="grid grid-cols-3 gap-2">
                {CORE_PAYMENT_METHODS.map((m) => (
                  <button suppressHydrationWarning
                    key={m.value}
                    type="button"
                    aria-pressed={method === m.value}
                    onClick={() => setMethod(m.value)}
                    className={cx("h-10 rounded-xl border text-[13px] font-medium", method === m.value ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2")}
                  >
                    {m.label}
                  </button>
                ))}
              </div>
            )}
            {due > 0.005 && (
              <div className="rounded-xl bg-bad-soft px-3 py-2.5 text-sm text-bad">
                {formatMoney(due)} still to pay. {supplierId ? "It is noted against the supplier." : "Choose who you bought from to note it."}
              </div>
            )}
            {more && (
              <Field label="Note">
                <Input value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Optional" />
              </Field>
            )}
            <div className="hidden lg:block">
              <FormError message={error} />
              <Button size="lg" className="mt-2 w-full" onClick={save} disabled={saving}>
                {saving ? "Saving…" : "Save stock in"}
              </Button>
            </div>
          </Card>
        </div>
      </div>

      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface md:left-[72px] lg:hidden">
        <div className="px-4 pt-3 pb-3">
          <FormError message={error} />
          <Button size="lg" className="mt-2 w-full" onClick={save} disabled={saving}>
            {saving ? "Saving…" : `Save stock in of ${formatMoney(bill.total)}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
