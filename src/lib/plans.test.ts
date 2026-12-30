import { describe, expect, it } from "vitest";
import { planState, quote, serviceForPath } from "./plans";

const now = new Date("2026-10-24T10:00:00Z");
const days = (n: number) => new Date(now.getTime() + n * 86400000);

describe("quote", () => {
  it("one service has no bundle discount", () => {
    expect(quote(["bills"], 1)).toMatchObject({ list: 149, pct: 0, monthly: 149, total: 149 });
  });
  it("more services are cheaper together", () => {
    const q = quote(["bills", "items"], 3);
    expect(q.pct).toBe(10);
    expect(q.monthly).toBe(Math.round(248 * 0.9));
    expect(q.total).toBe(q.monthly * 3);
    expect(quote(["bills", "items", "udhaar", "expenses"], 1).pct).toBe(20);
  });
  it("ignores unknown keys", () => {
    expect(quote(["bills", "nope"], 1).list).toBe(149);
  });
});

describe("planState", () => {
  const base = { services: ["bills", "udhaar"], paidServices: [] as string[], paidUntil: null as Date | null };
  it("trial: every chosen service works", () => {
    const p = planState({ ...base, trialEndsAt: days(5) }, now);
    expect(p.status).toBe("trial");
    expect(p.usable).toEqual(["bills", "udhaar"]);
    expect(p.daysLeft).toBe(5);
  });
  it("expired: nothing works", () => {
    const p = planState({ ...base, trialEndsAt: days(-1) }, now);
    expect(p.status).toBe("expired");
    expect(p.usable).toEqual([]);
  });
  it("paid: only chosen and paid services work", () => {
    const p = planState({ ...base, paidServices: ["bills"], paidUntil: days(30), trialEndsAt: days(-1) }, now);
    expect(p.status).toBe("active");
    expect(p.usable).toEqual(["bills"]);
  });
  it("paid plan ended: locked again", () => {
    const p = planState({ ...base, paidServices: ["bills"], paidUntil: days(-2), trialEndsAt: days(-40) }, now);
    expect(p.status).toBe("expired");
  });
});

describe("serviceForPath", () => {
  it("maps screens to services", () => {
    expect(serviceForPath("/sales/new")).toBe("bills");
    expect(serviceForPath("/purchases")).toBe("items");
    expect(serviceForPath("/customers/x")).toBe("udhaar");
    expect(serviceForPath("/dashboard")).toBeNull();
  });
});

describe("suspended", () => {
  it("blocks everything even when paid", () => {
    const p = planState({ services: ["bills"], paidServices: ["bills"], paidUntil: days(30), trialEndsAt: days(5), suspendedAt: now }, now);
    expect(p.status).toBe("suspended");
    expect(p.usable).toEqual([]);
  });
});
