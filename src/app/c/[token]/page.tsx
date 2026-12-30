import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { customerBalances } from "@/lib/ledger";
import { formatDate } from "@/lib/dates";
import { formatMoney, num } from "@/lib/money";
import { methodLabel } from "@/lib/constants";
import { upiLink } from "@/lib/upi";
import { shopLogoSrc } from "@/lib/logo";
import { UpiQr } from "@/components/UpiQr";

// Public page a customer opens from a WhatsApp reminder: what they owe, recent bills, and a way to pay.
export async function generateMetadata({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const c = await db.customer.findUnique({ where: { shareToken: token }, select: { shop: { select: { name: true } } } });
  return { title: c ? `Your account with ${c.shop.name}` : "Account", robots: { index: false, follow: false } };
}

export default async function CustomerPayPage({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const customer = await db.customer.findUnique({
    where: { shareToken: token },
    include: {
      shop: true,
      sales: { orderBy: { date: "desc" }, take: 10, select: { id: true, invoiceNo: true, date: true, total: true, due: true, shareToken: true } },
      payments: { where: { direction: "IN" }, orderBy: { date: "desc" }, take: 5 },
    },
  });
  if (!customer) notFound();
  const { shop } = customer;
  const balance = (await customerBalances(shop.id, [customer.id])).get(customer.id) ?? 0;
  const tz = shop.timezone;
  const logo = shopLogoSrc(shop);
  const owes = balance > 0.005;

  return (
    <div className="min-h-dvh bg-bg" style={{ colorScheme: "light" }}>
      <div className="pt-safe">
        <main className="mx-auto max-w-md px-4 pt-6 pb-12">
          <header className="flex items-center gap-3">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt="" className="size-12 rounded-xl bg-surface object-contain" />
            ) : (
              <div className="font-display grid size-12 place-items-center rounded-xl bg-brand text-xl font-semibold text-brand-ink">
                {shop.name.slice(0, 1).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <h1 className="font-display truncate text-[22px] leading-tight font-semibold">{shop.name}</h1>
              {shop.phone && <p className="text-[13px] text-ink-3">{shop.phone}</p>}
            </div>
          </header>

          <section className="mt-6 rounded-2xl bg-surface p-5 shadow-card">
            <p className="text-sm text-ink-2">Hello {customer.name},</p>
            <p className="mt-3 text-[13px] font-medium text-ink-3">{owes ? "Amount to pay" : "Your balance"}</p>
            <p className={`font-display text-[48px] leading-none font-semibold ${owes ? "text-bad" : "text-good"}`}>
              {formatMoney(Math.abs(balance))}
            </p>
            {!owes && <p className="mt-1 text-sm text-good">{balance < -0.005 ? "You have paid in advance. Thank you!" : "All paid. Thank you!"}</p>}

            {owes && shop.upiId && (
              <div className="mt-5 space-y-4">
                <a
                  href={upiLink({ upiId: shop.upiId, name: shop.name, amount: balance, note: `${shop.name} udhaar` })}
                  className="flex h-14 w-full items-center justify-center rounded-2xl bg-brand text-[17px] font-semibold text-brand-ink shadow-card active:scale-[0.99]"
                >
                  Pay {formatMoney(balance)} with UPI app
                </a>
                <div className="flex items-center gap-4 rounded-2xl border border-line p-3">
                  <UpiQr upiId={shop.upiId} name={shop.name} amount={balance} className="size-28 shrink-0 [&_svg]:size-full" />
                  <div className="text-[13px] text-ink-2">
                    <p className="font-medium text-ink">Or scan this code</p>
                    <p className="mt-1">from any UPI app on another phone.</p>
                    <p className="mt-2 break-all text-ink-3">UPI ID: {shop.upiId}</p>
                  </div>
                </div>
              </div>
            )}
            {owes && !shop.upiId && <p className="mt-4 text-sm text-ink-2">Please pay at the shop. Thank you!</p>}
          </section>

          {customer.sales.length > 0 && (
            <section className="mt-6">
              <h2 className="px-1 text-[15px] font-semibold">Recent bills</h2>
              <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl bg-surface shadow-card">
                {customer.sales.map((s) => (
                  <li key={s.id}>
                    <Link href={`/i/${s.shareToken}`} className="flex items-center gap-3 px-4 py-3 active:bg-surface-3">
                      <div className="min-w-0 flex-1">
                        <div className="text-[15px] font-medium">{s.invoiceNo}</div>
                        <div className="text-[13px] text-ink-3">{formatDate(s.date, tz)}</div>
                      </div>
                      <div className="text-right">
                        <div className="tabular font-semibold">{formatMoney(num(s.total))}</div>
                        {num(s.due) > 0.005 && <div className="tabular text-[13px] text-bad">{formatMoney(num(s.due))} due</div>}
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {customer.payments.length > 0 && (
            <section className="mt-6">
              <h2 className="px-1 text-[15px] font-semibold">Recent payments</h2>
              <ul className="mt-2 divide-y divide-line overflow-hidden rounded-2xl bg-surface shadow-card">
                {customer.payments.map((p) => (
                  <li key={p.id} className="flex items-center justify-between px-4 py-3">
                    <div>
                      <div className="text-[15px] font-medium">{methodLabel(p.method)}</div>
                      <div className="text-[13px] text-ink-3">{formatDate(p.date, tz)}</div>
                    </div>
                    <div className="tabular font-semibold text-good">{formatMoney(num(p.amount))}</div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <p className="mt-8 text-center text-[12px] text-ink-3">Made with OwnShop</p>
        </main>
      </div>
    </div>
  );
}
