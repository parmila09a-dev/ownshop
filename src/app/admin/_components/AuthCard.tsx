import type { ReactNode } from "react";
import { ShieldCheck } from "lucide-react";

/** Centered card used by the admin login and first-time setup screens. */
export function AuthCard({ title, sub, children }: { title: string; sub: string; children: ReactNode }) {
  return (
    <div className="pt-safe grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm">
        <div className="mb-6 flex items-center gap-2.5">
          <div className="grid size-10 place-items-center rounded-xl bg-ink text-bg">
            <ShieldCheck className="size-5" />
          </div>
          <div>
            <div className="font-display text-lg leading-tight font-semibold">OwnShop Admin</div>
            <div className="text-[12px] text-ink-3">For the OwnShop team only</div>
          </div>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-6 shadow-card">
          <h1 className="font-display text-[26px] leading-tight font-semibold tracking-tight">{title}</h1>
          <p className="mt-1 text-[13px] text-ink-3">{sub}</p>
          {children}
        </div>
      </div>
    </div>
  );
}
