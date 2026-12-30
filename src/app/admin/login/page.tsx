import { connection } from "next/server";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getAdmin } from "@/lib/admin";
import { AuthCard } from "../_components/AuthCard";
import { AdminLoginForm } from "./AdminLoginForm";

export const metadata = { title: "Admin login" };

export default async function AdminLoginPage() {
  await connection();
  if (await getAdmin()) redirect("/admin");
  if ((await db.adminUser.count()) === 0) redirect("/admin/setup");
  return (
    <AuthCard title="Admin login" sub="Sign in to approve payments and manage shops.">
      <AdminLoginForm />
    </AuthCard>
  );
}
