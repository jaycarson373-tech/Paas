/**
 * Server-side feed loader. With live=false (the default, LIVE_DATA_ENABLED unset) it never touches the network.
 * With live=true each venue is fetched independently; any failure falls back to demo data for that venue only.
 */
import { ADAPTERS } from "./adapters";
import { DEMO_VENUES, demoBook, demoFundingHistory, demoMarkets } from "./demo";
import type { OrderBook, VenueFeed } from "./types";
import type { AdapterId } from "./venues";

const TTL_MS = 30_000;
const cache = new Map<string, { at: number; value: unknown }>();
async function memo<T>(key: string, ttl: number, fn: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < ttl) return hit.value as T;
  const value = await fn();
  cache.set(key, { at: Date.now(), value });
  return value;
}

export async function loadFeeds(live: boolean, venues: AdapterId[] = DEMO_VENUES): Promise<VenueFeed[]> {
  return Promise.all(
    venues.map(async (venue): Promise<VenueFeed> => {
      if (!live) return { venue, source: "demo", markets: demoMarkets(venue) };
      try {
        const markets = await memo(`m:${venue}`, TTL_MS, () => ADAPTERS[venue].fetchMarkets());
        const clean = markets.filter((m) => Number.isFinite(m.markPx) && Number.isFinite(m.fundingHourly));
        if (!clean.length) throw new Error("no usable markets returned");
        return { venue, source: "live", markets: clean };
      } catch (e) {
        return { venue, source: "demo", markets: demoMarkets(venue), error: e instanceof Error ? e.message : String(e) };
      }
    }),
  );
}

export async function loadBook(live: boolean, venue: AdapterId, symbol: string, mid?: number): Promise<{ book: OrderBook; source: "live" | "demo"; error?: string }> {
  const fetchBook = ADAPTERS[venue].fetchBook;
  if (!live || !fetchBook) return { book: demoBook(venue, symbol, mid), source: "demo" };
  try {
    const book = await memo(`b:${venue}:${symbol}`, 5_000, () => fetchBook(symbol));
    if (!book.bids.length || !book.asks.length) throw new Error("empty book");
    return { book, source: "live" };
  } catch (e) {
    return { book: demoBook(venue, symbol, mid), source: "demo", error: e instanceof Error ? e.message : String(e) };
  }
}

/** Realized funding samples, cached server-side for 10 minutes per venue/symbol. */
export async function loadFundingHistory(live: boolean, venue: AdapterId, symbol: string, hours = 168) {
  const fetchHist = ADAPTERS[venue].fetchFundingHistory;
  if (!live || !fetchHist) return { rows: demoFundingHistory(venue, symbol, hours), source: "demo" as const };
  try {
    const rows = await memo(`h:${venue}:${symbol}:${hours}`, 600_000, () => fetchHist(symbol, hours));
    if (!rows.length) throw new Error("no history");
    return { rows, source: "live" as const };
  } catch (e) {
    return { rows: demoFundingHistory(venue, symbol, hours), source: "demo" as const, error: e instanceof Error ? e.message : String(e) };
  }
}
