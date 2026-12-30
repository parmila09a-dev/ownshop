import { requireService } from "@/lib/plan-gate";

// Every screen here belongs to the "items" service: shops without it in their plan go to the Plan page.
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireService("items");
  return children;
}
