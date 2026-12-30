import { requireShop } from "@/lib/auth";
import { num } from "@/lib/money";
import { shopLogoSrc } from "@/lib/logo";
import { PageBody, PageHeader } from "@/components/shell/PageHeader";
import Link from "next/link";
import { BadgeCheck, ChevronRight } from "lucide-react";
import { planState, serviceName } from "@/lib/plans";
import { Card } from "@/components/ui";
import { SettingsForm } from "./SettingsForm";
import { LogoUpload } from "./LogoUpload";
import { ShopIdCard } from "./ShopIdCard";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { shop, user } = await requireShop("settings.manage");
  return (
    <>
      <PageHeader title="Settings" subtitle={shop.name} back="/more" />
      <PageBody className="space-y-4">
        <Link
          href="/plan"
          className="mx-auto flex max-w-3xl items-center gap-3 rounded-2xl border border-line bg-surface p-4 hover:border-brand lg:mx-0"
        >
          <div className="grid size-10 shrink-0 place-items-center rounded-2xl bg-brand-soft text-brand">
            <BadgeCheck className="size-5" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-[15px] font-semibold">Plan &amp; services</div>
            <div className="truncate text-[13px] text-ink-3">
              {(() => {
                const p = planState(shop);
                const label = p.status === "trial" ? `Free trial, ${p.daysLeft} days left` : p.status === "active" ? `Active, ${p.daysLeft} days left` : p.status === "suspended" ? "On hold" : "Plan ended";
                return `${label}. ${p.chosen.map(serviceName).join(", ")}`;
              })()}
            </div>
          </div>
          <ChevronRight className="size-4 text-ink-3" />
        </Link>
        <ShopIdCard loginId={user.loginId} />
        <Card className="mx-auto max-w-3xl p-4 lg:mx-0 lg:p-6">
          <LogoUpload src={shopLogoSrc(shop)} shopName={shop.name} />
        </Card>
        <SettingsForm
          shop={{
            name: shop.name,
            businessType: shop.businessType,
            phone: shop.phone,
            email: shop.email,
            address: shop.address,
            city: shop.city,
            state: shop.state,
            pincode: shop.pincode,
            gstin: shop.gstin,
            upiId: shop.upiId,
            pricesIncludeTax: shop.pricesIncludeTax,
            invoicePrefix: shop.invoicePrefix,
            nextInvoiceNo: shop.nextInvoiceNo,
            invoiceTerms: shop.invoiceTerms,
            invoiceFooter: shop.invoiceFooter,
            lowStockDefault: num(shop.lowStockDefault),
            billDiscountPercent: num(shop.billDiscountPercent),
          }}
        />
      </PageBody>
    </>
  );
}
