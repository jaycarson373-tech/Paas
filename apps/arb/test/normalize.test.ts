import { describe, expect, it } from "vitest";
import { aprToHourly, fromHourly, hourlyToApr, HOURS_PER_YEAR, naiveRawSpread, toHourly } from "@/lib/normalize";

describe("toHourly", () => {
  it("divides the raw settlement rate by the interval", () => {
    expect(toHourly(0.0008, 8)).toBeCloseTo(0.0001, 12);
    expect(toHourly(0.0004, 4)).toBeCloseTo(0.0001, 12);
    expect(toHourly(0.0001, 1)).toBe(0.0001);
  });
  it("round-trips with fromHourly", () => {
    expect(fromHourly(toHourly(-0.00037, 8), 8)).toBeCloseTo(-0.00037, 15);
  });
  it("rejects nonsense intervals instead of returning Infinity", () => {
    expect(() => toHourly(0.0001, 0)).toThrow();
    expect(() => toHourly(0.0001, -1)).toThrow();
  });
  it("passes NaN through", () => {
    expect(toHourly(NaN, 1)).toBeNaN();
  });
});

describe("APR", () => {
  it("annualizes hourly rates with 8760 hours", () => {
    expect(HOURS_PER_YEAR).toBe(8760);
    expect(hourlyToApr(0.0000125)).toBeCloseTo(0.1095, 4); // the common 0.01%/8h baseline is ~10.95% APR
    expect(aprToHourly(hourlyToApr(0.00002))).toBeCloseTo(0.00002, 15);
  });
});

describe("why raw comparison is wrong", () => {
  it("a 0.06%/8h venue vs a 0.01%/1h venue: raw says +0.05%, per hour the 8h venue pays LESS", () => {
    const eight = { raw: 0.0006, interval: 8 }, one = { raw: 0.0001, interval: 1 };
    expect(naiveRawSpread(eight, one)).toBeCloseTo(0.0005, 12); // what a raw scanner ranks
    expect(toHourly(eight.raw, eight.interval) - toHourly(one.raw, one.interval)).toBeCloseTo(-0.000025, 12);
  });
});
