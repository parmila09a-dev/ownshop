import "server-only";
import { redirect } from "next/navigation";
import { requireShop, type Permission } from "./auth";
import { planState, serviceName, type ServiceKey } from "./plans";

/** For screens: the signed-in shop, or a redirect to the Plan page when the service is not in its plan. */
export async function requireService(service: ServiceKey, permission?: Permission) {
  const ctx = await requireShop(permission);
  const plan = planState(ctx.shop);
  if (!plan.usable.includes(service)) redirect(`/plan?need=${service}`);
  return { ...ctx, plan };
}

/** For server actions: throws a readable error when none of the services is usable. */
export function assertService(shop: Parameters<typeof planState>[0], ...services: ServiceKey[]) {
  const plan = planState(shop);
  if (!services.some((s) => plan.usable.includes(s))) {
    throw new Error(`${serviceName(services[0])} is not in your plan. Open Settings → Plan & services to add it.`);
  }
}

/** For server actions that return ActionState: an error result when none of the services is usable. */
export function planBlock(shop: Parameters<typeof planState>[0], ...services: ServiceKey[]) {
  const plan = planState(shop);
  if (services.some((s) => plan.usable.includes(s))) return null;
  return { error: `${serviceName(services[0])} is not in your plan. Open Settings → Plan & services to add it.` };
}
