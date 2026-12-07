/** One perp market on one venue. Funding is ALWAYS per hour (0.0001 = 0.01%/h); raw = fundingHourly * fundingIntervalHours. */
export interface MarketSnapshot {
  venue: string;
  symbol: string; // normalized base ticker, e.g. "BTC"
  markPx: number;
  bidPx?: number;
  askPx?: number;
  fundingHourly: number; // + = longs pay shorts
  fundingIntervalHours: number;
  nextFundingTs?: number;
  openInterestUsd?: number;
  volume24hUsd?: number;
  /** false for stock/RWA perps outside market hours. */
  marketOpen?: boolean;
  ts: number;
}

export type Level = [price: number, size: number];

export interface OrderBook {
  venue: string;
  symbol: string;
  bids: Level[]; // best first
  asks: Level[]; // best first
  ts: number;
}

export type DataSource = "live" | "demo";

export interface VenueFeed {
  venue: string;
  source: DataSource;
  markets: MarketSnapshot[];
  error?: string;
}
