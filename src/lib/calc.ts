import { round2 } from "./money";

// Bill arithmetic shared by the billing screen (live totals) and the server
// (authoritative totals). The server always recomputes; client numbers are
// only for display.

export type LineInput = {
  quantity: number;
  rate: number; // per unit, as entered
  discount?: number; // line discount amount
  taxRate: number; // GST %
};

export type LineResult = {
  gross: number; // qty × rate
  discount: number;
  net: number; // gross − line discount (shown as the line amount)
  taxable: number; // after bill-discount share, excluding tax
  taxAmount: number;
};

export type BillResult = {
  lines: LineResult[];
  itemsTotal: number; // Σ net
  billDiscount: number;
  subtotal: number; // Σ taxable
  taxTotal: number;
  roundOff: number;
  total: number;
};

export function computeBill(
  inputs: LineInput[],
  opts: { billDiscount?: number; pricesIncludeTax?: boolean; roundOff?: boolean } = {},
): BillResult {
  const nets = inputs.map((l) => {
    const gross = round2(l.quantity * l.rate);
    const discount = round2(Math.min(Math.max(l.discount ?? 0, 0), gross));
    return { gross, discount, net: round2(gross - discount) };
  });
  const itemsTotal = round2(nets.reduce((s, l) => s + l.net, 0));
  const billDiscount = round2(Math.min(Math.max(opts.billDiscount ?? 0, 0), itemsTotal));

  // Spread the bill discount across lines by value so tax is charged on the
  // discounted amount; the last line absorbs rounding.
  let allocated = 0;
  const lines: LineResult[] = nets.map((l, i) => {
    const isLast = i === nets.length - 1;
    const share = itemsTotal > 0 ? (isLast ? round2(billDiscount - allocated) : round2((billDiscount * l.net) / itemsTotal)) : 0;
    allocated = round2(allocated + share);
    const amount = round2(l.net - share);
    const rate = inputs[i].taxRate / 100;
    let taxable: number;
    let taxAmount: number;
    if (opts.pricesIncludeTax) {
      taxable = round2(amount / (1 + rate));
      taxAmount = round2(amount - taxable);
    } else {
      taxable = amount;
      taxAmount = round2(amount * rate);
    }
    return { ...l, taxable, taxAmount };
  });

  const subtotal = round2(lines.reduce((s, l) => s + l.taxable, 0));
  const taxTotal = round2(lines.reduce((s, l) => s + l.taxAmount, 0));
  const exact = round2(subtotal + taxTotal);
  const total = opts.roundOff === false ? exact : Math.round(exact);
  return { lines, itemsTotal, billDiscount, subtotal, taxTotal, roundOff: round2(total - exact), total };
}

export function payStatus(total: number, paid: number): "PAID" | "PARTIAL" | "UNPAID" {
  if (paid >= total - 0.005) return "PAID";
  if (paid > 0.005) return "PARTIAL";
  return "UNPAID";
}
