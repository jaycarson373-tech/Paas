import type { Level, OrderBook } from "@/shared/types";

export interface ExecCost {
  halfSpreadFrac: number; // (ask - bid) / 2 / mid
  buySlipFrac: number; // avg buy fill vs best ask for the target notional
  sellSlipFrac: number; // best bid vs avg sell fill
  depthUsd: number; // notional on the thinner side of the visible book
  fillable: boolean; // the visible book absorbs the notional on both sides
}

/** Walk levels until `notionalUsd` is filled. */
export function walk(levels: Level[], notionalUsd: number): { avgPx: number; complete: boolean } {
  let remaining = notionalUsd, base = 0, quote = 0;
  for (const [px, sz] of levels) {
    const take = Math.min(remaining, px * sz);
    quote += take;
    base += take / px;
    remaining -= take;
    if (remaining <= 1e-9) break;
  }
  return { avgPx: base ? quote / base : NaN, complete: remaining <= 1e-9 };
}

export function execCost(book: OrderBook, notionalUsd: number): ExecCost | null {
  const bid = book.bids[0]?.[0], ask = book.asks[0]?.[0];
  if (!bid || !ask || ask <= bid) return null;
  const mid = (bid + ask) / 2;
  const b = walk(book.asks, notionalUsd), s = walk(book.bids, notionalUsd);
  const depth = (lv: Level[]) => lv.reduce((t, [p, z]) => t + p * z, 0);
  return {
    halfSpreadFrac: (ask - bid) / 2 / mid,
    buySlipFrac: Number.isFinite(b.avgPx) ? (b.avgPx - ask) / ask : 0,
    sellSlipFrac: Number.isFinite(s.avgPx) ? (bid - s.avgPx) / bid : 0,
    depthUsd: Math.min(depth(book.asks), depth(book.bids)),
    fillable: b.complete && s.complete,
  };
}

/** Round-trip cost of one leg (open + close), as a fraction of notional: cross half-spread twice plus slippage both ways. */
export const legRoundTrip = (c: ExecCost) => 2 * c.halfSpreadFrac + c.buySlipFrac + c.sellSlipFrac;

/** Snapshot-only estimate when no book is loaded: half-spread from top-of-book bid/ask. */
export function snapshotHalfSpread(bidPx?: number, askPx?: number): number | undefined {
  if (!bidPx || !askPx || !Number.isFinite(bidPx) || !Number.isFinite(askPx) || askPx <= bidPx) return undefined;
  return (askPx - bidPx) / 2 / ((askPx + bidPx) / 2);
}
