import { describe, expect, it } from "vitest";
import { BUSINESS_TYPES, expenseHeadsFor, profileFor, stripVariant, unitsFor, withVariant } from "./business";

describe("business profiles", () => {
  it("has a profile for every type", () => {
    for (const t of BUSINESS_TYPES) expect(profileFor(t).type).toBe(t);
    expect(profileFor(null).type).toBe("Other");
    expect(profileFor("Unknown").type).toBe("Other");
  });
  it("sets up clothing with sizes, pairs and 5% GST", () => {
    const c = profileFor("Clothing & footwear");
    expect(c.fields.sizeColour).toBe(true);
    expect(c.units).toContain("pair");
    expect(c.defaultTax).toBe(5);
    expect(c.categories).toContain("Footwear");
  });
  it("sets up a pharmacy with batch and expiry", () => {
    const m = profileFor("Medical / Pharmacy");
    expect(m.fields.batch && m.fields.expiry).toBe(true);
    expect(unitsFor(m.type)[0]).toBe("strip");
  });
  it("calls a restaurant's items a menu and does not count stock", () => {
    const r = profileFor("Restaurant / Café");
    expect(r.itemsLabel).toBe("Menu");
    expect(r.trackStock).toBe(false);
  });
  it("puts the shop's own units and expense heads first, without repeats", () => {
    const u = unitsFor("Hardware & paints");
    expect(u.slice(0, 2)).toEqual(["pcs", "kg"]);
    expect(new Set(u).size).toBe(u.length);
    const e = expenseHeadsFor("Restaurant / Café");
    expect(e[0]).toBe("Gas cylinder");
    expect(e.at(-1)).toBe("Other");
  });
  it("adds and removes size and colour on names", () => {
    expect(withVariant("Cotton kurti", "M", "Red")).toBe("Cotton kurti (M, Red)");
    expect(withVariant("Cotton kurti", null, "")).toBe("Cotton kurti");
    expect(stripVariant("Cotton kurti (M, Red)", "M", "Red")).toBe("Cotton kurti");
    expect(stripVariant("Plain", null, null)).toBe("Plain");
  });
});
