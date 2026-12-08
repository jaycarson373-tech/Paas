/**
 * Public, keyless market-data adapters. SERVER-SIDE ONLY. Never called at build time:
 * pages that use them are dynamic and every call is wrapped so a failure falls back to demo data.
 *
 * Endpoint shapes follow each venue's public docs as read on 2026-12-06. They could not be exercised
 * from the build sandbox (exchange APIs are blocked there), so every parser is defensive and any
 * unexpected shape throws, which flips that venue to demo data with the error shown in the UI.
 */
import type { AdapterId } from "./venues";
import type { MarketSnapshot, OrderBook, Level } from "./types";

const TIMEOUT_MS = 6000;

async function getJson<T>(url: string, init?: RequestInit): Promise<T> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...init, signal: ctrl.signal, cache: "no-store", headers: { accept: "application/json", ...(init?.headers ?? {}) } });
    if (!res.ok) throw new Error(`${init?.method ?? "GET"} ${new URL(url).host} -> HTTP ${res.status}`);
    return (await res.json()) as T;
  } finally {
    clearTimeout(t);
  }
}
const postJson = <T>(url: string, body: unknown) => getJson<T>(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
const n = (v: unknown): number => (v === null || v === undefined || v === "" ? NaN : Number(v));
const ok = (v: number) => Number.isFinite(v);

/**
 * "kPEPE" -> PEPE x1000 (Hyperliquid's lowercase k only), "1000BONK" -> BONK x1000, "BTC-USD-PERP" -> BTC.
 * The k-prefix check runs BEFORE upper-casing: uppercase K is part of real tickers (KAIA, KAVA, KSM, KNC).
 */
export function normalizeSymbol(raw: string): { symbol: string; scale: number } {
  let scale = 1;
  let r = raw;
  if (/^k[A-Z0-9]{2,}/.test(r)) {
    scale = 1000;
    r = r.slice(1);
  }
  let s = r.toUpperCase().replace(/[-_]?(USD[TC1]?)?[-_]?PERP$/, "").replace(/[-_/]?USD[TC1]?$/, "");
  const m = s.match(/^(1000000|100000|10000|1000)(.+)$/);
  if (m && m[2].length >= 2) {
    scale *= Number(m[1]);
    s = m[2];
  }
  return { symbol: s, scale };
}

/** venue:normalizedSymbol -> raw venue name + scale, filled by fetchMarkets so fetchBook can address scaled markets. */
const rawNames = new Map<string, { raw: string; scale: number }>();
function remember(venue: string, raw: string): { symbol: string; scale: number } {
  const ns = normalizeSymbol(raw);
  rawNames.set(`${venue}:${ns.symbol}`, { raw, scale: ns.scale });
  return ns;
}
const rawOf = (venue: string, symbol: string) => rawNames.get(`${venue}:${symbol}`) ?? { raw: symbol, scale: 1 };
/** Convert a book quoted per `scale` units (e.g. kPEPE) to per-unit price and unit size. */
const rescale = (lv: Level[], scale: number): Level[] => (scale === 1 ? lv : lv.map(([p, sz]) => [p / scale, sz * scale]));

const levels = (rows: { p: number; s: number }[]): Level[] => rows.filter((r) => ok(r.p) && ok(r.s) && r.s > 0).map((r) => [r.p, r.s]);

export interface Adapter {
  id: AdapterId;
  fetchMarkets(): Promise<MarketSnapshot[]>;
  fetchBook?(symbol: string): Promise<OrderBook>;
  /** hourly funding samples for the last `hours` */
  fetchFundingHistory?(symbol: string, hours: number): Promise<{ ts: number; hourly: number }[]>;
}

/* Hyperliquid: POST https://api.hyperliquid.xyz/info. `funding` is the hourly rate. */
const HL = "https://api.hyperliquid.xyz/info";
const hyperliquid: Adapter = {
  id: "hyperliquid",
  async fetchMarkets() {
    const r = await postJson<[{ universe: { name: string; isDelisted?: boolean }[] }, { funding: string; markPx: string; openInterest: string; dayNtlVlm: string; impactPxs?: [string, string] | null }[]]>(HL, { type: "metaAndAssetCtxs" });
    if (!Array.isArray(r) || !r[0]?.universe) throw new Error("hyperliquid: unexpected metaAndAssetCtxs shape");
    const ts = Date.now();
    return r[0].universe.flatMap((u, i): MarketSnapshot[] => {
      const c = r[1][i];
      if (!c || u.isDelisted) return [];
      const { symbol, scale } = remember("hyperliquid", u.name);
      const mark = n(c.markPx) / scale;
      return [{ venue: "hyperliquid", symbol, markPx: mark, bidPx: c.impactPxs ? n(c.impactPxs[0]) / scale : undefined, askPx: c.impactPxs ? n(c.impactPxs[1]) / scale : undefined, fundingHourly: n(c.funding), fundingIntervalHours: 1, openInterestUsd: n(c.openInterest) * mark * scale, volume24hUsd: n(c.dayNtlVlm), ts }];
    });
  },
  async fetchBook(symbol) {
    const { raw, scale } = rawOf("hyperliquid", symbol);
    const b = await postJson<{ time: number; levels: [{ px: string; sz: string }[], { px: string; sz: string }[]] }>(HL, { type: "l2Book", coin: raw });
    const map = (lv: { px: string; sz: string }[]) => rescale(levels(lv.map((l) => ({ p: n(l.px), s: n(l.sz) }))), scale);
    return { venue: "hyperliquid", symbol, bids: map(b.levels[0]), asks: map(b.levels[1]), ts: b.time };
  },
  async fetchFundingHistory(symbol, hours) {
    const rows = await postJson<{ fundingRate: string; time: number }[]>(HL, { type: "fundingHistory", coin: rawOf("hyperliquid", symbol).raw, startTime: Date.now() - hours * 3_600_000 });
    return rows.map((r) => ({ ts: r.time, hourly: n(r.fundingRate) }));
  },
};

/* Pacifica: GET https://api.pacifica.fi/api/v1/info/prices. Hourly settlement. */
const PAC = "https://api.pacifica.fi/api/v1";
const pacifica: Adapter = {
  id: "pacifica",
  async fetchMarkets() {
    const r = await getJson<{ success: boolean; data: { symbol: string; funding: string; mark: string; mid: string; open_interest: string; volume_24h: string; timestamp: number }[] }>(`${PAC}/info/prices`);
    if (!r.success || !Array.isArray(r.data)) throw new Error("pacifica: unexpected prices shape");
    // VERIFIED 2026-12-07: /info/prices also lists quote-suffixed pairs (e.g. "SOL-USDC") next to the perp ("SOL"); keep bare perps only.
    return r.data.filter((p) => !p.symbol.includes("-")).map((p) => {
      const { symbol, scale } = remember("pacifica", p.symbol);
      const mark = n(p.mark) / scale;
      return { venue: "pacifica", symbol, markPx: mark, fundingHourly: n(p.funding), fundingIntervalHours: 1, openInterestUsd: n(p.open_interest) * mark * scale, volume24hUsd: n(p.volume_24h), ts: p.timestamp || Date.now() };
    });
  },
  async fetchBook(symbol) {
    const { raw, scale } = rawOf("pacifica", symbol);
    const r = await getJson<{ success: boolean; data: { l: [{ p: string; a: string }[], { p: string; a: string }[]]; t: number } }>(`${PAC}/book?symbol=${encodeURIComponent(raw)}`);
    const map = (lv: { p: string; a: string }[]) => rescale(levels(lv.map((l) => ({ p: n(l.p), s: n(l.a) }))), scale);
    return { venue: "pacifica", symbol, bids: map(r.data.l[0]), asks: map(r.data.l[1]), ts: r.data.t };
  },
};

/* Lighter: GET /funding-rates + /orderBookDetails. Treated as hourly; verify on first live run. */
const LIG = "https://mainnet.zklighter.elliot.ai/api/v1";
const lighterIds = new Map<string, { id: number; scale: number }>();
const lighter: Adapter = {
  id: "lighter",
  async fetchMarkets() {
    const [fr, det] = await Promise.all([
      getJson<{ funding_rates: { market_id: number; exchange: string; rate: string | number }[] }>(`${LIG}/funding-rates`),
      getJson<{ order_book_details: { market_id: number; symbol: string; market_type?: string; mark_price?: string | number; last_trade_price: string | number; open_interest: string | number; daily_quote_token_volume: string | number; status?: string; is_frozen?: boolean }[] }>(`${LIG}/orderBookDetails`),
    ]);
    if (!Array.isArray(det?.order_book_details)) throw new Error("lighter: unexpected orderBookDetails shape");
    // VERIFIED 2026-12-07 against live data: /funding-rates reports every exchange's rate normalized to 8 HOURS
    // (its hyperliquid row read 0.0001 while Hyperliquid's own hourly funding was 0.0000125). Lighter settles hourly,
    // so divide by 8 to get the per-hour rate.
    const rates = new Map((fr.funding_rates ?? []).filter((r) => r.exchange === "lighter").map((r) => [r.market_id, n(r.rate) / 8]));
    const ts = Date.now();
    // VERIFIED 2026-12-07: inactive markets stay listed (e.g. old "SAMSUNG" next to active "SAMSUNGUSD"); keep active, unfrozen perps only.
    const live = det.order_book_details.filter((d) => (d.status ?? "active") === "active" && !d.is_frozen && (d.market_type ?? "perp") === "perp");
    return live.map((d) => {
      const { symbol, scale } = normalizeSymbol(d.symbol);
      lighterIds.set(symbol, { id: d.market_id, scale });
      const px = (Number.isFinite(n(d.mark_price)) ? n(d.mark_price) : n(d.last_trade_price)) / scale;
      return { venue: "lighter", symbol, markPx: px, fundingHourly: rates.get(d.market_id) ?? NaN, fundingIntervalHours: 1, openInterestUsd: n(d.open_interest) * px * scale, volume24hUsd: n(d.daily_quote_token_volume), ts };
    });
  },
  async fetchBook(symbol) {
    const m = lighterIds.get(symbol);
    if (m === undefined) throw new Error(`lighter: unknown market ${symbol}`);
    const r = await getJson<{ bids: { price: string; remaining_base_amount: string }[]; asks: { price: string; remaining_base_amount: string }[] }>(`${LIG}/orderBookOrders?market_id=${m.id}&limit=20`);
    const map = (lv: { price: string; remaining_base_amount: string }[]) => rescale(levels(lv.map((l) => ({ p: n(l.price), s: n(l.remaining_base_amount) }))), m.scale);
    return { venue: "lighter", symbol, bids: map(r.bids), asks: map(r.asks), ts: Date.now() };
  },
};

/* Extended: GET https://api.starknet.extended.exchange/api/v1/info/markets. fundingRate is hourly. */
const EXT = "https://api.starknet.extended.exchange/api/v1";
const extended: Adapter = {
  id: "extended",
  async fetchMarkets() {
    const r = await getJson<{ status: string; data: { name: string; status?: string; active?: boolean; isOffHours?: boolean; marketStats: { markPrice: string; bidPrice?: string; askPrice?: string; fundingRate: string; openInterest?: string; dailyVolume?: string; nextFundingRate?: number } }[] }>(`${EXT}/info/markets`);
    if (!Array.isArray(r?.data)) throw new Error("extended: unexpected markets shape");
    const ts = Date.now();
    // VERIFIED 2026-12-07: statuses are ACTIVE | DELISTED | PRELISTED | REDUCE_ONLY; only ACTIVE is tradable both ways.
    return r.data.filter((m) => m.active !== false && (m.status ?? "ACTIVE") === "ACTIVE" && m.marketStats).map((m) => {
      const { symbol, scale } = remember("extended", m.name);
      const s = m.marketStats;
      return { venue: "extended", symbol, markPx: n(s.markPrice) / scale, bidPx: n(s.bidPrice) / scale, askPx: n(s.askPrice) / scale, fundingHourly: n(s.fundingRate), fundingIntervalHours: 1, openInterestUsd: n(s.openInterest), volume24hUsd: n(s.dailyVolume), nextFundingTs: s.nextFundingRate, marketOpen: m.isOffHours === true ? false : undefined, ts };
    });
  },
};

/* Paradex: GET https://api.prod.paradex.trade/v1/markets/summary?market=ALL. funding_rate is an 8h rate. */
const PDX = "https://api.prod.paradex.trade/v1";
const paradex: Adapter = {
  id: "paradex",
  async fetchMarkets() {
    const r = await getJson<{ results: { symbol: string; mark_price: string; bid?: string; ask?: string; funding_rate: string; funding_interval_minutes?: number; open_interest?: string; volume_24h?: string }[] }>(`${PDX}/markets/summary?market=ALL`);
    if (!Array.isArray(r?.results)) throw new Error("paradex: unexpected summary shape");
    const ts = Date.now();
    return r.results.filter((m) => m.symbol.endsWith("-PERP")).map((m) => {
      const { symbol, scale } = remember("paradex", m.symbol);
      const mark = n(m.mark_price) / scale;
      return { venue: "paradex", symbol, markPx: mark, bidPx: n(m.bid) / scale, askPx: n(m.ask) / scale, fundingHourly: n(m.funding_rate) / ((m.funding_interval_minutes || 480) / 60), fundingIntervalHours: (m.funding_interval_minutes || 480) / 60, openInterestUsd: n(m.open_interest) * mark * scale, volume24hUsd: n(m.volume_24h), ts };
    });
  },
};

/* Backpack: GET https://api.backpack.exchange/api/v1/markPrices. Hourly funding on *_PERP. */
const BPX = "https://api.backpack.exchange/api/v1";
const backpack: Adapter = {
  id: "backpack",
  async fetchMarkets() {
    const r = await getJson<{ symbol: string; markPrice: string; fundingRate?: string; nextFundingTimestamp?: number }[]>(`${BPX}/markPrices`);
    if (!Array.isArray(r)) throw new Error("backpack: unexpected markPrices shape");
    const ts = Date.now();
    return r.filter((m) => m.symbol.endsWith("_PERP") && m.fundingRate !== undefined).map((m) => {
      const { symbol, scale } = remember("backpack", m.symbol);
      return { venue: "backpack", symbol, markPx: n(m.markPrice) / scale, fundingHourly: n(m.fundingRate), fundingIntervalHours: 1, nextFundingTs: m.nextFundingTimestamp, ts };
    });
  },
};

/* Aster: Binance-compatible GET https://fapi.asterdex.com/fapi/v1/premiumIndex (+ fundingInfo for per-pair intervals, default 8h). */
const AST = "https://fapi.asterdex.com/fapi/v1";
const aster: Adapter = {
  id: "aster",
  async fetchMarkets() {
    const [prem, info] = await Promise.all([
      getJson<{ symbol: string; markPrice: string; lastFundingRate: string; nextFundingTime?: number }[]>(`${AST}/premiumIndex`),
      getJson<{ symbol: string; fundingIntervalHours?: number }[]>(`${AST}/fundingInfo`).catch(() => [] as { symbol: string; fundingIntervalHours?: number }[]),
    ]);
    if (!Array.isArray(prem)) throw new Error("aster: unexpected premiumIndex shape");
    const intervals = new Map(info.map((i) => [i.symbol, i.fundingIntervalHours ?? 8]));
    const ts = Date.now();
    // VERIFIED 2026-12-07: premiumIndex lists BTCUSDT, BTCUSDC, BTCUSD1, BTCUSD (coin-margined, funding 0) and BTCU side by side.
    // Keep the USDT-margined contract only; /USDT?$/ used to let BTCUSD collide with BTCUSDT.
    return prem.filter((p) => /USDT$/.test(p.symbol)).map((p) => {
      const { symbol, scale } = remember("aster", p.symbol);
      const interval = intervals.get(p.symbol) ?? 8;
      return { venue: "aster", symbol, markPx: n(p.markPrice) / scale, fundingHourly: n(p.lastFundingRate) / interval, fundingIntervalHours: interval, nextFundingTs: p.nextFundingTime, ts };
    });
  },
};

export const ADAPTERS: Record<AdapterId, Adapter> = { hyperliquid, pacifica, lighter, extended, paradex, backpack, aster };
