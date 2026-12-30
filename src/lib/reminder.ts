import { formatMoney } from "./money";

/** WhatsApp text asking a customer to clear their udhaar, with their pay page link. */
export function reminderMessage(opts: { name: string; shop: string; balance: number; payUrl?: string | null }) {
  const lines = [
    `Hello ${opts.name}, this is a reminder from ${opts.shop}.`,
    `Your pending balance is ${formatMoney(opts.balance)}.`,
  ];
  if (opts.payUrl) lines.push(`See your bills and pay by UPI here: ${opts.payUrl}`);
  lines.push("Thank you!");
  return lines.join("\n");
}
