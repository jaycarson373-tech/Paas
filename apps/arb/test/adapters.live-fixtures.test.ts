import { afterEach, describe, expect, it, vi } from "vitest";
import { ADAPTERS } from "../src/shared/adapters";

// Real responses captured 2026-12-07 (trimmed). Guards the unit conversions verified against live APIs.
const FIX: Record<string, unknown> = {
  "funding-rates": { code: 200, funding_rates: [
    { exchange: "hyperliquid", market_id: 2, rate: 0.0001, symbol: "SOL" },
    { exchange: "lighter", market_id: 2, rate: 0.000096, symbol: "SOL" },
  ] },
  orderBookDetails: { code: 200, order_book_details: [
    { market_id: 2, symbol: "SOL", mark_price: "61.682", last_trade_price: 61.671, open_interest: 112414.665, daily_quote_token_volume: 42007004.69, status: "active" },
  ] },
  "markets/summary": { results: [
    { symbol: "SOL-USD-PERP", mark_price: "61.529", bid: "61.5", ask: "61.545", funding_rate: "0.000021485572", funding_interval_minutes: 480, open_interest: "2164.3", volume_24h: "19531.8" },
  ] },
  "info/markets": { status: "OK", data: [
    { name: "SOL-USD", active: true, isOffHours: false, marketStats: { markPrice: "61.49", bidPrice: "61.519", askPrice: "61.52", fundingRate: "0.000013", openInterest: "1421700.05", dailyVolume: "2113786.16", nextFundingRate: 1796612400000 } },
    { name: "NVDA-USD", active: true, isOffHours: true, marketStats: { markPrice: "180", fundingRate: "0.00001", openInterest: "1000", dailyVolume: "1000" } },
  ] },
};

function mockFetch() {
  vi.stubGlobal("fetch", vi.fn(async (url: string) => {
    const key = Object.keys(FIX).find((k) => String(url).includes(k));
    if (!key) throw new Error(`no fixture for ${url}`);
    return new Response(JSON.stringify(FIX[key]), { status: 200, headers: { "content-type": "application/json" } });
  }));
}
afterEach(() => vi.unstubAllGlobals());

describe("live-verified adapter conversions", () => {
  it("Lighter /funding-rates is 8h-normalized: divides by 8 to get hourly", async () => {
    mockFetch();
    const [sol] = await ADAPTERS.lighter.fetchMarkets();
    expect(sol.fundingHourly).toBeCloseTo(0.000012, 9); // same order as Hyperliquid's 0.0000125/h
    expect(sol.markPx).toBeCloseTo(61.682);
  });
  it("Paradex uses the per-market funding interval", async () => {
    mockFetch();
    const [sol] = await ADAPTERS.paradex.fetchMarkets();
    expect(sol.fundingIntervalHours).toBe(8);
    expect(sol.fundingHourly).toBeCloseTo(0.000021485572 / 8, 12);
  });
  it("Extended marks off-hours markets closed", async () => {
    mockFetch();
    const ms = await ADAPTERS.extended.fetchMarkets();
    expect(ms.find((m) => m.symbol === "SOL")?.marketOpen).not.toBe(false);
    expect(ms.find((m) => m.symbol === "NVDA")?.marketOpen).toBe(false);
  });
});
