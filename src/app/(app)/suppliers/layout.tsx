import { requireService } from "@/lib/plan-gate";

// Every screen here belongs to the "suppliers" service: shops without it in their plan go to the Plan page.
export default async function Layout({ children }: { children: React.ReactNode }) {
  await requireService("suppliers");
  return children;
}
