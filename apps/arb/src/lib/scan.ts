import { z } from "zod";
import { demoFundingHistory } from "@/shared/demo";
import { loadFeeds, loadFundingHistory } from "@/shared/feeds";
import type { MarketSnapshot, VenueFeed } from "@/shared/types";
import { feeFrac, venueById, VENUES, type AdapterId } from "@/shared/venues";
import { env } from "@/env";
import { scanFundingArb, type FundingArbOpportunity, type ScanConfig } from "./fundingArb";
import { FundingHistory } from "./fundingHistory";
import { scanSpreadArb, type SpreadArbOpportunity } from "./spreadArb";

/** Server-side funding history cache, shared across requests in this server instance. */
const g = globalThis as unknown as { __paasHistory?: FundingHistory; __paasSeeded?: Map<string, number> };
export const history = (g.__paasHistory ??= new FundingHistory());
const seeded = (g.__paasSeeded ??= new Map<string, number>());

export const takerFee = (venue: string) => feeFrac(venueById(venue)?.takerFeeBps ?? 5);

const num = (d: number) => z.preprocess((v) => (v === "" || v === undefined ? d : v), z.coerce.number().finite());
export const ScanParams = z.object({
  view: z.enum(["funding", "spread"]).catch("funding"),
  size: num(10_000).pipe(z.number().min(100).max(10_000_000)).catch(10_000), // USD per leg
  hold: num(168).pipe(z.number().min(1).max(24 * 90)).catch(168), // hours
  minApr: num(0).pipe(z.number().min(-100).max(1000)).catch(0), // percent
  farm: z.string().catch("").transform((v) => (VENUES.some((x) => x.id === v) ? v : "")),
  q: z.string().catch("").transform((v) => v.trim().toUpperCase().slice(0, 20)),
  mode: z.enum(["all", "profit", "points"]).catch("all"),
});
export type ScanParams = z.infer<typeof ScanParams>;

export function parseParams(sp: Record<string, string | string[] | undefined>): ScanParams {
  const flat = Object.fromEntries(Object.entries(sp).map(([k, v]) => [k, Array.isArray(v) ? v[0] : v]));
  return ScanParams.parse(flat);
}

async function seedHistory(feeds: VenueFeed[]) {
  const hour = Math.floor(Date.now() / 3_600_000);
  const tasks: Promise<void>[] = [];
  for (const f of feeds) {
    for (const m of f.markets) {
      const key = `${f.venue}:${m.symbol}`;
      if (f.source === "demo") {
        if (seeded.get(key) !== hour) { history.seed(f.venue, m.symbol, demoFundingHistory(f.venue, m.symbol)); seeded.set(key, hour); }
      } else {
        history.record(f.venue, m.symbol, m.fundingHourly, m.ts);
      }
    }
  }
  // Live venues with a history endpoint: backfill once per hour for the most liquid symbols.
  for (const f of feeds.filter((x) => x.source === "live")) {
    const top = [...f.markets].sort((a, b) => (b.openInterestUsd ?? 0) - (a.openInterestUsd ?? 0)).slice(0, 25);
    for (const m of top) {
      const key = `${f.venue}:${m.symbol}:backfill`;
      if (seeded.get(key) === hour) continue;
      seeded.set(key, hour);
      tasks.push(loadFundingHistory(true, f.venue as AdapterId, m.symbol).then((r) => { if (r.source === "live") history.seed(f.venue, m.symbol, r.rows); }));
    }
  }
  await Promise.allSettled(tasks);
}

export interface ScanResult {
  feeds: { venue: string; source: "live" | "demo"; error?: string; count: number }[];
  source: "live" | "demo" | "mixed";
  markets: MarketSnapshot[];
  funding: FundingArbOpportunity[];
  spread: SpreadArbOpportunity[];
  config: ScanConfig;
  at: number;
}

export async function runScan(p: ScanParams): Promise<ScanResult> {
  const feeds = await loadFeeds(env.LIVE_DATA_ENABLED);
  await seedHistory(feeds);
  const markets = feeds.flatMap((f) => f.markets);
  const config: ScanConfig = { holdHours: p.hold, minNetApr: 0.1, farmVenue: p.farm || undefined, maxPointsCostApr: 0.15, takerFee, history };
  let funding = scanFundingArb(markets, config);
  let spread = scanSpreadArb(markets, { takerFee, minNetBps: 2, farmVenue: p.farm || undefined, maxPointsCostBps: 6 });
  if (p.q) { funding = funding.filter((o) => o.symbol.includes(p.q)); spread = spread.filter((o) => o.symbol.includes(p.q)); }
  funding = funding.filter((o) => o.netApr * 100 >= p.minApr || (p.farm && o.mode === "points"));
  if (p.mode !== "all") { funding = funding.filter((o) => o.mode === p.mode); spread = spread.filter((o) => o.mode === p.mode); }
  const sources = new Set(feeds.map((f) => f.source));
  return {
    feeds: feeds.map((f) => ({ venue: f.venue, source: f.source, error: f.error, count: f.markets.length })),
    source: sources.size > 1 ? "mixed" : sources.has("live") ? "live" : "demo",
    markets,
    funding,
    spread,
    config,
    at: Date.now(),
  };
}

export const FREE_ROWS = 10;
export const venueName = (id: string) => venueById(id)?.name ?? id;
