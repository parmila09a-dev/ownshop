"use client";

import { useState } from "react";
import { CheckCircle2 } from "lucide-react";
import { updateShop } from "@/actions/shop";
import { Button, Card, Field, FormError, Input, Select, Textarea, cx } from "@/components/ui";
import { useFormAction } from "@/components/useFormAction";
import { INDIAN_STATES } from "@/lib/constants";
import { BUSINESS_TYPES } from "@/lib/business";

type ShopSettings = {
  name: string;
  businessType: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  state: string | null;
  pincode: string | null;
  gstin: string | null;
  upiId: string | null;
  pricesIncludeTax: boolean;
  invoicePrefix: string;
  nextInvoiceNo: number;
  invoiceTerms: string | null;
  invoiceFooter: string | null;
  lowStockDefault: number;
  billDiscountPercent: number;
};

const DISCOUNTS = [0, 3, 4, 5];

export function SettingsForm({ shop }: { shop: ShopSettings }) {
  const { state, pending, form, fe } = useFormAction(updateShop);
  const [gst, setGst] = useState(!!shop.gstin);
  const [discount, setDiscount] = useState(String(shop.billDiscountPercent));
  return (
    <form {...form} className="mx-auto max-w-3xl space-y-4 lg:mx-0">
      <FormError message={state.error} />
      {state.ok && state.message && (
        <div className="flex items-center gap-2 rounded-xl bg-good-soft px-3 py-2.5 text-sm text-good">
          <CheckCircle2 className="size-4" /> {state.message}
        </div>
      )}

      <Card className="space-y-4 p-4 lg:p-6">
        <div>
          <h2 className="font-semibold">Shop details</h2>
          <p className="text-[13px] text-ink-3">Name, phone and address printed on your bills.</p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Shop name" error={fe.name}>
            <Input name="name" defaultValue={shop.name} required />
          </Field>
          <Field label="Type of business" error={fe.businessType} hint="Sets units, item details, categories and bill terms for your kind of shop">
            <Select name="businessType" defaultValue={shop.businessType ?? ""}>
              <option value="">Choose…</option>
              {BUSINESS_TYPES.map((t) => (
                <option key={t}>{t}</option>
              ))}
            </Select>
          </Field>
          <Field label="Phone" error={fe.phone}>
            <Input name="phone" type="tel" defaultValue={shop.phone ?? ""} />
          </Field>
          <Field label="Email" error={fe.email}>
            <Input name="email" type="email" defaultValue={shop.email ?? ""} />
          </Field>
        </div>
        <Field label="Address" error={fe.address}>
          <Input name="address" defaultValue={shop.address ?? ""} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-3">
          <Field label="City" error={fe.city}>
            <Input name="city" defaultValue={shop.city ?? ""} />
          </Field>
          <Field label="State" error={fe.state}>
            <Select name="state" defaultValue={shop.state ?? ""}>
              <option value="">Choose…</option>
              {INDIAN_STATES.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </Field>
          <Field label="PIN code" error={fe.pincode}>
            <Input name="pincode" inputMode="numeric" defaultValue={shop.pincode ?? ""} />
          </Field>
        </div>
      </Card>

      <Card className="space-y-4 p-4 lg:p-6">
        <div>
          <h2 className="font-semibold">Getting paid</h2>
          <p className="text-[13px] text-ink-3">Your UPI ID puts a scan-to-pay QR code on unpaid bills and in udhaar reminders.</p>
        </div>
        <Field label="UPI ID" error={fe.upiId}>
          <Input name="upiId" defaultValue={shop.upiId ?? ""} placeholder="yourshop@okbank" autoCapitalize="none" />
        </Field>
        <Field
          label="GSTIN"
          error={fe.gstin}
          hint="Only if your shop is GST-registered. With a GSTIN, bills print as Tax Invoices and items get a GST rate."
        >
          <Input
            name="gstin"
            className="uppercase"
            maxLength={15}
            defaultValue={shop.gstin ?? ""}
            placeholder="Not registered"
            onChange={(e) => setGst(e.target.value.trim().length > 0)}
          />
        </Field>
        {gst && (
          <label className="flex items-start gap-3 rounded-xl border border-line p-3">
            <input suppressHydrationWarning type="checkbox" name="pricesIncludeTax" defaultChecked={shop.pricesIncludeTax} className="mt-0.5 size-4 accent-[var(--brand)]" />
            <span>
              <span className="block text-sm font-medium">Selling prices already include GST</span>
              <span className="block text-[13px] text-ink-3">On: GST is inside the price (MRP style). Off: GST is added on top at billing.</span>
            </span>
          </label>
        )}
      </Card>

      <Card className="space-y-4 p-4 lg:p-6">
        <h2 className="font-semibold">Bill</h2>
        <div>
          <span className="mb-1.5 block text-[13px] font-medium text-ink-2">Discount on every bill</span>
          <input suppressHydrationWarning type="hidden" name="billDiscountPercent" value={discount} />
          <div className="flex flex-wrap items-center gap-2">
            {DISCOUNTS.map((d) => (
              <button suppressHydrationWarning
                type="button"
                key={d}
                aria-pressed={Number(discount) === d}
                onClick={() => setDiscount(String(d))}
                className={cx(
                  "h-10 rounded-xl border-2 px-4 text-sm font-semibold",
                  Number(discount) === d ? "border-brand bg-brand-soft text-brand" : "border-line text-ink-2",
                )}
              >
                {d === 0 ? "None" : `${d}%`}
              </button>
            ))}
            <label className="flex items-center gap-1.5 text-[13px] text-ink-3">
              Other
              <Input
                inputMode="decimal"
                value={DISCOUNTS.includes(Number(discount)) ? "" : discount}
                onChange={(e) => setDiscount(e.target.value.replace(/[^0-9.]/g, "") || "0")}
                placeholder="%"
                className="h-10 w-20"
                aria-label="Other discount percent"
              />
            </label>
          </div>
          <p className="mt-1 text-[12px] text-ink-3">
            {fe.billDiscountPercent ?? "Taken off every new bill. You can change it on any bill. The bill shows the customer how much they saved."}
          </p>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Invoice number prefix" error={fe.invoicePrefix} hint={`Next bill: ${shop.invoicePrefix}${String(shop.nextInvoiceNo).padStart(4, "0")}`}>
            <Input name="invoicePrefix" defaultValue={shop.invoicePrefix} maxLength={12} />
          </Field>
          <Field label="Footer message" error={fe.invoiceFooter}>
            <Input name="invoiceFooter" defaultValue={shop.invoiceFooter ?? ""} />
          </Field>
        </div>
        <Field label="Terms & conditions" error={fe.invoiceTerms}>
          <Textarea name="invoiceTerms" defaultValue={shop.invoiceTerms ?? ""} rows={3} placeholder="e.g. Goods once sold will not be taken back." />
        </Field>
      </Card>

      <Card className="space-y-4 p-4 lg:p-6">
        <h2 className="font-semibold">Stock alert</h2>
        <Field label="Warn me when an item's stock falls to" error={fe.lowStockDefault} hint="Used when an item has no level of its own">
          <Input name="lowStockDefault" inputMode="decimal" defaultValue={shop.lowStockDefault} className="sm:w-48" />
        </Field>
      </Card>

      <Button type="submit" size="lg" className="w-full lg:w-auto" disabled={pending}>
        {pending ? "Saving…" : "Save settings"}
      </Button>
    </form>
  );
}
