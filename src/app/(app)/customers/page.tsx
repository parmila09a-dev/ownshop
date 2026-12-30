import { redirect } from "next/navigation";

// Customers and udhaar are one screen now.
export default async function CustomersPage({ searchParams }: PageProps<"/customers">) {
  const sp = await searchParams;
  const q = typeof sp.q === "string" && sp.q ? `?show=all&q=${encodeURIComponent(sp.q)}` : "";
  redirect(`/udhaar${q}`);
}
