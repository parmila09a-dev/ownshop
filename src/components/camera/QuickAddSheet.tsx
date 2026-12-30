"use client";

import { useRef, useState, useTransition } from "react";
import { Check, ScanBarcode } from "lucide-react";
import { quickAddProduct, type ProductOption } from "@/actions/inventory";
import { Button, Field, FormError, Input, cx } from "../ui";
import { Sheet } from "../Sheet";
import { PhotoBox } from "./PhotoBox";


export type QuickAddSeed = { barcode?: string | null; photo?: string | null; name?: string };

/**
 * Add a new item in seconds: photo → name → price. Used from the Items page
 * (keep adding one after another) and while billing (adds straight to the bill).
 */
type Props = {
  open: boolean;
  onClose: () => void;
  seed?: QuickAddSeed;
  purpose: "bill" | "catalog";
  onSaved: (p: ProductOption) => void;
  /** This shop's units, most used first. */
  units?: string[];
  /** An item name from this kind of shop, for the placeholder. */
  example?: string;
  /** Ask for stock (a restaurant menu usually isn't counted). */
  countStock?: boolean;
};

export function QuickAddSheet(props: Props) {
  // Mounting the form only while open gives every opening a fresh start.
  return props.open ? <QuickAddForm {...props} /> : null;
}

function QuickAddForm({ onClose, seed, purpose, onSaved, units = ["pcs", "kg", "g", "L", "pack", "dozen"], example = "Parle-G 100g", countStock = true }: Props) {
  const quickUnits = units.slice(0, 6);
  const [photo, setPhoto] = useState<string | null>(seed?.photo ?? null);
  const [barcode, setBarcode] = useState<string | null>(seed?.barcode ?? null);
  const [name, setName] = useState(seed?.name ?? "");
  const [price, setPrice] = useState("");
  const [unit, setUnit] = useState(quickUnits[0] ?? "pcs");
  const [stock, setStock] = useState("");
  const [cost, setCost] = useState("");
  const [error, setError] = useState<string>();
  const [count, setCount] = useState(0);
  const [pending, start] = useTransition();
  const nameRef = useRef<HTMLInputElement>(null);


  const save = (next: boolean) => {
    setError(undefined);
    if (!name.trim()) return setError("Write the item name.");
    if (price.trim() === "" || !(Number(price) >= 0)) return setError("Write the selling price.");
    start(async () => {
      const res = await quickAddProduct({
        name: name.trim(),
        sellingPrice: Number(price),
        costPrice: cost ? Number(cost) : null,
        stock: stock ? Number(stock) : null,
        unit,
        barcode,
        photo,
      });
      if (!res.ok || !res.product) return setError(res.error ?? "Could not save the item.");
      onSaved(res.product);
      if (next) {
        setCount((c) => c + 1);
        setPhoto(null);
        setBarcode(null);
        setName("");
        setPrice("");
        setStock("");
        setCost("");
      } else onClose();
    });
  };

  return (
    <Sheet
      open
      onClose={onClose}
      title={purpose === "bill" ? "New item" : count ? `Add item (${count} added)` : "Add item"}
      footer={
        <>
          <FormError message={error} />
          {purpose === "bill" ? (
            <Button size="lg" className="mt-2 w-full" onClick={() => save(false)} disabled={pending}>
              {pending ? "Saving…" : "Save & add to bill"}
            </Button>
          ) : (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Button size="lg" variant="secondary" onClick={() => save(false)} disabled={pending}>
                Save
              </Button>
              <Button size="lg" onClick={() => save(true)} disabled={pending}>
                {pending ? "Saving…" : "Save & next"}
              </Button>
            </div>
          )}
        </>
      }
    >
      <div className="space-y-4">
        <PhotoBox
          photo={photo}
          onPhoto={(p, code) => {
            setPhoto(p);
            if (code && !barcode) setBarcode(code);
            setTimeout(() => nameRef.current?.focus(), 50);
          }}
          onRemove={() => setPhoto(null)}
        />
        {barcode && (
          <div className="flex items-center gap-2 rounded-xl bg-good-soft px-3 py-2 text-[13px] text-good">
            <ScanBarcode className="size-4" />
            <span className="flex-1">Barcode saved. Next time just scan it.</span>
            <Check className="size-4" />
          </div>
        )}
        <Field label="Item name">
          <Input ref={nameRef} value={name} onChange={(e) => setName(e.target.value)} placeholder={`e.g. ${example}`} autoComplete="off" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Selling price (₹)">
            <Input
              value={price}
              onChange={(e) => setPrice(e.target.value.replace(/[^0-9.]/g, ""))}
              inputMode="decimal"
              placeholder="0"
              className="tabular h-12 text-lg font-semibold"
            />
          </Field>
          {countStock && (
            <Field label="Stock now (optional)">
              <Input value={stock} onChange={(e) => setStock(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder="0" className="h-12" />
            </Field>
          )}
        </div>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-ink-2">Sold by</span>
          <div className="flex flex-wrap gap-2">
            {quickUnits.map((u) => (
              <button suppressHydrationWarning
                key={u}
                type="button"
                onClick={() => setUnit(u)}
                className={cx(
                  "h-9 min-w-12 rounded-full border px-3 text-[13px] font-medium",
                  unit === u ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2",
                )}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
        <Field label="Buying price (optional)" hint="What you pay for it. Used to show your profit.">
          <Input value={cost} onChange={(e) => setCost(e.target.value.replace(/[^0-9.]/g, ""))} inputMode="decimal" placeholder="0" />
        </Field>
      </div>
    </Sheet>
  );
}
