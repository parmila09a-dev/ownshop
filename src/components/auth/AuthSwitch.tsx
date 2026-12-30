import Link from "next/link";
import type { ReactNode } from "react";

/** "New to OwnShop?" divider with an outlined button to the other screen. */
export function AuthSwitch({ question, href, icon, label }: { question: string; href: string; icon: ReactNode; label: string }) {
  return (
    <div className="mt-7">
      <div className="flex items-center gap-3 text-[13px] text-ink-3">
        <span className="h-px flex-1 bg-line" />
        {question}
        <span className="h-px flex-1 bg-line" />
      </div>
      <Link
        href={href}
        className="mt-4 flex h-[52px] items-center justify-center gap-2.5 rounded-xl border border-brand/40 bg-surface text-[16px] font-semibold text-brand transition-colors hover:bg-brand-soft [&_svg]:size-5"
      >
        {icon}
        {label}
      </Link>
    </div>
  );
}

export function AuthTitle({ title, sub }: { title: string; sub: string }) {
  return (
    <>
      <h1 className="text-[30px] leading-tight font-bold tracking-tight sm:text-[34px]">{title}</h1>
      <p className="mt-1.5 text-[15px] text-ink-3">{sub}</p>
    </>
  );
}

