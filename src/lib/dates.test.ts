import { describe, expect, it } from "vitest";
import { addDays, dayKey, dayStart, eachDay, resolveRange } from "./dates";

const IST = "Asia/Kolkata";

describe("shop-timezone days", () => {
  it("finds the local day of an instant", () => {
    // 20:00 UTC is already the next day in India (+05:30)
    expect(dayKey(new Date("2026-09-29T20:00:00Z"), IST)).toBe("2026-09-30");
    expect(dayKey(new Date("2026-09-29T18:00:00Z"), IST)).toBe("2026-09-29");
  });

  it("returns the UTC instant of local midnight", () => {
    expect(dayStart("2026-09-30", IST).toISOString()).toBe("2026-09-29T18:30:00.000Z");
    expect(dayStart("2026-09-30", "UTC").toISOString()).toBe("2026-09-30T00:00:00.000Z");
  });

  it("handles DST zones", () => {
    // New York switches to EDT (−4) on 2026-03-08
    expect(dayStart("2026-03-09", "America/New_York").toISOString()).toBe("2026-03-09T04:00:00.000Z");
    expect(dayStart("2026-03-07", "America/New_York").toISOString()).toBe("2026-03-07T05:00:00.000Z");
  });

  it("does calendar arithmetic across month ends", () => {
    expect(addDays("2026-02-28", 1)).toBe("2026-03-01");
    expect(eachDay("2026-09-29", "2026-10-02")).toEqual(["2026-09-29", "2026-09-30", "2026-10-01", "2026-10-02"]);
  });

  it("resolves custom ranges as [from, to) and swaps reversed input", () => {
    const r = resolveRange(IST, "custom", { from: "2026-09-10", to: "2026-09-01" });
    expect(r.fromKey).toBe("2026-09-01");
    expect(r.toKey).toBe("2026-09-10");
    expect(r.to.getTime() - r.from.getTime()).toBe(10 * 86400000);
  });

  it("falls back to the default for unknown range keys", () => {
    expect(resolveRange(IST, "bogus", undefined, "7d").key).toBe("7d");
  });
});
