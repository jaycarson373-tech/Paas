import { describe, expect, it } from "vitest";
import { scanFundingArb, type ScanConfig } from "@/lib/fundingArb";
import { FundingHistory } from "@/lib/fundingHistory";
import { toHourly } from "@/lib/normalize";
import { positionCalc } from "@/lib/position";
import { scanSpreadArb } from "@/lib/spreadArb";
import type { MarketSnapshot } from "@/shared/types";

const m = (venue: string, raw: number, interval: number, extra: Partial<MarketSnapshot> = {}): MarketSnapshot => ({
  venue, symbol: "ETH", markPx: 3000, fundingHourly: toHourly(raw, interval), fundingIntervalHours: interval, ts: 0, ...extra,
});
const cfg: ScanConfig = { holdHours: 168, minNetApr: 0.1, maxPointsCostApr: 0.15, takerFee: () => 0.0005 };

describe("scanFundingArb", () => {
  it("ranks on per-hour spread, not raw rates", () => {
    // raw: A(8h) 0.06% looks far above B(1h) 0.01%. Per hour, B is higher, so we short B and long A.
    const [top] = scanFundingArb([m("A", 0.0006, 8), m("B", 0.0001, 1)], cfg);
    expect(top.shortVenue).toBe("B");
    expect(top.longVenue).toBe("A");
    expect(top.spreadHourly).toBeCloseTo(0.000025, 12);
    expect(top.naiveRawSpread).toBeLessThan(0); // the raw view would have pointed the other way
    expect(top.flags).toContain("mixed clocks 1h / 8h");
  });

  it("computes fees, net APR and breakeven consistently", () => {
    const [o] = scanFundingArb([m("A", 0.0002, 1), m("B", 0, 1)], cfg);
    expect(o.feeCostFrac).toBeCloseTo(2 * (0.0005 + 0.0005), 12); // 20 bp round trip
    expect(o.grossApr).toBeCloseTo(0.0002 * 8760, 9);
    expect(o.netApr).toBeCloseTo((0.0002 * 168 - 0.002) * (8760 / 168), 9);
    expect(o.breakevenHours).toBeCloseTo(0.002 / 0.0002, 9); // 10h
    expect(o.mode).toBe("profit");
  });

  it("uses top-of-book spread when available", () => {
    const [o] = scanFundingArb([m("A", 0.0002, 1, { bidPx: 2999, askPx: 3001 }), m("B", 0, 1, { bidPx: 2998.5, askPx: 3001.5 })], cfg);
    expect(o.costSource).toBe("top-of-book");
    expect(o.execCostFrac).toBeCloseTo(2 * (1 / 3000) + 2 * (1.5 / 3000), 12);
  });

  it("ranks conservatively on realized 24h when the snapshot spikes", () => {
    const h = new FundingHistory();
    const now = 10 * 24 * 3_600_000;
    for (let t = now - 30 * 3_600_000; t <= now; t += 3_600_000) { h.record("A", "ETH", 0.00005, t); h.record("B", "ETH", 0, t); }
    const [o] = scanFundingArb([m("A", 0.0004, 1), m("B", 0, 1)], { ...cfg, history: h, now });
    expect(o.realized24hHourly).toBeCloseTo(0.00005, 12);
    expect(o.rankHourly).toBeCloseTo(0.00005, 12);
    expect(o.flags.some((f) => f.startsWith("snapshot spike"))).toBe(true);
  });

  it("points mode keeps a mildly negative pair that touches the farm venue", () => {
    const [o] = scanFundingArb([m("FARM", 0.00001, 1), m("B", 0, 1)], { ...cfg, farmVenue: "FARM" });
    expect(o.netApr).toBeLessThan(0);
    expect(o.pointsEligible).toBe(true);
    expect(o.mode).toBe("points");
  });

  it("skips same-venue and non-finite markets", () => {
    expect(scanFundingArb([m("A", 0.001, 1), m("A", 0, 1)], cfg)).toHaveLength(0);
    expect(scanFundingArb([m("A", NaN, 1), m("B", 0, 1)], cfg)).toHaveLength(0);
  });
});

describe("FundingHistory", () => {
  it("time-weights and reports coverage", () => {
    const h = new FundingHistory();
    const H = 3_600_000, now = 100 * H;
    h.record("A", "X", 0.0001, now - 12 * H);
    h.record("A", "X", 0.0003, now - 6 * H);
    const a = h.avg("A", "X", 24 * H, now)!;
    expect(a.coverage).toBeCloseTo(0.5, 9);
    expect(a.hourly).toBeCloseTo(0.0002, 12);
  });
});

describe("scanSpreadArb", () => {
  it("nets taker fees off the gross gap", () => {
    const [o] = scanSpreadArb(
      [m("A", 0, 1, { bidPx: 2999, askPx: 3000 }), m("B", 0, 1, { bidPx: 3003, askPx: 3004 })],
      { takerFee: () => 0.0004, minNetBps: 1, maxPointsCostBps: 5 },
    );
    expect(o.buyVenue).toBe("A");
    expect(o.grossBps).toBeCloseTo(10, 6);
    expect(o.netBps).toBeCloseTo(2, 6);
    expect(o.mode).toBe("profit");
  });
});

describe("positionCalc", () => {
  it("splits capital across both legs and annualizes on capital", () => {
    const r = positionCalc({ notionalUsd: 10_000, leverage: 5, holdHours: 168, spreadHourly: 0.00002, roundTripCostFrac: 0.002 });
    expect(r.capitalUsd).toBe(4000);
    expect(r.fundingUsd).toBeCloseTo(33.6, 9);
    expect(r.costUsd).toBeCloseTo(20, 9);
    expect(r.netUsd).toBeCloseTo(13.6, 9);
    expect(r.breakevenHours).toBeCloseTo(100, 9);
    expect(r.adverseMoveToLiqFrac).toBeCloseTo(0.2, 9);
  });
});
