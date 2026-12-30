"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { saveProduct } from "@/actions/inventory";
import { Button, Card, Field, FormError, Input, Select } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { PhotoBox } from "@/components/camera/PhotoBox";
import { GST_RATES } from "@/lib/constants";
import { FEATURES } from "@/lib/features";
import { profileFor, unitsFor } from "@/lib/business";

export type ProductFormValues = {
  id?: string;
  name?: string;
  categoryId?: string | null;
  sku?: string | null;
  barcode?: string | null;
  hsn?: string | null;
  unit?: string;
  size?: string | null;
  color?: string | null;
  costPrice?: number;
  sellingPrice?: number;
  mrp?: number | null;
  taxRate?: number;
  lowStockAt?: number | null;
  expiryDate?: string | null;
  trackStock?: boolean;
  photoUrl?: string | null;
};

export function ProductForm({
  initial = {},
  categories,
  lowStockDefault,
  gst,
  businessType,
}: {
  initial?: ProductFormValues;
  categories: { id: string; name: string }[];
  lowStockDefault: number;
  /** The shop has a GSTIN: show GST rate and HSN. */
  gst: boolean;
  /** The shop's kind of business: decides units, extra fields and examples. */
  businessType: string | null;
}) {
  const profile = profileFor(businessType);
  const units = unitsFor(businessType);
  const f = profile.fields;
  const showCategory = FEATURES.categories || profile.categories.length > 0;
  const { state, pending, form, fe } = useFormAction(saveProduct);
  const [newCat, setNewCat] = useState(false);
  const [cost, setCost] = useState(initial.costPrice?.toString() ?? "");
  const [price, setPrice] = useState(initial.sellingPrice?.toString() ?? "");
  const [photo, setPhoto] = useState<string | null>(null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [barcode, setBarcode] = useState(initial.barcode ?? "");
  const margin = Number(price) > 0 && Number(cost) > 0 ? ((Number(price) - Number(cost)) / Number(price)) * 100 : null;
  const editing = !!initial.id;
  // A restaurant menu usually isn't stock-counted; other shops count stock.
  const counts = editing ? initial.trackStock !== false : profile.trackStock;
  const advancedHasErrors = ["barcode", "hsn", "mrp", "taxRate"].some((k) => fe[k]);
  // Fields this kind of shop doesn't use ride along as hidden inputs, so saving never clears them.
  const hidden = (
    <>
      {!showCategory && <input suppressHydrationWarning type="hidden" name="categoryId" value={initial.categoryId ?? ""} />}
      {!f.expiry && <input suppressHydrationWarning type="hidden" name="expiryDate" value={initial.expiryDate ?? ""} />}
      {!f.batch && <input suppressHydrationWarning type="hidden" name="sku" value={initial.sku ?? ""} />}
      {!f.mrp && <input suppressHydrationWarning type="hidden" name="mrp" value={initial.mrp ?? ""} />}
      {!f.sizeColour && (
        <>
          <input suppressHydrationWarning type="hidden" name="size" value={initial.size ?? ""} />
          <input suppressHydrationWarning type="hidden" name="color" value={initial.color ?? ""} />
        </>
      )}
      {!editing && <input suppressHydrationWarning type="hidden" name="trackStock" value={counts ? "1" : "0"} />}
      {!gst && (
        <>
          <input suppressHydrationWarning type="hidden" name="taxRate" value="0" />
          <input suppressHydrationWarning type="hidden" name="hsn" value={initial.hsn ?? ""} />
        </>
      )}
    </>
  );

  const categoryField = showCategory && (
    <Field label="Category" error={fe.categoryId}>
      {newCat ? (
        <div className="flex gap-2">
          <Input name="newCategory" placeholder="New category" autoFocus />
          <Button type="button" variant="ghost" onClick={() => setNewCat(false)}>
            Cancel
          </Button>
        </div>
      ) : (
        <Select name="categoryId" defaultValue={initial.categoryId ?? ""} onChange={(e) => e.target.value === "__new" && setNewCat(true)}>
          <option value="">No category</option>
          {categories.map((c) => (
            <option key={c.id} value={c.id}>
              {c.name}
            </option>
          ))}
          <option value="__new">+ New category…</option>
        </Select>
      )}
    </Field>
  );

  const advanced = (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
      {f.mrp && (
        <Field label="MRP (₹)" error={fe.mrp} hint="Printed price on the pack">
          <Input name="mrp" inputMode="decimal" defaultValue={initial.mrp ?? ""} placeholder="Optional" />
        </Field>
      )}
      {gst && (
        <Field label="GST" error={fe.taxRate}>
          <Select name="taxRate" defaultValue={String(initial.taxRate ?? profile.defaultTax)}>
            {GST_RATES.map((r) => (
              <option key={r} value={r}>
                {r}%
              </option>
            ))}
          </Select>
        </Field>
      )}
      {gst && (
        <Field label="HSN code" error={fe.hsn}>
          <Input name="hsn" defaultValue={initial.hsn ?? ""} inputMode="numeric" placeholder="Optional" />
        </Field>
      )}
      <Field label="Barcode" error={fe.barcode} hint="Filled in by the camera when it sees one">
        <Input name="barcode" value={barcode} onChange={(e) => setBarcode(e.target.value)} placeholder="Optional" />
      </Field>
    </div>
  );
  const moreLabel = [f.mrp && "MRP", gst && "GST, HSN", "barcode"].filter(Boolean).join(", ");

  return (
    <form {...form} className="mx-auto max-w-3xl space-y-4">
      {initial.id && <input suppressHydrationWarning type="hidden" name="id" value={initial.id} />}
      {photo && <input suppressHydrationWarning type="hidden" name="photo" value={photo} />}
      {removePhoto && !photo && <input suppressHydrationWarning type="hidden" name="removePhoto" value="1" />}
      {hidden}
      <FormError message={state.error} />

      <Card className="space-y-4 p-4 lg:p-6">
        <div className="grid gap-4 sm:grid-cols-[220px_1fr]">
          <PhotoBox
            photo={photo}
            existingUrl={removePhoto ? null : initial.photoUrl}
            onPhoto={(p, code) => {
              setPhoto(p);
              setRemovePhoto(false);
              if (code && !barcode) setBarcode(code);
            }}
            onRemove={() => {
              setPhoto(null);
              setRemovePhoto(true);
            }}
          />
          <div className="space-y-4">
            <Field label={`${profile.itemWord[0].toUpperCase()}${profile.itemWord.slice(1)} name`} error={fe.name}>
              <Input name="name" defaultValue={initial.name} required autoFocus={!editing} placeholder={`e.g. ${profile.examples[0]}`} />
            </Field>
            {f.sizeColour && (
              <div className="grid grid-cols-2 gap-4">
                <Field label="Size" error={fe.size} hint="S, M, L, XL, 28, 32, 7, 8 …">
                  <Input name="size" defaultValue={initial.size ?? ""} placeholder="Optional" maxLength={20} />
                </Field>
                <Field label="Colour" error={fe.color}>
                  <Input name="color" defaultValue={initial.color ?? ""} placeholder="Optional" maxLength={20} />
                </Field>
              </div>
            )}
            <div className="grid grid-cols-2 gap-4">
              <Field label="Selling price (₹)" error={fe.sellingPrice} hint={margin != null ? `You earn ${margin.toFixed(0)}% on each` : undefined}>
                <Input
                  name="sellingPrice"
                  inputMode="decimal"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  required
                  placeholder="0"
                  className="tabular text-lg font-semibold"
                />
              </Field>
              <Field label="Buying price (₹)" error={fe.costPrice} hint={editing ? "Updates when you add Stock in" : "Optional"}>
                <Input name="costPrice" inputMode="decimal" value={cost} onChange={(e) => setCost(e.target.value)} placeholder="0" />
              </Field>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Sold by" error={fe.unit}>
                <Select name="unit" defaultValue={initial.unit ?? units[0]}>
                  {units.map((u) => (
                    <option key={u}>{u}</option>
                  ))}
                </Select>
              </Field>
              {counts && !editing ? (
                <Field label="Stock now" error={fe.openingStock} hint="How many you have">
                  <Input name="openingStock" inputMode="decimal" placeholder="0" />
                </Field>
              ) : counts ? (
                <Field label="Warn when below" error={fe.lowStockAt} hint={`Blank = ${lowStockDefault}`}>
                  <Input name="lowStockAt" inputMode="decimal" defaultValue={initial.lowStockAt ?? ""} />
                </Field>
              ) : (
                categoryField || <div />
              )}
            </div>
            {counts && !editing && (
              <Field label="Warn when stock is below" error={fe.lowStockAt} hint={`Blank = ${lowStockDefault}`}>
                <Input name="lowStockAt" inputMode="decimal" defaultValue={initial.lowStockAt ?? ""} />
              </Field>
            )}
            {(f.batch || f.expiry || (counts && categoryField)) && (
              <div className="grid grid-cols-2 gap-4">
                {counts && categoryField}
                {f.batch && (
                  <Field label="Batch no." error={fe.sku}>
                    <Input name="sku" defaultValue={initial.sku ?? ""} placeholder="Optional" maxLength={40} />
                  </Field>
                )}
                {f.expiry && (
                  <Field label="Expiry date" error={fe.expiryDate}>
                    <Input name="expiryDate" type="date" defaultValue={initial.expiryDate ?? ""} />
                  </Field>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      <details open={advancedHasErrors || !!initial.barcode} className="group rounded-2xl border border-line bg-surface">
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 font-medium lg:px-6">
          <span>
            More details <span className="block text-[13px] font-normal text-ink-3">{moreLabel[0].toUpperCase() + moreLabel.slice(1)}</span>
          </span>
          <ChevronDown className="size-4 text-ink-3 transition-transform group-open:rotate-180" />
        </summary>
        <div className="border-t border-line p-4 lg:p-6">{advanced}</div>
      </details>

      <div className="pb-safe sticky bottom-0 -mx-4 border-t border-line bg-surface/95 backdrop-blur lg:static lg:mx-0 lg:border-0 lg:bg-transparent">
        <div className="px-4 py-3 lg:px-0">
          <Button type="submit" size="lg" className="w-full lg:w-auto" disabled={pending}>
            {pending ? "Saving…" : editing ? "Save changes" : `Save ${profile.itemWord}`}
          </Button>
        </div>
      </div>
    </form>
  );
}
