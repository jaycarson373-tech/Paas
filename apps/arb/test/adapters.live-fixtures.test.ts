import { afterEach, describe, expect, it, vi } from "vitest";
import { ADAPTERS, normalizeSymbol } from "../src/shared/adapters";
import { dedupeMarkets } from "../src/shared/feeds";

// Real responses captured 2026-12-07 (trimmed). Guards the unit conversions verified against live APIs.
const FIX: Record<string, unknown> = {
  "funding-rates": { code: 200, funding_rates: [
    { exchange: "hyperliquid", market_id: 2, rate: 0.0001, symbol: "SOL" },
    { exchange: "lighter", market_id: 2, rate: 0.000096, symbol: "SOL" },
  ] },
  orderBookDetails: { code: 200, order_book_details: [
    { market_id: 2, symbol: "SOL", mark_price: "61.682", last_trade_price: 61.671, open_interest: 112414.665, daily_quote_token_volume: 42007004.69, status: "active" },
    { market_id: 141, symbol: "HYUNDAI", market_type: "perp", last_trade_price: 515564, open_interest: 0, daily_quote_token_volume: 0, status: "inactive" },
    { market_id: 160, symbol: "HYUNDAIUSD", market_type: "perp", mark_price: "201.3", last_trade_price: 201.307, open_interest: 10, daily_quote_token_volume: 13391.2, status: "active" },
    { market_id: 9, symbol: "1000PEPE", market_type: "perp", mark_price: "0.0036", last_trade_price: 0.0036, open_interest: 1000000, daily_quote_token_volume: 5000000, status: "active" },
  ] },
  "markets/summary": { results: [
    { symbol: "SOL-USD-PERP", mark_price: "61.529", bid: "61.5", ask: "61.545", funding_rate: "0.000021485572", funding_interval_minutes: 480, open_interest: "2164.3", volume_24h: "19531.8" },
  ] },
  "info/markets": { status: "OK", data: [
    { name: "SOL-USD", active: true, isOffHours: false, marketStats: { markPrice: "61.49", bidPrice: "61.519", askPrice: "61.52", fundingRate: "0.000013", openInterest: "1421700.05", dailyVolume: "2113786.16", nextFundingRate: 1796612400000 } },
    { name: "NVDA-USD", active: true, isOffHours: true, marketStats: { markPrice: "180", fundingRate: "0.00001", openInterest: "1000", dailyVolume: "1000" } },
    { name: "KAIA-USD", status: "ACTIVE", active: true, marketStats: { markPrice: "0.0234342", fundingRate: "0.00001", openInterest: "1", dailyVolume: "1" } },
    { name: "AIA-USD", status: "ACTIVE", active: true, marketStats: { markPrice: "0.02807385", fundingRate: "0.00001", openInterest: "1", dailyVolume: "1" } },
    { name: "OLD-USD", status: "DELISTED", active: true, marketStats: { markPrice: "1", fundingRate: "0.001", openInterest: "1", dailyVolume: "1" } },
    { name: "RO-USD", status: "REDUCE_ONLY", active: true, marketStats: { markPrice: "1", fundingRate: "0.001", openInterest: "1", dailyVolume: "1" } },
  ] },
  premiumIndex: [
    { symbol: "BTCUSD", markPrice: "47525.4", lastFundingRate: "0", nextFundingTime: 1796688000000 },
    { symbol: "BTCUSDT", markPrice: "47525.4", lastFundingRate: "-0.00002244", nextFundingTime: 1796688000000 },
    { symbol: "BTCUSDC", markPrice: "47525.4", lastFundingRate: "0.0001", nextFundingTime: 1796688000000 },
    { symbol: "BTCUSD1", markPrice: "47525.4", lastFundingRate: "0.0001", nextFundingTime: 1796688000000 },
  ],
  fundingInfo: [{ symbol: "BTCUSDT", fundingIntervalHours: 4 }],
  "info/prices": { success: true, data: [
    { symbol: "SOL", funding: "0.0000125", mark: "59.29", mid: "59.29", open_interest: "1000", volume_24h: "2510497", timestamp: 1 },
    { symbol: "SOL-USDC", funding: "0.0005", mark: "59.22", mid: "59.22", open_interest: "10", volume_24h: "113448", timestamp: 1 },
    { symbol: "kBONK", funding: "0.00001", mark: "0.02", mid: "0.02", open_interest: "5", volume_24h: "100", timestamp: 1 },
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
  it("Lighter drops inactive markets and scales 1000x tickers", async () => {
    mockFetch();
    const ms = await ADAPTERS.lighter.fetchMarkets();
    expect(ms.map((m) => m.symbol).sort()).toEqual(["HYUNDAI", "PEPE", "SOL"]);
    expect(ms.find((m) => m.symbol === "HYUNDAI")?.markPx).toBeCloseTo(201.3); // the active HYUNDAIUSD, not the stale 515564 row
    expect(ms.find((m) => m.symbol === "PEPE")?.markPx).toBeCloseTo(0.0000036, 10);
  });
  it("Extended keeps ACTIVE only and does not read KAIA as 1000x AIA", async () => {
    mockFetch();
    const ms = await ADAPTERS.extended.fetchMarkets();
    expect(ms.find((m) => m.symbol === "KAIA")?.markPx).toBeCloseTo(0.0234342);
    expect(ms.find((m) => m.symbol === "AIA")?.markPx).toBeCloseTo(0.02807385);
    expect(ms.some((m) => m.symbol === "OLD" || m.symbol === "RO")).toBe(false);
  });
  it("Aster keeps only the USDT contract and applies its funding interval", async () => {
    mockFetch();
    const ms = await ADAPTERS.aster.fetchMarkets();
    expect(ms).toHaveLength(1);
    expect(ms[0].fundingIntervalHours).toBe(4);
    expect(ms[0].fundingHourly).toBeCloseTo(-0.00002244 / 4, 12);
  });
  it("Pacifica skips quote-suffixed pairs and scales lowercase-k tickers", async () => {
    mockFetch();
    const ms = await ADAPTERS.pacifica.fetchMarkets();
    expect(ms.map((m) => m.symbol).sort()).toEqual(["BONK", "SOL"]);
    expect(ms.find((m) => m.symbol === "SOL")?.fundingHourly).toBeCloseTo(0.0000125, 10);
    expect(ms.find((m) => m.symbol === "BONK")?.markPx).toBeCloseTo(0.00002, 10);
  });
});

describe("normalizeSymbol", () => {
  it("only lowercase k is a 1000x prefix", () => {
    expect(normalizeSymbol("kPEPE")).toEqual({ symbol: "PEPE", scale: 1000 });
    expect(normalizeSymbol("KAIA-USD")).toEqual({ symbol: "KAIA", scale: 1 });
    expect(normalizeSymbol("KSM")).toEqual({ symbol: "KSM", scale: 1 });
    expect(normalizeSymbol("1000BONK_USDC_PERP")).toEqual({ symbol: "BONK", scale: 1000 });
    expect(normalizeSymbol("BTC-USD-PERP")).toEqual({ symbol: "BTC", scale: 1 });
  });
});

describe("dedupeMarkets", () => {
  it("keeps the most liquid row per symbol", () => {
    const base = { venue: "x", markPx: 1, fundingHourly: 0, fundingIntervalHours: 1, ts: 0 };
    const out = dedupeMarkets([{ ...base, symbol: "SOL", volume24hUsd: 10 }, { ...base, symbol: "SOL", volume24hUsd: 1000, markPx: 2 }, { ...base, symbol: "BTC" }]);
    expect(out).toHaveLength(2);
    expect(out.find((m) => m.symbol === "SOL")?.markPx).toBe(2);
  });
});
