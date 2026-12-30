import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { Invoice } from "@/components/Invoice";
import { AutoPrint } from "./AutoPrint";

// Public, unguessable invoice link shared with customers (e.g. on WhatsApp).
export async function generateMetadata({ params }: PageProps<"/i/[token]">) {
  const { token } = await params;
  const s = await db.sale.findUnique({ where: { shareToken: token }, select: { invoiceNo: true, shop: { select: { name: true } } } });
  return { title: s ? `${s.invoiceNo}, ${s.shop.name}` : "Invoice", robots: { index: false, follow: false } };
}

export default async function PublicInvoicePage({ params, searchParams }: PageProps<"/i/[token]">) {
  const { token } = await params;
  const { print } = await searchParams;
  const sale = await db.sale.findUnique({
    where: { shareToken: token },
    include: { items: true, payments: true, shop: true },
  });
  if (!sale) notFound();
  return (
    <div className="min-h-dvh bg-neutral-100 py-0 sm:py-8 print:bg-white print:py-0" style={{ colorScheme: "light" }}>
      <div className="mx-auto max-w-3xl shadow-sm print:shadow-none">
        <Invoice sale={sale} shop={sale.shop} />
      </div>
      <p className="no-print py-6 text-center text-[12px] text-neutral-500">Made with OwnShop</p>
      {print && <AutoPrint />}
    </div>
  );
}
