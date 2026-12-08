/**
 * Venue volume + OI, server-side only, cached 10 minutes. Falls back to labelled demo numbers.
 * VERIFIED 2026-12-07: DefiLlama's /overview/derivatives (volume) now returns HTTP 402 (paid); /overview/open-interest is still free.
 * So: open interest from DefiLlama; 24h volume summed from our own venue adapters (adapter venues only), with
 * /overview/derivatives tried best-effort in case it comes back. Venues with neither show "–", never a demo number.
 */
import { rng } from "@/shared/demo";
import { loadFeeds } from "@/shared/feeds";
import type { AdapterId } from "@/shared/venues";
import { VENUES, type Venue } from "@/shared/venues";

export interface VenueStats { volume24hUsd?: number; openInterestUsd?: number; source: "live" | "demo"; error?: string }

export interface Overview { protocols?: { name?: string; slug?: string; displayName?: string; total24h?: number | null }[] }

let cache: { at: number; value: Map<string, VenueStats> } | undefined;

async function overview(path: string): Promise<Overview> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 7000);
  try {
    const res = await fetch(`https://api.llama.fi/${path}?excludeTotalDataChart=true&excludeTotalDataChartBreakdown=true`, { signal: ctrl.signal, cache: "no-store" });
    if (!res.ok) throw new Error(`DefiLlama ${path}: HTTP ${res.status}`);
    return (await res.json()) as Overview;
  } finally {
    clearTimeout(t);
  }
}

/** First slug with a number wins. DefiLlama renamed many slugs to "<name>-perps", so each key is also tried with that suffix. */
export function match(v: Venue, o: Overview): number | undefined {
  const ps = o.protocols ?? [];
  const keys = v.llama.flatMap((k) => (k.endsWith("-perps") ? [k] : [k, `${k}-perps`]));
  for (const key of keys) {
    const hit = ps.find((p) => p.slug === key) ?? ps.find((p) => (p.name ?? p.displayName ?? "").toLowerCase().replace(/\s+/g, "-") === key);
    if (hit && typeof hit.total24h === "number") return hit.total24h;
  }
  return undefined;
}

/** Demo numbers: stable per day, roughly ordered by venue size. Always labelled as demo in the UI. */
function demoStats(): Map<string, VenueStats> {
  const day = Math.floor(Date.now() / 86_400_000);
  const scale: Record<string, number> = { hyperliquid: 9e9, aster: 3e9, lighter: 2.5e9, edgex: 1.2e9, paradex: 9e8, extended: 6e8, variational: 5e8, grvt: 4e8, pacifica: 4e8, apex: 3e8, dydx: 2.5e8, backpack: 2e8, gmx: 2e8, ostium: 1.2e8, avantis: 1e8, nado: 8e7, drift: 2e7, bulk: 0 };
  return new Map(VENUES.map((v) => {
    const r = rng(`${v.id}:${day}`);
    const vol = (scale[v.id] ?? 5e7) * (0.75 + r() * 0.5);
    return [v.id, { volume24hUsd: vol || undefined, openInterestUsd: vol ? vol * (0.25 + r() * 0.3) : undefined, source: "demo" as const }];
  }));
}

export async function venueStats(live: boolean): Promise<Map<string, VenueStats>> {
  if (!live) return demoStats();
  if (cache && Date.now() - cache.at < 600_000) return cache.value;
  const errors: string[] = [];
  const soft = <T,>(p: Promise<T>, fallback: T) => p.catch((e) => (errors.push(e instanceof Error ? e.message : String(e)), fallback));
  const adapterVenues = VENUES.flatMap((v) => (v.adapter ? [v.adapter] : [])) as AdapterId[];
  const [vol, oi, feeds] = await Promise.all([
    soft(overview("overview/derivatives"), {} as Overview),
    soft(overview("overview/open-interest"), {} as Overview),
    loadFeeds(true, adapterVenues),
  ]);
  const feedVol = new Map<string, number>();
  for (const f of feeds) {
    if (f.source !== "live") continue;
    const sum = f.markets.reduce((a, m) => a + (Number.isFinite(m.volume24hUsd) ? m.volume24hUsd! : 0), 0);
    if (sum > 0) feedVol.set(f.venue, sum);
  }
  const out = new Map<string, VenueStats>();
  for (const v of VENUES) {
    const volume24hUsd = match(v, vol) ?? (v.adapter ? feedVol.get(v.adapter) : undefined);
    out.set(v.id, { volume24hUsd, openInterestUsd: match(v, oi), source: "live" });
  }
  const anyLive = [...out.values()].some((s) => s.volume24hUsd !== undefined || s.openInterestUsd !== undefined);
  if (!anyLive) {
    const d = demoStats();
    for (const s of d.values()) s.error = errors.join("; ") || "no live volume or open interest";
    return d;
  }
  cache = { at: Date.now(), value: out };
  return out;
}
