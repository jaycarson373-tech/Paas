/**
 * Inventory-aware two-sided quoting and a paper simulator. Pure functions: run on server or client.
 * The simulator is a model, not a backtest: prices follow a random walk from the starting book's mid, the book keeps
 * its starting shape, and fills come from (a) price trading through a quote and (b) random taker flow whose odds
 * fall off with distance from mid. Use it to compare settings, not to predict PnL.
 */
import type { OrderBook } from "@/shared/types";
import { rng } from "@/shared/demo";

export interface MMParams {
  halfSpreadBps: number; // quote distance from fair value
  inventorySkewBps: number; // fair-value shift at 100% of max inventory
  quoteSizeUsd: number;
  maxInventoryUsd: number;
}

export interface Quotes { bidPx: number; askPx: number; bidSize: number; askSize: number; fairPx: number }

/** Long inventory shifts quotes down (sell more eagerly). Never quotes through the touch (post-only). */
export function computeQuotes(book: OrderBook, inventoryBase: number, p: MMParams): Quotes | null {
  const bestBid = book.bids[0]?.[0], bestAsk = book.asks[0]?.[0];
  if (!bestBid || !bestAsk || bestAsk <= bestBid) return null;
  const mid = (bestBid + bestAsk) / 2;
  const maxInvBase = p.maxInventoryUsd / mid;
  const invRatio = maxInvBase > 0 ? Math.max(-1, Math.min(1, inventoryBase / maxInvBase)) : 0;
  const fair = mid * (1 - (invRatio * p.inventorySkewBps) / 1e4);
  const bidPx = Math.min(fair * (1 - p.halfSpreadBps / 1e4), bestAsk * (1 - 1e-6));
  const askPx = Math.max(fair * (1 + p.halfSpreadBps / 1e4), bestBid * (1 + 1e-6));
  const size = p.quoteSizeUsd / mid;
  return { bidPx, askPx, bidSize: inventoryBase >= maxInvBase ? 0 : size, askSize: inventoryBase <= -maxInvBase ? 0 : size, fairPx: fair };
}

/** A resting quote fills if the next book trades through it. */
export function tradeThroughFills(q: Quotes, next: OrderBook): { side: "buy" | "sell"; px: number; size: number }[] {
  const out: { side: "buy" | "sell"; px: number; size: number }[] = [];
  const nextAsk = next.asks[0]?.[0], nextBid = next.bids[0]?.[0];
  if (q.bidSize > 0 && nextAsk !== undefined && nextAsk <= q.bidPx) out.push({ side: "buy", px: q.bidPx, size: q.bidSize });
  if (q.askSize > 0 && nextBid !== undefined && nextBid >= q.askPx) out.push({ side: "sell", px: q.askPx, size: q.askSize });
  return out;
}

export interface SimOptions {
  steps: number; // e.g. 2880 = 24h of 30s steps
  stepSec: number;
  dailyVolPct: number; // e.g. 3 = 3% daily volatility
  makerFeeBps: number; // negative = rebate
  flowPerStep: number; // expected taker hits per step at the touch
  flowDecayPerBp: number; // fill odds fall by e^(-k * bps from mid)
  killLossUsd: number; // stop quoting if PnL falls below -this
  seed: string;
}

export interface SimResult {
  volumeUsd: number;
  fills: number;
  feesUsd: number; // positive = paid, negative = rebate earned
  pnlUsd: number; // spread capture - fees + inventory mark-to-market
  costPerMillionUsd: number; // -pnl per $1M volume; negative = you earned
  maxAbsInventoryUsd: number;
  endInventoryUsd: number;
  killedAtStep?: number;
  pnlSeries: { ts: number; v: number }[];
  invSeries: { ts: number; v: number }[];
}

export function simulate(book0: OrderBook, p: MMParams, o: SimOptions): SimResult {
  const r = rng(o.seed);
  const gauss = () => Math.sqrt(-2 * Math.log(r() || 1e-12)) * Math.cos(2 * Math.PI * r());
  const bid0 = book0.bids[0]?.[0], ask0 = book0.asks[0]?.[0];
  if (!bid0 || !ask0) throw new Error("book has no top of book");
  const mid0 = (bid0 + ask0) / 2;
  const rel = (lv: [number, number][]) => lv.map(([px, sz]) => [px / mid0, sz] as [number, number]);
  const relBids = rel(book0.bids), relAsks = rel(book0.asks);
  const bookAt = (mid: number): OrderBook => ({ ...book0, bids: relBids.map(([k, s]) => [k * mid, s]), asks: relAsks.map(([k, s]) => [k * mid, s]) });

  const sigma = (o.dailyVolPct / 100) * Math.sqrt(o.stepSec / 86_400);
  let mid = mid0, inv = 0, cash = 0, fees = 0, vol = 0, fills = 0, maxInv = 0;
  let killedAtStep: number | undefined;
  const pnlSeries: SimResult["pnlSeries"] = [], invSeries: SimResult["invSeries"] = [];
  const every = Math.max(1, Math.floor(o.steps / 240));
  let book = bookAt(mid);

  for (let t = 0; t < o.steps; t++) {
    const pnlNow = cash + inv * mid;
    if (killedAtStep === undefined && pnlNow < -o.killLossUsd) killedAtStep = t;
    const q = killedAtStep === undefined ? computeQuotes(book, inv, p) : null;
    mid = mid * Math.exp(sigma * gauss());
    const next = bookAt(mid);
    if (q) {
      const got = tradeThroughFills(q, next);
      // random taker flow at our price, decaying with distance from the new mid
      const distBid = ((mid - q.bidPx) / mid) * 1e4, distAsk = ((q.askPx - mid) / mid) * 1e4;
      if (!got.some((f) => f.side === "buy") && q.bidSize > 0 && distBid > 0 && r() < o.flowPerStep * Math.exp(-o.flowDecayPerBp * distBid)) got.push({ side: "buy", px: q.bidPx, size: q.bidSize });
      if (!got.some((f) => f.side === "sell") && q.askSize > 0 && distAsk > 0 && r() < o.flowPerStep * Math.exp(-o.flowDecayPerBp * distAsk)) got.push({ side: "sell", px: q.askPx, size: q.askSize });
      for (const f of got) {
        const notional = f.px * f.size;
        const fee = notional * (o.makerFeeBps / 1e4);
        cash += f.side === "buy" ? -notional - fee : notional - fee;
        inv += f.side === "buy" ? f.size : -f.size;
        fees += fee;
        vol += notional;
        fills++;
      }
    }
    book = next;
    maxInv = Math.max(maxInv, Math.abs(inv * mid));
    if (t % every === 0) {
      const ts = t * o.stepSec * 1000;
      pnlSeries.push({ ts, v: cash + inv * mid });
      invSeries.push({ ts, v: inv * mid });
    }
  }
  const pnl = cash + inv * mid;
  return { volumeUsd: vol, fills, feesUsd: fees, pnlUsd: pnl, costPerMillionUsd: vol > 0 ? (-pnl / vol) * 1e6 : NaN, maxAbsInventoryUsd: maxInv, endInventoryUsd: inv * mid, killedAtStep, pnlSeries, invSeries };
}

/**
 * Fee-and-friction estimate of farming $1M of volume on a venue (no simulation):
 * maker share pays maker fee + adverse selection; taker share pays taker fee + half the spread.
 */
export function costPerMillion(v: { makerFeeBps: number; takerFeeBps: number }, a: { makerShare: number; adverseBps: number; halfSpreadBps: number }) {
  const makerBps = v.makerFeeBps + a.adverseBps;
  const takerBps = v.takerFeeBps + a.halfSpreadBps;
  const blended = a.makerShare * makerBps + (1 - a.makerShare) * takerBps;
  return { makerBps, takerBps, blendedBps: blended, usd: blended * 100 };
}
