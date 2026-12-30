import { redirect } from "next/navigation";
import Link from "next/link";
import { Store } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { ShopForm } from "./ShopForm";

export const metadata = { title: "Set up your shop" };

export default async function OnboardingPage({ searchParams }: PageProps<"/onboarding">) {
  const { user, shops } = await requireUser();
  const { new: adding } = await searchParams;
  if (shops.length && !adding) redirect("/dashboard");
  return (
    <div className="pt-safe">
      <div className="mx-auto min-h-dvh max-w-xl px-5 py-10">
        <div className="mb-8 flex items-center gap-2.5">
          <div className="grid size-9 place-items-center rounded-xl bg-brand text-brand-ink">
            <Store className="size-5" />
          </div>
          <span className="font-display text-xl font-semibold">OwnShop</span>
          {shops.length > 0 && (
            <Link href="/dashboard" className="ml-auto text-sm text-ink-3 hover:text-ink">
              Cancel
            </Link>
          )}
        </div>
        <h1 className="font-display text-[30px] leading-tight font-semibold tracking-tight">
          {shops.length ? "Add another shop" : `Welcome, ${user.name.split(" ")[0]}. Let's set up your shop.`}
        </h1>
        <p className="mt-1 text-sm text-ink-3">
          {shops.length
            ? "Each shop keeps its own stock, sales, expenses and profit."
            : "A few quick questions and you can make your first bill."}
        </p>
        <ShopForm />
      </div>
    </div>
  );
}
