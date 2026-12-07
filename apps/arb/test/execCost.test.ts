import { describe, expect, it } from "vitest";
import { execCost, legRoundTrip, snapshotHalfSpread, walk } from "@/lib/execCost";
import type { OrderBook } from "@/shared/types";

const book: OrderBook = {
  venue: "x", symbol: "BTC", ts: 0,
  bids: [[99, 1], [98, 2]],
  asks: [[101, 1], [102, 2]],
};

describe("walk", () => {
  it("fills inside the first level at that price", () => {
    const r = walk(book.asks, 50);
    expect(r.complete).toBe(true);
    expect(r.avgPx).toBeCloseTo(101, 10);
  });
  it("averages across levels and flags incomplete fills", () => {
    const r = walk(book.asks, 101 + 102); // all of level 1 + half a unit... of level 2
    expect(r.complete).toBe(true);
    expect(r.avgPx).toBeGreaterThan(101);
    expect(r.avgPx).toBeLessThan(102);
    expect(walk(book.asks, 1e9).complete).toBe(false);
  });
});

describe("execCost", () => {
  it("computes half spread vs mid", () => {
    const c = execCost(book, 10)!;
    expect(c.halfSpreadFrac).toBeCloseTo(1 / 100, 10);
    expect(c.buySlipFrac).toBeCloseTo(0, 10);
    expect(c.sellSlipFrac).toBeCloseTo(0, 10);
    expect(c.fillable).toBe(true);
    expect(legRoundTrip(c)).toBeCloseTo(0.02, 10);
  });
  it("adds slippage when size walks the book", () => {
    const c = execCost(book, 250)!;
    expect(c.buySlipFrac).toBeGreaterThan(0);
    expect(c.sellSlipFrac).toBeGreaterThan(0);
  });
  it("returns null on a crossed or empty book", () => {
    expect(execCost({ ...book, asks: [[98, 1]] }, 10)).toBeNull();
    expect(execCost({ ...book, bids: [] }, 10)).toBeNull();
  });
  it("snapshotHalfSpread handles missing quotes", () => {
    expect(snapshotHalfSpread(99, 101)).toBeCloseTo(0.01, 10);
    expect(snapshotHalfSpread(undefined, 101)).toBeUndefined();
    expect(snapshotHalfSpread(101, 99)).toBeUndefined();
  });
});
