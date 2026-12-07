import type { MarketSnapshot } from "@/shared/types";
import { HOURS_PER_YEAR } from "./normalize";
import { legRoundTrip, snapshotHalfSpread, type ExecCost } from "./execCost";
import type { FundingHistory } from "./fundingHistory";

export interface ScanConfig {
  holdHours: number; // expected holding period; costs are amortized over it
  minNetApr: number; // e.g. 0.10 = 10% to be called "profit"
  farmVenue?: string; // points mode: the venue being farmed
  maxPointsCostApr: number; // how much negative carry you accept on a farm pair, e.g. 0.15
  takerFee: (venue: string) => number; // fraction, e.g. 0.00045
  costs?: Map<string, ExecCost>; // `${venue}:${symbol}` -> book-walk cost at size, when books are loaded
  history?: FundingHistory;
  now?: number;
}

export interface FundingArbOpportunity {
  id: string; // `${symbol}:${shortVenue}:${longVenue}`
  symbol: string;
  shortVenue: string; // higher hourly funding: short here and receive
  longVenue: string; // lower hourly funding: long here
  shortFundingHourly: number;
  longFundingHourly: number;
  shortIntervalHours: number;
  longIntervalHours: number;
  /** Raw-rate difference a naive scanner would show (ignores intervals). Informational only. */
  naiveRawSpread: number;
  spreadHourly: number; // snapshot, interval-normalized
  realized24hHourly?: number;
  realized7dHourly?: number;
  rankHourly: number; // conservative: min(snapshot, realized 24h) when 24h history covers >= 50%
  grossApr: number;
  feeCostFrac: number; // taker fees, open + close, both legs
  execCostFrac: number; // spread + slippage, open + close, both legs
  costSource: "book" | "top-of-book" | "fees only";
  netApr: number;
  breakevenHours: number;
  basisBps: number; // short-leg price premium over long leg
  minOiUsd: number;
  nextFundingTs?: number;
  pointsEligible: boolean;
  mode: "profit" | "points" | null;
  flags: string[];
}

const DAY = 24 * 3_600_000;

/**
 * Ranks every cross-venue funding spread. Rates are compared PER HOUR, never raw:
 * a 4h venue at 0.04% and a 1h venue at 0.01% are the same rate, not a 0.03% spread.
 */
export function scanFundingArb(markets: MarketSnapshot[], cfg: ScanConfig): FundingArbOpportunity[] {
  const now = cfg.now ?? Date.now();
  const bySymbol = new Map<string, MarketSnapshot[]>();
  for (const m of markets) {
    if (!Number.isFinite(m.fundingHourly) || !Number.isFinite(m.markPx) || m.markPx <= 0) continue;
    (bySymbol.get(m.symbol) ?? bySymbol.set(m.symbol, []).get(m.symbol)!).push(m);
  }
  const realized = (hi: MarketSnapshot, lo: MarketSnapshot, windowMs: number) => {
    if (!cfg.history) return undefined;
    const a = cfg.history.avg(hi.venue, hi.symbol, windowMs, now), b = cfg.history.avg(lo.venue, lo.symbol, windowMs, now);
    if (!a || !b || Math.min(a.coverage, b.coverage) < 0.5) return undefined;
    return a.hourly - b.hourly;
  };

  const out: FundingArbOpportunity[] = [];
  for (const [symbol, ms] of bySymbol) {
    for (const hi of ms) {
      for (const lo of ms) {
        if (hi.venue === lo.venue || hi.fundingHourly <= lo.fundingHourly) continue;
        const spreadHourly = hi.fundingHourly - lo.fundingHourly;
        const r24 = realized(hi, lo, DAY), r7 = realized(hi, lo, 7 * DAY);
        const rankHourly = r24 === undefined ? spreadHourly : Math.min(spreadHourly, r24);

        const feeCostFrac = 2 * (cfg.takerFee(hi.venue) + cfg.takerFee(lo.venue));
        const ch = cfg.costs?.get(`${hi.venue}:${symbol}`), cl = cfg.costs?.get(`${lo.venue}:${symbol}`);
        let execCostFrac = 0;
        let costSource: FundingArbOpportunity["costSource"] = "fees only";
        if (ch && cl) {
          execCostFrac = legRoundTrip(ch) + legRoundTrip(cl);
          costSource = "book";
        } else {
          const hh = snapshotHalfSpread(hi.bidPx, hi.askPx), hl = snapshotHalfSpread(lo.bidPx, lo.askPx);
          if (hh !== undefined || hl !== undefined) {
            execCostFrac = 2 * (hh ?? 0) + 2 * (hl ?? 0);
            costSource = "top-of-book";
          }
        }
        const totalCost = feeCostFrac + execCostFrac;

        const flags: string[] = [];
        if (hi.marketOpen === false || lo.marketOpen === false) flags.push("market closed (off-hours)");
        if (r24 !== undefined && r24 < spreadHourly * 0.5) flags.push("snapshot spike: 24h realized is much lower");
        if ((ch && !ch.fillable) || (cl && !cl.fillable)) flags.push("thin book at this size");
        if (hi.fundingIntervalHours !== lo.fundingIntervalHours) flags.push(`mixed clocks ${hi.fundingIntervalHours}h / ${lo.fundingIntervalHours}h`);
        if (costSource !== "book") flags.push(costSource === "fees only" ? "no spread data: fees only" : "cost from top of book");

        const nexts = [hi.nextFundingTs, lo.nextFundingTs].filter((x): x is number => !!x);
        const pointsEligible = !!cfg.farmVenue && (hi.venue === cfg.farmVenue || lo.venue === cfg.farmVenue);
        const netApr = (rankHourly * cfg.holdHours - totalCost) * (HOURS_PER_YEAR / cfg.holdHours);
        const basisBps = ((hi.markPx - lo.markPx) / lo.markPx) * 1e4;
        const fillable = !flags.includes("thin book at this size") && !flags.includes("market closed (off-hours)");
        out.push({
          id: `${symbol}:${hi.venue}:${lo.venue}`,
          symbol,
          shortVenue: hi.venue,
          longVenue: lo.venue,
          shortFundingHourly: hi.fundingHourly,
          longFundingHourly: lo.fundingHourly,
          shortIntervalHours: hi.fundingIntervalHours,
          longIntervalHours: lo.fundingIntervalHours,
          naiveRawSpread: hi.fundingHourly * hi.fundingIntervalHours - lo.fundingHourly * lo.fundingIntervalHours,
          spreadHourly,
          realized24hHourly: r24,
          realized7dHourly: r7,
          rankHourly,
          grossApr: rankHourly * HOURS_PER_YEAR,
          feeCostFrac,
          execCostFrac,
          costSource,
          netApr,
          breakevenHours: rankHourly > 0 ? totalCost / rankHourly : Infinity,
          basisBps,
          minOiUsd: Math.min(hi.openInterestUsd ?? 0, lo.openInterestUsd ?? 0),
          nextFundingTs: nexts.length ? Math.min(...nexts) : undefined,
          pointsEligible,
          mode: classify({ fillable, basisBps, netApr, pointsEligible }, cfg),
          flags,
        });
      }
    }
  }
  return out.sort((a, b) => b.netApr - a.netApr);
}

export function classify(o: { fillable: boolean; basisBps: number; netApr: number; pointsEligible: boolean }, cfg: Pick<ScanConfig, "minNetApr" | "maxPointsCostApr">): FundingArbOpportunity["mode"] {
  if (!o.fillable || o.basisBps <= -15) return null;
  if (o.netApr >= cfg.minNetApr) return "profit";
  if (o.pointsEligible && o.netApr >= -cfg.maxPointsCostApr) return "points";
  return null;
}
