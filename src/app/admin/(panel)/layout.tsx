import { LogOut, ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { requireAdmin } from "@/lib/admin";
import { adminLogout } from "@/actions/admin";
import { AdminNav } from "../_components/AdminNav";

/** Admin shell: dark sidebar on desktop, dark top bar with tabs on phones. Every page is behind requireAdmin(). */
export default async function AdminPanelLayout({ children }: { children: React.ReactNode }) {
  const admin = await requireAdmin();
  const pending = await db.planRequest.count({ where: { status: "PENDING" } });
  const logout = (
    <form action={adminLogout}>
      <button suppressHydrationWarning type="submit" className="flex items-center gap-1.5 rounded-lg px-2 py-1.5 text-[13px] font-medium text-bg/75 hover:text-bg">
        <LogOut className="size-4" /> Log out
      </button>
    </form>
  );
  return (
    <div className="lg:grid lg:min-h-dvh lg:grid-cols-[240px_1fr]">
      <aside className="sticky top-0 hidden h-dvh flex-col bg-ink p-4 text-bg lg:flex">
        <div className="mb-6 flex items-center gap-2.5 px-2">
          <div className="grid size-9 place-items-center rounded-xl bg-bg/12">
            <ShieldCheck className="size-5" />
          </div>
          <div className="font-display text-[17px] leading-tight font-semibold">OwnShop Admin</div>
        </div>
        <AdminNav pending={pending} variant="side" />
        <div className="mt-auto border-t border-bg/12 px-2 pt-4">
          <div className="truncate text-[13px] font-medium">{admin.name}</div>
          <div className="mb-2 truncate text-[12px] text-bg/60">{admin.email}</div>
          {logout}
        </div>
      </aside>

      <header className="pt-safe sticky top-0 z-30 bg-ink text-bg lg:hidden">
        <div className="flex items-center gap-2 px-4 pt-3 pb-2">
          <ShieldCheck className="size-5" />
          <span className="font-display flex-1 text-[17px] font-semibold">OwnShop Admin</span>
          {logout}
        </div>
        <AdminNav pending={pending} variant="tabs" />
      </header>

      <main className="min-w-0 px-4 py-5 lg:px-8 lg:py-8">{children}</main>
    </div>
  );
}
