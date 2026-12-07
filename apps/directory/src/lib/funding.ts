import { loadFeeds } from "@/shared/feeds";
import { VENUES, type AdapterId } from "@/shared/venues";
import { env } from "@/env";

export const SNAPSHOT_SYMBOLS = ["BTC", "ETH", "SOL", "HYPE", "XRP", "DOGE", "SUI", "ENA"];
export const adapterVenues = VENUES.filter((v) => v.adapter).map((v) => v.adapter!) as AdapterId[];

export async function fundingSnapshot() {
  const feeds = await loadFeeds(env.LIVE_DATA_ENABLED, adapterVenues);
  const sources = new Set(feeds.map((f) => f.source));
  return {
    feeds,
    source: (sources.size > 1 ? "mixed" : sources.has("live") ? "live" : "demo") as "live" | "demo" | "mixed",
    errors: feeds.filter((f) => f.error).map((f) => `${f.venue}: ${f.error}`),
  };
}
