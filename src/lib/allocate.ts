import { round2 } from "./money";
import { payStatus } from "./calc";

// Pure allocation used by ledger.ts (see the explanation there).

export type Doc = { id: string; total: number; direct: number };

export function allocate(opening: number, docs: Doc[], pool: number) {
  // Overpayment on a bill (e.g. customer paid extra at the counter) is an advance.
  const overflow = docs.reduce((s, d) => s + Math.max(0, d.direct - d.total), 0);
  let left = pool + overflow + (opening < 0 ? -opening : 0);
  if (opening > 0) left -= Math.min(left, opening);
  return docs.map((d) => {
    let paid = Math.min(d.total, d.direct);
    const extra = Math.max(0, Math.min(d.total - paid, left));
    paid = round2(paid + extra);
    left = round2(left - extra);
    return { id: d.id, paid, due: round2(d.total - paid), status: payStatus(d.total, paid) };
  });
}
