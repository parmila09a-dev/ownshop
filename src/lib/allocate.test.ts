import { describe, expect, it } from "vitest";
import { allocate } from "./allocate";

const docs = (...totals: number[]) => totals.map((total, i) => ({ id: `b${i + 1}`, total, direct: 0 }));

describe("allocate (udhaar FIFO)", () => {
  it("clears the oldest bills first", () => {
    const r = allocate(0, docs(100, 200, 50), 250);
    expect(r.map((x) => [x.paid, x.status])).toEqual([
      [100, "PAID"],
      [150, "PARTIAL"],
      [0, "UNPAID"],
    ]);
  });

  it("counts payments taken on a bill towards that bill first", () => {
    const d = docs(100, 200);
    d[1].direct = 200;
    const r = allocate(0, d, 30);
    expect(r[0]).toMatchObject({ paid: 30, due: 70 });
    expect(r[1]).toMatchObject({ paid: 200, status: "PAID" });
  });

  it("uses general payments for the opening balance before bills", () => {
    const r = allocate(80, docs(100), 100);
    expect(r[0]).toMatchObject({ paid: 20, due: 80 });
  });

  it("applies an opening advance to bills", () => {
    const r = allocate(-60, docs(100), 0);
    expect(r[0]).toMatchObject({ paid: 60, due: 40 });
  });

  it("treats overpayment on one bill as an advance for later bills", () => {
    const d = docs(100, 100);
    d[0].direct = 150;
    const r = allocate(0, d, 0);
    expect(r[0]).toMatchObject({ paid: 100, status: "PAID" });
    expect(r[1]).toMatchObject({ paid: 50, status: "PARTIAL" });
  });

  it("works in paise without floating-point drift", () => {
    const r = allocate(0, docs(0.1, 0.2, 0.3), 0.6);
    expect(r.every((x) => x.status === "PAID")).toBe(true);
  });
});
