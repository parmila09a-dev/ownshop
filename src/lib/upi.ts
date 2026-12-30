/**
 * UPI deep link (NPCI "upi://pay" format). Opens GPay/PhonePe/Paytm with the
 * shop's UPI ID and the amount filled in.
 */
export function upiLink(opts: { upiId: string; name: string; amount?: number; note?: string }) {
  const p = new URLSearchParams({ pa: opts.upiId, pn: opts.name.slice(0, 40), cu: "INR" });
  if (opts.amount && opts.amount > 0) p.set("am", opts.amount.toFixed(2));
  if (opts.note) p.set("tn", opts.note.slice(0, 40));
  return `upi://pay?${p.toString()}`;
}
