import { describe, expect, it } from "vitest";
import { loginIdProblem, normaliseLoginId, suggestLoginId } from "./loginId";

describe("Shop ID rules", () => {
  it("accepts simple usernames", () => {
    for (const ok of ["pooja", "sharma_store", "ravi.mobile", "shop-42", "abc"]) expect(loginIdProblem(ok)).toBeNull();
  });
  it("lowercases and trims", () => {
    expect(normaliseLoginId("  Pooja.Store ")).toBe("pooja.store");
    expect(loginIdProblem("Pooja.Store")).toBeNull();
  });
  it("rejects bad ones with a reason", () => {
    expect(loginIdProblem("ab")).toMatch(/at least 3/);
    expect(loginIdProblem("9876543210")).toMatch(/Start with a letter/);
    expect(loginIdProblem("pooja store")).toMatch(/Only small letters/);
    expect(loginIdProblem("pooja.")).toMatch(/End with/);
    expect(loginIdProblem("a..b")).toMatch(/two of/);
    expect(loginIdProblem("admin")).toMatch(/reserved/);
    expect(loginIdProblem("a".repeat(31))).toMatch(/at most 30/);
  });
  it("suggests from a name", () => {
    expect(suggestLoginId("Pooja Ladies Collection")).toBe("poojaladiescollection");
    expect(suggestLoginId("7 Star")).toBe("shop7star");
  });
});
