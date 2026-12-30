import { describe, expect, it } from "vitest";
import { amountInWords } from "./words";

describe("amountInWords", () => {
  it("uses the Indian numbering system", () => {
    expect(amountInWords(125050)).toBe("One Lakh Twenty Five Thousand Fifty Rupees Only");
    expect(amountInWords(10000000)).toBe("One Crore Rupees Only");
    expect(amountInWords(999)).toBe("Nine Hundred Ninety Nine Rupees Only");
  });

  it("includes paise", () => {
    expect(amountInWords(12.5)).toBe("Twelve Rupees and Fifty Paise Only");
  });

  it("handles zero", () => {
    expect(amountInWords(0)).toBe("Zero Rupees Only");
  });
});
