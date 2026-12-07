/**
 * DefiLlama public API (no key), server-side only, cached 10 minutes. Falls back to labelled demo numbers.
 * Volume: /overview/derivatives. Open interest: /overview/open-interest (may not exist for every venue).
 */
import { rng } from "@/shared/demo";
import { VENUES, type Venue } from "@/shared/venues";

export interface VenueStats { volume24hUsd?: number; openInterestUsd?: number; source: "live" | "demo"; error?: string }

interface Overview { protocols?: { name?: string; slug?: string; displayName?: string; total24h?: number | null }[] }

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

function match(v: Venue, o: Overview): number | undefined {
  const ps = o.protocols ?? [];
  for (const key of v.llama) {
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
  try {
    const [vol, oi] = await Promise.all([overview("overview/derivatives"), overview("overview/open-interest").catch(() => ({}) as Overview)]);
    const out = new Map<string, VenueStats>();
    for (const v of VENUES) out.set(v.id, { volume24hUsd: match(v, vol), openInterestUsd: match(v, oi), source: "live" });
    cache = { at: Date.now(), value: out };
    return out;
  } catch (e) {
    const d = demoStats();
    const msg = e instanceof Error ? e.message : String(e);
    for (const s of d.values()) s.error = msg;
    return d;
  }
}
