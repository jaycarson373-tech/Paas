import { VENUES } from "@/shared/venues";

/** Venues you can quote on: order-book or hybrid models. */
export const QUOTABLE = VENUES.filter((v) => v.model === "order book" || v.model === "hybrid");
export const MM_SYMBOLS = ["BTC", "ETH", "SOL", "HYPE", "XRP", "DOGE", "SUI", "ENA"];
