"use client";

import { useCallback, useEffect, useMemo, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Camera, Check, ChevronRight, Minus, Plus, Search, Trash2, UserPlus, Users, X } from "lucide-react";
import { createSale } from "@/actions/sales";
import type { ProductOption } from "@/actions/inventory";
import { computeBill } from "@/lib/calc";
import { formatMoney, formatQty, round2 } from "@/lib/money";
import { PAYMENT_METHODS } from "@/lib/constants";
import { Button, Field, FormError, Input, cx, inputClass } from "@/components/ui";
import { Sheet } from "@/components/Sheet";
import { ProductThumb } from "@/components/ProductThumb";
import { LiveScanner } from "@/components/camera/LiveScanner";
import { DecimalInput } from "@/components/DecimalInput";

type Product = ProductOption;
type CustomerOpt = { id: string; name: string; phone: string | null; balance: number };
type Line = {
  key: string;
  productId: string | null;
  name: string;
  unit: string;
  quantity: number;
  rate: number;
  discount: number;
  taxRate: number;
  stock: number | null; // null = stock not counted for this item
  barcode?: string | null;
  photo?: string | null;
};
type Customer =
  | { kind: "walkin" }
  | { kind: "existing"; id: string; name: string; phone: string | null; balance: number }
  | { kind: "new"; name: string; phone: string };
type Pay = { method: (typeof PAYMENT_METHODS)[number]["value"]; amount: string };

/** What is being typed in the "add item" row. */
type Entry = {
  name: string;
  product: Product | null;
  unit: string;
  qty: number | null;
  price: number | null;
  barcode: string | null;
  photo: string | null;
};
const EMPTY: Entry = { name: "", product: null, unit: "pcs", qty: 1, price: null, barcode: null, photo: null };

const money = (v: number) => formatMoney(v);
let keySeq = 0;

function matches(p: Product, q: string) {
  const s = q.toLowerCase();
  return p.name.toLowerCase().includes(s) || p.barcode === q || p.sku?.toLowerCase() === s;
}

/**
 * Billing, the way it is written in a notebook: item name, quantity, price, Add.
 * Typing a name suggests matching items (price fills itself); a new name is
 * remembered for next time. The camera reads a barcode (or takes a photo) and
 * fills the same row.
 */
export function BillingScreen({
  products,
  customers,
  pricesIncludeTax,
  today,
  preselectCustomerId,
  gst,
  defaultDiscountPercent,
  allowUdhaar = true,
  units,
  example,
}: {
  /** Units for a new item, most used first for this kind of shop. */
  units: string[];
  /** An item name from this kind of shop, for the placeholder. */
  example: string;
  /** The Udhaar service is on: bills may be left unpaid. */
  allowUdhaar?: boolean;
  /** The shop's "discount on every bill" (Settings); 0 = none. */
  defaultDiscountPercent: number;
  products: Product[];
  /** The shop has a GSTIN: show GST on items. Without one every item is 0% GST. */
  gst: boolean;
  customers: CustomerOpt[];
  pricesIncludeTax: boolean;
  today: string;
  preselectCustomerId?: string;
}) {
  const router = useRouter();
  const [lines, setLines] = useState<Line[]>([]);
  // A new item starts with this shop's most used unit.
  const blank: Entry = { ...EMPTY, unit: units[0] ?? "pcs" };
  const [entry, setEntry] = useState<Entry>(blank);
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [entryError, setEntryError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [scannerOpen, setScannerOpen] = useState(false);
  const [customer, setCustomer] = useState<Customer>(() => {
    const c = customers.find((x) => x.id === preselectCustomerId);
    return c ? { kind: "existing", ...c } : { kind: "walkin" };
  });
  // Bill discount: a percent (pre-set from Settings) or a typed rupee amount.
  const [discountPct, setDiscountPct] = useState<number | null>(defaultDiscountPercent > 0 ? defaultDiscountPercent : null);
  const [discountAmt, setDiscountAmt] = useState("");
  const [payments, setPayments] = useState<Pay[]>([{ method: "CASH", amount: "" }]);
  const [payTouched, setPayTouched] = useState(false);
  const [udhaar, setUdhaar] = useState(false);
  const [notes, setNotes] = useState("");
  const [date, setDate] = useState(today);
  const [error, setError] = useState<string>();
  const [customerOpen, setCustomerOpen] = useState(false);
  const [saving, startSaving] = useTransition();
  const nameRef = useRef<HTMLInputElement>(null);
  const qtyRef = useRef<HTMLInputElement>(null);
  const priceRef = useRef<HTMLInputElement>(null);

  // Desktop: start in the name box so typing (or a USB barcode scanner) works at once.
  // Phones wait for a tap, so the keyboard does not cover the screen on arrival.
  useEffect(() => {
    if (window.matchMedia("(min-width: 1024px)").matches) nameRef.current?.focus();
  }, []);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(undefined), 4000);
    return () => clearTimeout(t);
  }, [notice]);

  const lineInputs = useMemo(() => lines.map((l) => ({ quantity: l.quantity, rate: l.rate, discount: l.discount, taxRate: l.taxRate })), [lines]);
  const itemsTotal = useMemo(() => computeBill(lineInputs).itemsTotal, [lineInputs]);
  const billDiscount = discountPct != null ? round2((itemsTotal * discountPct) / 100) : Number(discountAmt) || 0;
  const bill = useMemo(() => computeBill(lineInputs, { billDiscount, pricesIncludeTax }), [lineInputs, billDiscount, pricesIncludeTax]);
  const saved = round2(bill.billDiscount + lines.reduce((s, l) => s + Math.min(l.discount, l.quantity * l.rate), 0));

  // Amount received follows the total until the cashier edits it.
  const effectivePayments: Pay[] = useMemo(
    () => (udhaar ? [] : payTouched ? payments : [{ method: payments[0].method, amount: String(bill.total) }]),
    [udhaar, payTouched, payments, bill.total],
  );
  const received = round2(effectivePayments.reduce((s, p) => s + (Number(p.amount) || 0), 0));
  const due = round2(Math.max(0, bill.total - received));
  const change = round2(Math.max(0, received - bill.total));

  const query = entry.product ? "" : entry.name.trim();
  const suggestions = useMemo(() => (query ? products.filter((p) => matches(p, query)).slice(0, 6) : []), [products, query]);
  const showSuggest = suggestOpen && suggestions.length > 0;

  const findByCode = useCallback(
    (code: string) => products.find((p) => p.barcode === code || (p.sku && p.sku.toLowerCase() === code.toLowerCase())),
    [products],
  );

  /** Fill the add row from a known item and move to the quantity. */
  const choose = (p: Product) => {
    setEntry((e) => ({ ...e, name: p.name, product: p, unit: p.unit, price: p.sellingPrice, qty: e.qty ?? 1, barcode: null }));
    setSuggestOpen(false);
    setEntryError(undefined);
    requestAnimationFrame(() => {
      qtyRef.current?.focus();
      qtyRef.current?.select();
    });
  };

  const pushLine = (l: Omit<Line, "key">) => {
    setLines((ls) => {
      // Same item at the same price: just add to the quantity.
      const i = l.productId ? ls.findIndex((x) => x.productId === l.productId && x.rate === l.rate) : -1;
      if (i >= 0) {
        const copy = [...ls];
        copy[i] = { ...copy[i], quantity: round2(copy[i].quantity + l.quantity) };
        return copy;
      }
      return [...ls, { ...l, key: `l${++keySeq}` }];
    });
    setError(undefined);
  };

  const addEntry = () => {
    const name = entry.name.trim();
    if (!name) {
      setEntryError("Write the item name.");
      return nameRef.current?.focus();
    }
    // A typed name that exactly matches an item counts as that item.
    const product = entry.product ?? products.find((p) => p.name.toLowerCase() === name.toLowerCase()) ?? null;
    const price = entry.price ?? product?.sellingPrice ?? null;
    if (price == null) {
      setEntryError("Write the price.");
      return priceRef.current?.focus();
    }
    const qty = entry.qty ?? 0;
    if (!(qty > 0)) {
      setEntryError("Write how many.");
      return qtyRef.current?.focus();
    }
    pushLine({
      productId: product?.id ?? null,
      name: product?.name ?? name,
      unit: product?.unit ?? entry.unit,
      quantity: qty,
      rate: price,
      discount: 0,
      taxRate: gst && product ? product.taxRate : 0,
      stock: product && product.trackStock ? product.stock : null,
      barcode: product ? null : entry.barcode,
      photo: product ? null : entry.photo,
    });
    setEntry(blank);
    setEntryError(undefined);
    setSuggestOpen(false);
    nameRef.current?.focus();
  };

  /** Desktop grid: one click adds one. */
  const addOne = (p: Product) =>
    pushLine({
      productId: p.id,
      name: p.name,
      unit: p.unit,
      quantity: 1,
      rate: p.sellingPrice,
      discount: 0,
      taxRate: gst ? p.taxRate : 0,
      stock: p.trackStock ? p.stock : null,
    });

  // Camera: a known barcode fills the row; anything else keeps the photo so the new item is remembered.
  const onScan = (code: string, frame: string | null) => {
    setScannerOpen(false);
    const p = findByCode(code);
    if (p) {
      choose(p);
      setNotice(`${p.name}, ${money(p.sellingPrice)}. Write the quantity and tap Add.`);
    } else {
      setEntry({ ...blank, barcode: code, photo: frame });
      setNotice("New item. Write its name and price — it will be remembered next time.");
      requestAnimationFrame(() => nameRef.current?.focus());
    }
    return false;
  };
  const onSnap = ({ photo }: { photo: string | null }) => {
    setScannerOpen(false);
    setEntry((e) => ({ ...e, product: null, photo }));
    setNotice("Photo taken. Write the item name and price.");
    requestAnimationFrame(() => nameRef.current?.focus());
  };

  const updateLine = (key: string, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  const removeLine = (key: string) => setLines((ls) => ls.filter((l) => l.key !== key));

  const onNameKey = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "ArrowDown" && showSuggest) {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, suggestions.length - 1));
    } else if (e.key === "ArrowUp" && showSuggest) {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === "Escape") {
      setSuggestOpen(false);
    } else if (e.key === "Enter") {
      e.preventDefault();
      const q = entry.name.trim();
      // A barcode scanner types the code and presses Enter: add one straight away.
      const exact = q ? findByCode(q) : undefined;
      if (exact) {
        addOne(exact);
        setEntry(blank);
        return;
      }
      if (showSuggest) choose(suggestions[highlight] ?? suggestions[0]);
      else if (q) {
        const known = products.find((p) => p.name.toLowerCase() === q.toLowerCase());
        if (known) choose(known);
        else priceRef.current?.focus();
      }
    }
  };

  const save = useCallback(() => {
    setError(undefined);
    if (!lines.length) {
      setError("Add at least one item.");
      return nameRef.current?.focus();
    }
    if (due > 0.005 && customer.kind === "walkin") {
      setCustomerOpen(true);
      return setError("Choose the customer to give this bill on udhaar.");
    }
    startSaving(async () => {
      const res = await createSale({
        customerId: customer.kind === "existing" ? customer.id : null,
        newCustomer: customer.kind === "new" ? { name: customer.name, phone: customer.phone || undefined } : null,
        items: lines.map((l) => ({
          productId: l.productId,
          name: l.name,
          unit: l.unit,
          quantity: l.quantity,
          rate: l.rate,
          discount: l.discount,
          taxRate: l.taxRate,
          barcode: l.barcode ?? null,
          photo: l.photo ?? null,
        })),
        billDiscount: bill.billDiscount,
        payments: effectivePayments.map((p) => ({ method: p.method, amount: Number(p.amount) || 0 })),
        date,
        notes: notes || undefined,
      });
      if (res.ok && res.id) router.push(`/sales/${res.id}?new=1`);
      else setError(res.error ?? "Could not save the bill.");
    });
  }, [lines, due, customer, bill.billDiscount, effectivePayments, date, notes, router]);

  // Desktop: Ctrl/Cmd+Enter saves.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
        e.preventDefault();
        save();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [save]);

  const itemCount = lines.length;
  const isNew = !entry.product && entry.name.trim().length > 0 && !products.some((p) => p.name.toLowerCase() === entry.name.trim().toLowerCase());
  const lineAmount = round2((entry.qty ?? 0) * (entry.price ?? entry.product?.sellingPrice ?? 0));
  const saveLabel = saving
    ? "Saving…"
    : due > 0.005
      ? `Save with ${money(due)} on udhaar`
      : `Save bill of ${money(bill.total)}`;

  const checkout = (
    <CheckoutPanel
      bill={bill}
      pricesIncludeTax={pricesIncludeTax}
      customer={customer}
      onCustomerClick={() => setCustomerOpen(true)}
      discountPct={discountPct}
      setDiscountPct={setDiscountPct}
      discountAmt={discountAmt}
      setDiscountAmt={setDiscountAmt}
      saved={saved}
      payments={effectivePayments.length ? effectivePayments : payments}
      setPayments={(p) => {
        const amountsChanged = p.length !== effectivePayments.length || p.some((x, i) => x.amount !== effectivePayments[i]?.amount);
        if (amountsChanged) setPayTouched(true);
        setPayments(p);
      }}
      udhaar={udhaar}
      allowUdhaar={allowUdhaar}
      setUdhaar={(v) => {
        setUdhaar(v);
        if (!v) setPayTouched(false);
      }}
      received={received}
      due={due}
      change={change}
      notes={notes}
      setNotes={setNotes}
      date={date}
      setDate={setDate}
      today={today}
    />
  );

  // ── The add row: name (with suggestions + camera), quantity, price, Add ──
  const entryCard = (
    <div className="rounded-2xl border border-line bg-surface p-3 shadow-card lg:p-4">
      <div className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          {entry.photo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={entry.photo} alt="" className="absolute top-1/2 left-2 size-8 -translate-y-1/2 rounded-lg object-cover" />
          ) : (
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4.5 -translate-y-1/2 text-ink-3" />
          )}
          <input suppressHydrationWarning
            ref={nameRef}
            value={entry.name}
            onChange={(e) => {
              const v = e.target.value;
              // Typing an item's full name counts as choosing it (its price fills in).
              const exact = products.find((p) => p.name.toLowerCase() === v.trim().toLowerCase()) ?? null;
              setEntry((x) => {
                if (exact) return { ...x, name: v, product: exact, unit: exact.unit, price: x.product?.id === exact.id ? x.price : exact.sellingPrice };
                // Left a chosen item: drop the price that came with it.
                if (x.product) return { ...x, name: v, product: null, price: x.price === x.product.sellingPrice ? null : x.price };
                return { ...x, name: v };
              });
              setSuggestOpen(true);
              setHighlight(0);
              setEntryError(undefined);
            }}
            onFocus={() => setSuggestOpen(true)}
            onBlur={() => setTimeout(() => setSuggestOpen(false), 150)}
            onKeyDown={onNameKey}
            placeholder={`Item name, e.g. ${example}`}
            autoComplete="off"
            enterKeyHint="next"
            aria-label="Item name"
            className={cx(inputClass, "h-12 text-[16px] font-medium lg:h-12", entry.photo ? "pl-12" : "pl-10", entry.name && "pr-9")}
          />
          {entry.name && (
            <button suppressHydrationWarning
              type="button"
              onClick={() => {
                setEntry(blank);
                nameRef.current?.focus();
              }}
              className="absolute top-1/2 right-2 grid size-7 -translate-y-1/2 place-items-center rounded-full text-ink-3 hover:bg-surface-3"
              aria-label="Clear"
            >
              <X className="size-4" />
            </button>
          )}
          {showSuggest && (
            <ul className="absolute inset-x-0 top-full z-30 mt-1 overflow-hidden rounded-2xl border border-line bg-surface shadow-pop" role="listbox">
              {suggestions.map((p, i) => (
                <li key={p.id} role="option" aria-selected={i === highlight}>
                  <button suppressHydrationWarning
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(p)}
                    className={cx("flex w-full items-center gap-3 px-3 py-2.5 text-left", i === highlight ? "bg-brand-soft" : "hover:bg-surface-2")}
                  >
                    <ProductThumb id={p.id} name={p.name} imageVersion={p.imageVersion} className="size-9 text-[12px]" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[15px] font-medium">{p.name}</span>
                      {p.trackStock && (
                        <span className={cx("block text-[12px]", p.stock <= 0 ? "text-bad" : "text-ink-3")}>
                          {p.stock <= 0 ? "Out of stock" : `${formatQty(p.stock, p.unit)} in stock`}
                        </span>
                      )}
                    </span>
                    <span className="tabular text-[15px] font-semibold">
                      {money(p.sellingPrice)}
                      <span className="text-[12px] font-normal text-ink-3">/{p.unit}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <button suppressHydrationWarning
          type="button"
          onClick={() => setScannerOpen(true)}
          className="grid size-12 shrink-0 place-items-center rounded-2xl bg-brand text-brand-ink shadow-card active:scale-95"
          aria-label="Camera: scan barcode or take photo"
        >
          <Camera className="size-5" />
        </button>
      </div>

      <div className="mt-2 grid grid-cols-[1fr_1fr_auto] items-end gap-2">
        <label className="block min-w-0">
          <span className="mb-1 block text-[12px] font-medium text-ink-3">Quantity</span>
          <div className="flex h-12 items-center overflow-hidden rounded-xl border border-line bg-surface focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20">
            <DecimalInput
              bare
              ref={qtyRef}
              value={entry.qty}
              onValue={(v) => setEntry((x) => ({ ...x, qty: v }))}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (entry.price == null && entry.product == null) priceRef.current?.focus();
                  else addEntry();
                }
              }}
              enterKeyHint="next"
              aria-label="Quantity"
              className="tabular h-full w-full min-w-0 bg-transparent px-3 text-[17px] font-semibold focus:outline-none"
            />
            {entry.product ? (
              <span className="pr-3 text-[13px] text-ink-3">{entry.product.unit}</span>
            ) : (
              <select suppressHydrationWarning
                value={entry.unit}
                onChange={(e) => setEntry((x) => ({ ...x, unit: e.target.value }))}
                aria-label="Unit"
                className="h-full border-l border-line bg-surface-2 px-1.5 text-[13px] text-ink-2 focus:outline-none"
              >
                {units.map((u) => (
                  <option key={u}>{u}</option>
                ))}
              </select>
            )}
          </div>
        </label>
        <label className="block min-w-0">
          <span className="mb-1 block text-[12px] font-medium text-ink-3">Price ₹ / {entry.product?.unit ?? entry.unit}</span>
          <DecimalInput
            ref={priceRef}
            value={entry.price}
            places={2}
            onValue={(v) => setEntry((x) => ({ ...x, price: v }))}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                addEntry();
              }
            }}
            enterKeyHint="done"
            placeholder="0"
            aria-label="Price"
            className="h-12 text-[17px] font-semibold"
          />
        </label>
        <Button type="button" size="lg" onClick={addEntry} className="h-12 px-5">
          <Plus className="size-5" /> Add
        </Button>
      </div>

      <div className="mt-2 min-h-5 text-[13px]">
        {entryError ? (
          <span className="text-bad">{entryError}</span>
        ) : notice ? (
          <span className="text-brand">{notice}</span>
        ) : isNew && !showSuggest ? (
          <span className="text-ink-3">New item — it will be remembered with this price.</span>
        ) : lineAmount > 0 ? (
          <span className="tabular text-ink-3">
            {formatQty(entry.qty ?? 0, entry.product?.unit ?? entry.unit)} × {money(entry.price ?? entry.product?.sellingPrice ?? 0)} ={" "}
            <span className="font-semibold text-ink">{money(lineAmount)}</span>
          </span>
        ) : (
          <span className="text-ink-3">Type a name, or tap the camera to scan.</span>
        )}
      </div>
    </div>
  );

  const lineList =
    lines.length === 0 ? (
      <div className="px-4 py-8 text-center text-sm text-ink-3 lg:px-5">The bill is empty. Add the first item above.</div>
    ) : (
      <ul className="divide-y divide-line">
        {lines.map((l) => (
          <CartLine key={l.key} line={l} gst={gst} onChange={(p) => updateLine(l.key, p)} onRemove={() => removeLine(l.key)} />
        ))}
      </ul>
    );

  return (
    <div className="flex min-h-dvh flex-col lg:h-dvh lg:flex-row lg:overflow-hidden">
      {/* ───────── Left: add items ───────── */}
      <section className="flex min-w-0 flex-1 flex-col lg:border-r lg:border-line">
        <header className="pt-safe sticky top-0 z-20 border-b border-line bg-surface lg:static lg:border-0 lg:bg-transparent">
          <div className="flex h-14 items-center gap-1 px-2 lg:h-auto lg:px-8 lg:pt-6 lg:pb-2">
            <Link href="/sales" className="grid size-10 place-items-center rounded-full text-ink-2 active:bg-surface-3 lg:hidden" aria-label="Close">
              <X className="size-6" />
            </Link>
            <h1 className="flex-1 text-[17px] font-semibold lg:font-display lg:text-[30px] lg:tracking-tight">New bill</h1>
            <button suppressHydrationWarning
              onClick={() => setCustomerOpen(true)}
              className="mr-1 flex max-w-[55%] items-center gap-1.5 rounded-full border border-line bg-surface-2 py-1.5 pr-2.5 pl-2 text-[13px] font-medium lg:hidden"
            >
              <Users className="size-4 shrink-0 text-ink-3" />
              <span className="truncate">{customer.kind === "walkin" ? "Cash customer" : customer.name}</span>
            </button>
          </div>
        </header>

        <div className="px-3 pt-3 lg:px-8 lg:pt-2">{entryCard}</div>

        {/* Phone: the bill and payment, all on one page */}
        <div className="flex-1 pb-28 lg:hidden">
          <div className="mt-3 border-y border-line bg-surface">
            {lines.length > 0 && (
              <div className="flex items-center justify-between px-4 pt-3 text-[13px] text-ink-3">
                <span>
                  {itemCount} {itemCount === 1 ? "item" : "items"}
                </span>
                <button suppressHydrationWarning onClick={() => setLines([])} className="font-medium hover:text-bad">
                  Clear all
                </button>
              </div>
            )}
            {lineList}
          </div>
          {lines.length > 0 && <div className="px-4 py-4">{checkout}</div>}
        </div>

        {/* Desktop: quick-pick grid under the add row */}
        <div className="hidden flex-1 overflow-y-auto px-8 pt-4 pb-8 lg:block">
          <p className="mb-2 text-[13px] text-ink-3">Or click an item to add one</p>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3 2xl:grid-cols-4">
            {products.slice(0, 60).map((p) => {
              const inCart = lines.find((l) => l.productId === p.id);
              return (
                <button suppressHydrationWarning
                  key={p.id}
                  onClick={() => addOne(p)}
                  className={cx(
                    "relative flex min-h-20 items-center gap-2.5 rounded-2xl border bg-surface p-3 text-left shadow-card transition-colors hover:border-brand",
                    inCart ? "border-brand" : "border-line",
                  )}
                >
                  <ProductThumb id={p.id} name={p.name} imageVersion={p.imageVersion} className="size-11 text-[14px]" />
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-sm font-medium">{p.name}</span>
                    <span className="tabular text-[13px] font-semibold">{money(p.sellingPrice)}</span>
                  </span>
                  {inCart && (
                    <span className="tabular absolute -top-2 -right-2 grid h-6 min-w-6 place-items-center rounded-full bg-brand px-1.5 text-[12px] font-semibold text-brand-ink">
                      {formatQty(inCart.quantity)}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ───────── Right: bill + payment (desktop) ───────── */}
      <aside className="hidden w-[440px] shrink-0 flex-col bg-surface lg:flex xl:w-[480px]">
        <div className="flex items-center justify-between border-b border-line px-5 py-4">
          <h2 className="font-semibold">
            Bill <span className="font-normal text-ink-3">({itemCount} {itemCount === 1 ? "item" : "items"})</span>
          </h2>
          {lines.length > 0 && (
            <button suppressHydrationWarning onClick={() => setLines([])} className="text-[13px] text-ink-3 hover:text-bad">
              Clear
            </button>
          )}
        </div>
        <div className="flex-1 overflow-y-auto">
          {lineList}
          <div className="border-t border-line px-5 py-4">{checkout}</div>
        </div>
        <div className="border-t border-line p-4">
          <FormError message={error} />
          <Button size="lg" className="mt-2 w-full" onClick={save} disabled={saving || !lines.length}>
            {saveLabel}
            <kbd className="ml-2 rounded bg-white/15 px-1.5 text-[11px] font-normal">Ctrl ↵</kbd>
          </Button>
        </div>
      </aside>

      {/* ───────── Phone: save bar ───────── */}
      <div className="pb-safe fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface md:left-[72px] lg:hidden">
        <div className="px-4 pt-2 pb-3">
          {error && <FormError message={error} />}
          <button suppressHydrationWarning
            onClick={save}
            disabled={saving}
            className="mt-1 flex h-14 w-full items-center justify-between rounded-2xl bg-brand px-5 text-brand-ink shadow-pop active:scale-[0.99] disabled:opacity-60"
          >
            <span className="text-left">
              <span className="block text-[12px] opacity-80">
                {itemCount} {itemCount === 1 ? "item" : "items"}
              </span>
              <span className="tabular block text-lg leading-tight font-semibold">{money(bill.total)}</span>
            </span>
            <span className="flex items-center gap-1 font-semibold">
              {saving ? "Saving…" : due > 0.005 ? "Save on udhaar" : "Save bill"} <Check className="size-5" />
            </span>
          </button>
        </div>
      </div>

      <LiveScanner
        open={scannerOpen}
        onClose={() => setScannerOpen(false)}
        onScan={onScan}
        onSnap={onSnap}
        hint="Point at the barcode. No barcode? Tap the button to take a photo."
      />

      <CustomerSheet
        open={customerOpen}
        onClose={() => setCustomerOpen(false)}
        customers={customers}
        value={customer}
        onChange={(c) => {
          setCustomer(c);
          setCustomerOpen(false);
          setError(undefined);
        }}
      />
    </div>
  );
}

// ───────────────────────── Pieces ─────────────────────────

function CartLine({ line, gst, onChange, onRemove }: { line: Line; gst: boolean; onChange: (p: Partial<Line>) => void; onRemove: () => void }) {
  const [open, setOpen] = useState(false);
  const step = ["kg", "L", "m"].includes(line.unit) ? 0.5 : 1;
  const amount = round2(line.quantity * line.rate - line.discount);
  const overStock = line.stock != null && line.quantity > line.stock;
  return (
    <li className="px-4 py-3 lg:px-5">
      <div className="flex items-start gap-3">
        <button suppressHydrationWarning onClick={() => setOpen((o) => !o)} className="min-w-0 flex-1 text-left">
          <div className="truncate text-[15px] font-medium lg:text-sm">{line.name}</div>
          <div className="tabular text-[13px] text-ink-3 lg:text-[12px]">
            {money(line.rate)} / {line.unit}
            {line.taxRate > 0 && `, GST ${line.taxRate}%`}
            {line.discount > 0 && <span className="text-good">, {money(line.discount)} off</span>}
            <span className="ml-1.5 font-medium text-brand">{open ? "Done" : "Change price"}</span>
          </div>
          {overStock && <div className="text-[13px] text-warn">Only {formatQty(line.stock!, line.unit)} in stock</div>}
        </button>
        <div className="tabular text-right text-[16px] font-semibold lg:text-sm">{money(amount)}</div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <div className="flex items-center rounded-xl border border-line bg-surface">
          <button suppressHydrationWarning
            onClick={() => (line.quantity - step <= 0 ? onRemove() : onChange({ quantity: round2(line.quantity - step) }))}
            className="grid size-10 place-items-center text-ink-2 active:bg-surface-3"
            aria-label="Decrease quantity"
          >
            {line.quantity - step <= 0 ? <Trash2 className="size-4" /> : <Minus className="size-4" />}
          </button>
          <DecimalInput
            bare
            value={line.quantity}
            onValue={(v) => v != null && v >= 0 && onChange({ quantity: v })}
            onBlur={() => line.quantity <= 0 && onRemove()}
            className="tabular h-10 w-16 border-x border-line bg-transparent text-center text-[16px] font-semibold focus:outline-none"
            aria-label="Quantity"
          />
          <button suppressHydrationWarning
            onClick={() => onChange({ quantity: round2(line.quantity + step) })}
            className="grid size-10 place-items-center text-ink-2 active:bg-surface-3"
            aria-label="Increase quantity"
          >
            <Plus className="size-4" />
          </button>
        </div>
        <span className="text-[13px] text-ink-3">{line.unit}</span>
        <button suppressHydrationWarning onClick={onRemove} className="ml-auto grid size-10 place-items-center rounded-lg text-ink-3 hover:text-bad" aria-label="Remove item">
          <Trash2 className="size-4" />
        </button>
      </div>
      {open && (
        <div className={cx("mt-3 grid gap-2", gst ? "grid-cols-3" : "grid-cols-2")}>
          <Field label="Price ₹">
            <DecimalInput value={line.rate} places={2} onValue={(v) => onChange({ rate: Math.max(0, v ?? 0) })} className="h-10" />
          </Field>
          <Field label="Discount ₹">
            <DecimalInput value={line.discount || null} places={2} onValue={(v) => onChange({ discount: Math.max(0, v ?? 0) })} className="h-10" />
          </Field>
          {gst && (
            <Field label="GST %">
              <DecimalInput value={line.taxRate} places={2} onValue={(v) => onChange({ taxRate: Math.min(100, Math.max(0, v ?? 0)) })} className="h-10" />
            </Field>
          )}
        </div>
      )}
    </li>
  );
}

function CheckoutPanel(props: {
  bill: ReturnType<typeof computeBill>;
  pricesIncludeTax: boolean;
  customer: Customer;
  onCustomerClick: () => void;
  discountPct: number | null;
  setDiscountPct: (v: number | null) => void;
  discountAmt: string;
  setDiscountAmt: (v: string) => void;
  /** Total the customer saves (bill discount + line discounts). */
  saved: number;
  payments: Pay[];
  setPayments: (p: Pay[]) => void;
  udhaar: boolean;
  allowUdhaar: boolean;
  setUdhaar: (v: boolean) => void;
  received: number;
  due: number;
  change: number;
  notes: string;
  setNotes: (v: string) => void;
  date: string;
  setDate: (v: string) => void;
  today: string;
}) {
  const { bill, customer, payments, setPayments } = props;
  const [more, setMore] = useState(false);
  const [partial, setPartial] = useState(false);
  return (
    <div className="space-y-4">
      {/* Customer */}
      <button suppressHydrationWarning
        onClick={props.onCustomerClick}
        className="flex w-full items-center gap-3 rounded-xl border border-line bg-surface-2 px-3 py-2.5 text-left hover:border-line-strong"
      >
        <div className="grid size-9 place-items-center rounded-full bg-surface text-ink-3 shadow-card">
          <Users className="size-4" />
        </div>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium">{customer.kind === "walkin" ? "Cash customer" : customer.name}</div>
          <div className="truncate text-[12px] text-ink-3">
            {customer.kind === "walkin"
              ? "Tap to pick or add a customer"
              : customer.kind === "new"
                ? `New customer${customer.phone ? `, ${customer.phone}` : ""}`
                : customer.balance > 0.005
                  ? `Already owes ${money(customer.balance)}`
                  : customer.balance < -0.005
                    ? `Advance ${money(-customer.balance)}`
                    : (customer.phone ?? "No dues")}
          </div>
        </div>
        <ChevronRight className="size-4 text-ink-3" />
      </button>

      {/* Totals */}
      <div className="rounded-xl bg-surface-2 px-3.5 py-2">
        <div className="flex justify-between py-1 text-sm">
          <span className="text-ink-2">Items total</span>
          <span className="tabular">{money(bill.itemsTotal)}</span>
        </div>
        <div className="py-1.5">
          <div className="flex items-center justify-between text-sm">
            <span className="text-ink-2">Discount</span>
            {bill.billDiscount > 0 && <span className="tabular text-good">− {money(bill.billDiscount)}</span>}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5" role="group" aria-label="Bill discount">
            {[null, 3, 4, 5].map((pct) => {
              const active = pct === null ? props.discountPct == null && !Number(props.discountAmt) : props.discountPct === pct;
              return (
                <button suppressHydrationWarning
                  key={pct ?? "none"}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    props.setDiscountPct(pct);
                    props.setDiscountAmt("");
                  }}
                  className={cx(
                    "h-8 rounded-full border px-3 text-[13px] font-semibold",
                    active ? "border-brand bg-brand text-brand-ink" : "border-line bg-surface text-ink-2",
                  )}
                >
                  {pct == null ? "None" : `${pct}%`}
                </button>
              );
            })}
            {props.discountPct != null && ![3, 4, 5].includes(props.discountPct) && (
              <span className="h-8 rounded-full border border-brand bg-brand px-3 text-[13px] leading-8 font-semibold text-brand-ink">{props.discountPct}%</span>
            )}
            <label className="ml-auto flex items-center gap-1 text-[13px] text-ink-3">
              ₹
              <input suppressHydrationWarning
                value={props.discountAmt}
                onChange={(e) => {
                  props.setDiscountAmt(e.target.value.replace(/[^0-9.]/g, ""));
                  props.setDiscountPct(null);
                }}
                inputMode="decimal"
                placeholder="Other"
                className="tabular h-8 w-20 rounded-lg border border-line bg-surface px-2 text-right text-sm text-ink focus:border-brand focus:outline-none"
                aria-label="Discount in rupees"
              />
            </label>
          </div>
        </div>
        {bill.taxTotal > 0 && (
          <div className="flex justify-between py-1 text-sm">
            <span className="text-ink-2">GST {props.pricesIncludeTax ? "(included)" : ""}</span>
            <span className="tabular">{money(bill.taxTotal)}</span>
          </div>
        )}
        {Math.abs(bill.roundOff) > 0.001 && (
          <div className="flex justify-between py-1 text-[13px] text-ink-3">
            <span>Round off</span>
            <span className="tabular">{bill.roundOff > 0 ? "+" : ""}{bill.roundOff.toFixed(2)}</span>
          </div>
        )}
        <div className="mt-1 flex justify-between border-t border-line pt-2 pb-1 text-[17px] font-semibold">
          <span>Total</span>
          <span className="tabular">{money(bill.total)}</span>
        </div>
        {props.saved > 0.005 && (
          <div className="mb-1 rounded-lg bg-good-soft px-2.5 py-1.5 text-center text-[13px] font-semibold text-good">
            Customer saves {money(props.saved)} on this bill
          </div>
        )}
      </div>

      {/* Payment */}
      <SimplePayment
        method={props.udhaar ? "UDHAAR" : (payments[0]?.method ?? "CASH")}
        amount={payments[0]?.amount ?? ""}
        partial={partial}
        total={bill.total}
        due={props.due}
        change={props.change}
        customerChosen={customer.kind !== "walkin"}
        allowUdhaar={props.allowUdhaar}
        onPickCustomer={props.onCustomerClick}
        onMethod={(m) => {
          if (m === "UDHAAR") {
            props.setUdhaar(true);
            setPartial(false);
          } else {
            props.setUdhaar(false);
            setPayments([{ method: m, amount: payments[0]?.amount ?? String(bill.total) }]);
          }
        }}
        onPartial={() => {
          props.setUdhaar(false);
          setPartial(true);
        }}
        onAmount={(a) => setPayments([{ method: payments[0]?.method ?? "CASH", amount: a }])}
      />

      <button suppressHydrationWarning onClick={() => setMore((m) => !m)} className="text-[13px] font-medium text-ink-3">
        {more ? "Hide" : "Add"} note & bill date
      </button>
      {more && (
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Bill date">
            <Input type="date" value={props.date} max={props.today} onChange={(e) => props.setDate(e.target.value || props.today)} />
          </Field>
          <Field label="Note (printed on bill)">
            <Input value={props.notes} onChange={(e) => props.setNotes(e.target.value)} maxLength={200} />
          </Field>
        </div>
      )}
    </div>
  );
}

function CustomerSheet({
  open,
  onClose,
  customers,
  value,
  onChange,
}: {
  open: boolean;
  onClose: () => void;
  customers: CustomerOpt[];
  value: Customer;
  onChange: (c: Customer) => void;
}) {
  const [q, setQ] = useState("");
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const list = useMemo(() => {
    const s = q.trim().toLowerCase();
    const r = s ? customers.filter((c) => c.name.toLowerCase().includes(s) || c.phone?.includes(s)) : customers;
    return r.slice(0, 50);
  }, [customers, q]);

  return (
    <Sheet open={open} onClose={onClose} title={adding ? "New customer" : "Choose customer"}>
      {adding ? (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!name.trim()) return;
            onChange({ kind: "new", name: name.trim(), phone: phone.trim() });
            setAdding(false);
          }}
          className="space-y-3"
        >
          <Field label="Name">
            <Input value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
          </Field>
          <Field label="Mobile number" hint="Used for payment reminders on WhatsApp">
            <Input value={phone} onChange={(e) => setPhone(e.target.value)} type="tel" inputMode="tel" />
          </Field>
          <div className="flex gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={() => setAdding(false)}>
              Back
            </Button>
            <Button type="submit" className="flex-1">
              Use this customer
            </Button>
          </div>
        </form>
      ) : (
        <div className="space-y-3">
          <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search name or phone" autoFocus />
          <div className="grid grid-cols-2 gap-2">
            <Button
              variant="secondary"
              onClick={() => {
                setName(/^[0-9+ ]+$/.test(q) ? "" : q);
                setPhone(/^[0-9+ ]+$/.test(q) ? q : "");
                setAdding(true);
              }}
            >
              <UserPlus className="size-4" /> New customer
            </Button>
            <Button variant={value.kind === "walkin" ? "primary" : "secondary"} onClick={() => onChange({ kind: "walkin" })}>
              Cash customer
            </Button>
          </div>
          <ul className="divide-y divide-line rounded-xl border border-line">
            {list.map((c) => (
              <li key={c.id}>
                <button suppressHydrationWarning
                  onClick={() => onChange({ kind: "existing", ...c })}
                  className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-surface-2"
                >
                  <div className="grid size-9 shrink-0 place-items-center rounded-full bg-surface-3 text-[13px] font-semibold text-ink-2">
                    {c.name.slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-sm font-medium">{c.name}</div>
                    <div className="text-[12px] text-ink-3">{c.phone ?? "No phone"}</div>
                  </div>
                  {c.balance > 0.005 && <span className="tabular text-[13px] text-bad">Owes {money(c.balance)}</span>}
                  {value.kind === "existing" && value.id === c.id && <Check className="size-4 text-brand" />}
                </button>
              </li>
            ))}
            {list.length === 0 && <li className="px-3 py-6 text-center text-sm text-ink-3">No customers found</li>}
          </ul>
        </div>
      )}
    </Sheet>
  );
}

function SimplePayment({
  method,
  amount,
  partial,
  total,
  due,
  change,
  customerChosen,
  allowUdhaar,
  onPickCustomer,
  onMethod,
  onPartial,
  onAmount,
}: {
  method: string;
  amount: string;
  partial: boolean;
  total: number;
  due: number;
  change: number;
  customerChosen: boolean;
  allowUdhaar: boolean;
  onPickCustomer: () => void;
  onMethod: (m: "CASH" | "UPI" | "CARD" | "UDHAAR") => void;
  onPartial: () => void;
  onAmount: (a: string) => void;
}) {
  const options = (
    [
      { value: "CASH", label: "Cash", sub: "Paid now" },
      { value: "UPI", label: "UPI", sub: "Paid now" },
      { value: "CARD", label: "Card", sub: "Paid now" },
      { value: "UDHAAR", label: "Udhaar", sub: "Pay later" },
    ] as const
  ).filter((o) => allowUdhaar || o.value !== "UDHAAR");
  const amountNum = amount === "" ? null : Number(amount);
  return (
    <div>
      <span className="mb-2 block text-[13px] font-medium text-ink-2">How is the customer paying?</span>
      <div className={cx("grid gap-2", options.length === 4 ? "grid-cols-4" : "grid-cols-3")}>
        {options.map((o) => {
          const active = method === o.value;
          const tone = o.value === "UDHAAR" ? "border-bad bg-bad-soft text-bad" : "border-brand bg-brand-soft text-brand";
          return (
            <button suppressHydrationWarning
              key={o.value}
              type="button"
              aria-pressed={active}
              onClick={() => onMethod(o.value)}
              className={cx("rounded-2xl border-2 px-1 py-2.5 text-center transition-colors", active ? tone : "border-line bg-surface")}
            >
              <div className={cx("text-[15px] font-semibold", !active && "text-ink")}>{o.label}</div>
              <div className={cx("text-[11px]", active ? "opacity-80" : "text-ink-3")}>{o.sub}</div>
            </button>
          );
        })}
      </div>
      {allowUdhaar && method !== "UDHAAR" && !partial && (
        <button suppressHydrationWarning type="button" onClick={onPartial} className="mt-2.5 text-[13px] font-medium text-brand">
          Paid only a part?
        </button>
      )}
      {method === "UDHAAR" && (
        <button suppressHydrationWarning type="button" onClick={onPartial} className="mt-2.5 text-[13px] font-medium text-brand">
          Paid some money now?
        </button>
      )}
      {partial && method !== "UDHAAR" && (
        <Field label={`Amount paid now (bill is ${money(total)})`} className="mt-3">
          <DecimalInput
            value={amountNum}
            places={2}
            onValue={(v) => onAmount(v == null ? "" : String(v))}
            autoFocus
            className="h-12 text-lg font-semibold"
          />
        </Field>
      )}
      {due > 0.005 && (
        <div className="mt-3 rounded-2xl bg-bad-soft px-3.5 py-3 text-sm text-bad">
          <span className="font-semibold">{money(due)}</span> will be written as udhaar.
          {!customerChosen && (
            <button suppressHydrationWarning type="button" onClick={onPickCustomer} className="ml-1 font-semibold underline">
              Choose the customer
            </button>
          )}
        </div>
      )}
      {change > 0.005 && (
        <div className="mt-3 rounded-2xl bg-good-soft px-3.5 py-3 text-sm text-good">
          Give back <span className="font-semibold">{money(change)}</span> change.
        </div>
      )}
    </div>
  );
}

