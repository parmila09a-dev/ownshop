import { connection } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { setupKeyConfigured } from "@/lib/admin";
import { AuthCard } from "../_components/AuthCard";
import { SetupForm } from "./SetupForm";

export const metadata = { title: "Admin setup" };

/** One-time: create the first admin. Needs ADMIN_SETUP_KEY from .env, and only works while no admin exists. */
export default async function AdminSetupPage() {
  await connection();
  if ((await db.adminUser.count()) > 0) redirect("/admin/login");
  return (
    <AuthCard title="Create admin account" sub="One time only. This account can approve payments and manage every shop.">
      {setupKeyConfigured() ? (
        <SetupForm />
      ) : (
        <div className="mt-5 space-y-2 rounded-2xl bg-warn-soft p-4 text-[13px] text-warn">
          <p className="font-semibold">Setup key is missing</p>
          <p>
            Add a secret line to your <code className="font-mono">.env</code> file, for example:
          </p>
          <pre className="overflow-x-auto rounded-lg bg-surface p-2 font-mono text-[12px] text-ink">ADMIN_SETUP_KEY=&quot;my-long-secret-2026&quot;</pre>
          <p>Use at least 8 characters, restart OwnShop, then open this page again.</p>
        </div>
      )}
    </AuthCard>
  );
}
