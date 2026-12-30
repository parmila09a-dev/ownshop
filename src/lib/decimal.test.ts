import { describe, expect, it } from "vitest";
import { decimalText, isDecimalDraft, parseDecimal } from "./decimal";

describe("isDecimalDraft", () => {
  it("accepts numbers being typed", () => {
    for (const t of ["", "1", "1.", ".5", "0.25", "2.125", "10"]) expect(isDecimalDraft(t)).toBe(true);
  });
  it("rejects letters, signs and too many decimals", () => {
    for (const t of ["abc", "1.2345", "-1", "1..2", "1,5"]) expect(isDecimalDraft(t)).toBe(false);
  });
  it("respects the decimal places limit", () => {
    expect(isDecimalDraft("9.99", 2)).toBe(true);
    expect(isDecimalDraft("9.999", 2)).toBe(false);
  });
});

describe("parseDecimal", () => {
  it("parses finished entries", () => {
    expect(parseDecimal("1.")).toBe(1);
    expect(parseDecimal(".5")).toBe(0.5);
    expect(parseDecimal("0.25")).toBe(0.25);
    expect(parseDecimal("2.125")).toBe(2.125);
  });
  it("returns null for empty input", () => {
    expect(parseDecimal("")).toBeNull();
    expect(parseDecimal(".")).toBeNull();
  });
});

describe("decimalText", () => {
  it("prints numbers without float noise", () => {
    expect(decimalText(1.5)).toBe("1.5");
    expect(decimalText(0.1 + 0.2)).toBe("0.3");
    expect(decimalText(null)).toBe("");
  });
});
