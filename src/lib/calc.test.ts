import { describe, expect, it } from "vitest";
import { computeBill, payStatus } from "./calc";

describe("computeBill", () => {
  it("adds GST on top when prices exclude tax, and rounds the total", () => {
    const b = computeBill([
      { quantity: 2, rate: 50, taxRate: 5 }, // 100 + 5
      { quantity: 1, rate: 99.5, taxRate: 18 }, // 99.5 + 17.91
    ]);
    expect(b.itemsTotal).toBe(199.5);
    expect(b.subtotal).toBe(199.5);
    expect(b.taxTotal).toBe(22.91);
    expect(b.total).toBe(222); // 222.41 rounded
    expect(b.roundOff).toBe(-0.41);
  });

  it("extracts GST from inclusive prices without changing the total", () => {
    const b = computeBill([{ quantity: 1, rate: 118, taxRate: 18 }], { pricesIncludeTax: true });
    expect(b.lines[0].taxable).toBe(100);
    expect(b.lines[0].taxAmount).toBe(18);
    expect(b.total).toBe(118);
  });

  it("spreads a bill discount across lines by value so tax is on the discounted amount", () => {
    const b = computeBill(
      [
        { quantity: 1, rate: 300, taxRate: 0 },
        { quantity: 1, rate: 100, taxRate: 10 },
      ],
      { billDiscount: 40, roundOff: false },
    );
    // 30 off the first line, 10 off the second
    expect(b.lines[0].taxable).toBe(270);
    expect(b.lines[1].taxable).toBe(90);
    expect(b.lines[1].taxAmount).toBe(9);
    expect(b.total).toBe(369);
  });

  it("allocates discount rounding to the last line so shares add up exactly", () => {
    const b = computeBill(
      [
        { quantity: 1, rate: 10, taxRate: 0 },
        { quantity: 1, rate: 10, taxRate: 0 },
        { quantity: 1, rate: 10, taxRate: 0 },
      ],
      { billDiscount: 10, roundOff: false },
    );
    expect(b.subtotal).toBe(20);
    expect(b.lines.map((l) => l.taxable)).toEqual([6.67, 6.67, 6.66]);
  });

  it("applies line discounts and never lets discounts exceed the amount", () => {
    const b = computeBill([{ quantity: 3, rate: 20, discount: 100, taxRate: 0 }], { billDiscount: 50 });
    expect(b.lines[0].discount).toBe(60);
    expect(b.total).toBe(0);
  });

  it("handles fractional quantities (loose goods)", () => {
    const b = computeBill([{ quantity: 1.25, rate: 64, taxRate: 0 }], { roundOff: false });
    expect(b.total).toBe(80);
  });

  it("handles an empty bill", () => {
    expect(computeBill([]).total).toBe(0);
  });
});

describe("payStatus", () => {
  it("classifies payments", () => {
    expect(payStatus(100, 100)).toBe("PAID");
    expect(payStatus(100, 40)).toBe("PARTIAL");
    expect(payStatus(100, 0)).toBe("UNPAID");
    expect(payStatus(0, 0)).toBe("PAID");
  });
});
