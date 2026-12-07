import type { MarketSnapshot } from "@/shared/types";

export interface SpreadArbOpportunity {
  id: string;
  symbol: string;
  buyVenue: string; // lowest ask
  sellVenue: string; // highest bid
  buyPx: number;
  sellPx: number;
  grossBps: number;
  feeBps: number; // taker on both legs (one-way entry)
  netBps: number;
  quoteSource: "bid/ask" | "mark";
  pointsEligible: boolean;
  mode: "profit" | "points" | null;
}

/**
 * Cross-venue price gaps from top-of-book: buy where the ask is lowest, sell where the bid is highest.
 * Venues without bid/ask fall back to mark price and are flagged; treat those rows as indicative only.
 */
export function scanSpreadArb(
  markets: MarketSnapshot[],
  cfg: { takerFee: (venue: string) => number; minNetBps: number; farmVenue?: string; maxPointsCostBps: number },
): SpreadArbOpportunity[] {
  const bySymbol = new Map<string, MarketSnapshot[]>();
  for (const m of markets) if (Number.isFinite(m.markPx) && m.markPx > 0) (bySymbol.get(m.symbol) ?? bySymbol.set(m.symbol, []).get(m.symbol)!).push(m);
  const out: SpreadArbOpportunity[] = [];
  for (const [symbol, ms] of bySymbol) {
    for (const buy of ms) {
      for (const sell of ms) {
        if (buy.venue === sell.venue) continue;
        const hasQuotes = Number.isFinite(buy.askPx) && Number.isFinite(sell.bidPx) && !!buy.askPx && !!sell.bidPx;
        const buyPx = hasQuotes ? buy.askPx! : buy.markPx;
        const sellPx = hasQuotes ? sell.bidPx! : sell.markPx;
        const grossBps = ((sellPx - buyPx) / buyPx) * 1e4;
        const feeBps = (cfg.takerFee(buy.venue) + cfg.takerFee(sell.venue)) * 1e4;
        const netBps = grossBps - feeBps;
        const pointsEligible = !!cfg.farmVenue && (buy.venue === cfg.farmVenue || sell.venue === cfg.farmVenue);
        const mode = netBps >= cfg.minNetBps ? "profit" : pointsEligible && netBps >= -cfg.maxPointsCostBps ? "points" : null;
        if (grossBps <= 0 && mode === null) continue;
        out.push({ id: `${symbol}:${buy.venue}:${sell.venue}`, symbol, buyVenue: buy.venue, sellVenue: sell.venue, buyPx, sellPx, grossBps, feeBps, netBps, quoteSource: hasQuotes ? "bid/ask" : "mark", pointsEligible, mode });
      }
    }
  }
  return out.sort((a, b) => b.netBps - a.netBps);
}
