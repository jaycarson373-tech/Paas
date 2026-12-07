/**
 * Deterministic demo data. Seeded by hour, so numbers move once an hour and stay stable between renders.
 * Shapes match the live adapters exactly; every screen that shows this data carries a DEMO badge.
 */
import type { MarketSnapshot, OrderBook } from "./types";
import type { AdapterId } from "./venues";

export const DEMO_VENUES: AdapterId[] = ["hyperliquid", "pacifica", "lighter", "extended", "paradex", "backpack", "aster"];

const INTERVAL: Record<string, number> = { hyperliquid: 1, pacifica: 1, lighter: 1, extended: 1, paradex: 8, backpack: 1, aster: 8 };
/** depth tier: multiplies book size, divides spread */
const DEPTH: Record<string, number> = { hyperliquid: 10, lighter: 5, aster: 4, paradex: 3, extended: 2.5, pacifica: 2, backpack: 1.5 };

export const DEMO_SYMBOLS: { symbol: string; px: number; crowd: number }[] = [
  { symbol: "BTC", px: 91250, crowd: 0.6 },
  { symbol: "ETH", px: 3120, crowd: 0.7 },
  { symbol: "SOL", px: 142.4, crowd: 0.9 },
  { symbol: "HYPE", px: 31.8, crowd: 1.6 },
  { symbol: "XRP", px: 2.07, crowd: 0.8 },
  { symbol: "DOGE", px: 0.148, crowd: 1.1 },
  { symbol: "SUI", px: 1.62, crowd: 1.2 },
  { symbol: "BNB", px: 884, crowd: 0.5 },
  { symbol: "ENA", px: 0.29, crowd: 1.8 },
  { symbol: "PUMP", px: 0.0031, crowd: 2.4 },
  { symbol: "FARTCOIN", px: 0.36, crowd: 2.8 },
  { symbol: "AAVE", px: 186, crowd: 0.9 },
  { symbol: "LINK", px: 13.6, crowd: 0.8 },
  { symbol: "ZEC", px: 412, crowd: 2.1 },
];

function hash(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
/** mulberry32 */
export function rng(seed: string) {
  let a = hash(seed);
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const gauss = (r: () => number) => Math.sqrt(-2 * Math.log(r() || 1e-9)) * Math.cos(2 * Math.PI * r());

export const hourBucket = (ts = Date.now()) => Math.floor(ts / 3_600_000);

/** Per-hour funding for venue/symbol at a given hour: a symbol-level crowding term + venue skew + noise. */
export function demoHourlyFunding(venue: string, symbol: string, crowd: number, hour: number): number {
  const base = 0.0000125 * crowd; // 0.00125%/h ~ 11% APR baseline scaled by crowding
  const regime = Math.sin((hour + (hash(symbol) % 97)) / 19) * 0.00002 * crowd; // slow common swing
  const vSkew = ((hash(venue + symbol) % 200) - 100) / 100 * 0.000018 * crowd; // persistent per-venue skew
  const noise = gauss(rng(`${venue}:${symbol}:${hour}`)) * 0.000006 * crowd;
  return base + regime + vSkew + noise;
}

export function demoMarkets(venue: string, ts = Date.now()): MarketSnapshot[] {
  const hour = hourBucket(ts);
  const interval = INTERVAL[venue] ?? 1;
  const depth = DEPTH[venue] ?? 1;
  return DEMO_SYMBOLS.filter((s) => !(venue === "backpack" && ["FARTCOIN", "ZEC", "PUMP"].includes(s.symbol))).map(({ symbol, px, crowd }) => {
    const r = rng(`${venue}:${symbol}:px:${hour}`);
    const drift = Math.sin(hour / 7 + hash(symbol)) * 0.01;
    const mark = px * (1 + drift + gauss(r) * 0.0006);
    const halfSpread = mark * (0.00008 + 0.00025 * crowd) / depth;
    // settle on the venue's cadence: the raw rate only changes at interval boundaries
    const settleHour = Math.floor(hour / interval) * interval;
    const fundingHourly = demoHourlyFunding(venue, symbol, crowd, settleHour);
    return {
      venue,
      symbol,
      markPx: mark,
      bidPx: mark - halfSpread,
      askPx: mark + halfSpread,
      fundingHourly,
      fundingIntervalHours: interval,
      nextFundingTs: (settleHour + interval) * 3_600_000,
      openInterestUsd: (px > 1000 ? 4e8 : px > 50 ? 9e7 : 2.5e7) * depth * (0.6 + r()),
      volume24hUsd: (px > 1000 ? 1.6e9 : px > 50 ? 3e8 : 8e7) * depth * (0.5 + r()),
      ts,
    };
  });
}

export function demoBook(venue: string, symbol: string, mid?: number, ts = Date.now()): OrderBook {
  const meta = DEMO_SYMBOLS.find((s) => s.symbol === symbol) ?? { px: mid ?? 100, crowd: 1 };
  const m = mid ?? demoMarkets(venue, ts).find((x) => x.symbol === symbol)?.markPx ?? meta.px;
  const depth = DEPTH[venue] ?? 1;
  const r = rng(`${venue}:${symbol}:book:${Math.floor(ts / 10_000)}`);
  const half = m * (0.00008 + 0.00025 * meta.crowd) / depth;
  const lvlUsd = 25_000 * depth * (meta.px > 1000 ? 4 : 1);
  const bids: [number, number][] = [], asks: [number, number][] = [];
  for (let i = 0; i < 20; i++) {
    const step = half * (1 + i * 0.9);
    const sz = (lvlUsd * (0.5 + r()) * (1 + i * 0.15)) / m;
    bids.push([m - step, sz]);
    asks.push([m + step, sz * (0.8 + r() * 0.4)]);
  }
  return { venue, symbol, bids, asks, ts };
}

/** 7 days of hourly funding samples on the venue's cadence (constant within each settlement window). */
export function demoFundingHistory(venue: string, symbol: string, hours = 168, now = Date.now()) {
  const crowd = DEMO_SYMBOLS.find((s) => s.symbol === symbol)?.crowd ?? 1;
  const interval = INTERVAL[venue] ?? 1;
  const h0 = hourBucket(now);
  const out: { ts: number; hourly: number }[] = [];
  for (let h = h0 - hours; h <= h0; h++) {
    const settle = Math.floor(h / interval) * interval;
    out.push({ ts: h * 3_600_000, hourly: demoHourlyFunding(venue, symbol, crowd, settle) });
  }
  return out;
}
