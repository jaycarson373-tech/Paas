/**
 * Rolling per-venue funding samples (per HOUR), so we rank on what a spread actually PAID over 24h / 7d
 * instead of one snapshot. Snapshots spike and mean-revert.
 */
interface Sample { ts: number; hourly: number }

export class FundingHistory {
  private s = new Map<string, Sample[]>();
  constructor(private maxAgeMs = 8 * 24 * 3_600_000) {}
  private key = (venue: string, symbol: string) => `${venue}:${symbol}`;

  record(venue: string, symbol: string, hourly: number, ts = Date.now()) {
    if (!Number.isFinite(hourly)) return;
    const k = this.key(venue, symbol);
    const arr = this.s.get(k) ?? this.s.set(k, []).get(k)!;
    const last = arr[arr.length - 1];
    if (last && ts < last.ts) return; // out of order: ignore
    if (last && ts - last.ts < 60_000) { last.hourly = hourly; return; } // at most one sample a minute
    arr.push({ ts, hourly });
    while (arr.length && ts - arr[0].ts > this.maxAgeMs) arr.shift();
  }

  /** Time-weighted average hourly rate over the window, plus the fraction of the window observed (0..1). */
  avg(venue: string, symbol: string, windowMs: number, now = Date.now()): { hourly: number; coverage: number } | null {
    const arr = this.s.get(this.key(venue, symbol));
    if (!arr?.length) return null;
    const from = now - windowMs;
    let w = 0, acc = 0;
    for (let i = 0; i < arr.length; i++) {
      const start = Math.max(arr[i].ts, from);
      const end = Math.min(i + 1 < arr.length ? arr[i + 1].ts : now, now);
      if (end <= start) continue;
      acc += arr[i].hourly * (end - start);
      w += end - start;
    }
    return w ? { hourly: acc / w, coverage: Math.min(1, w / windowMs) } : null;
  }

  series(venue: string, symbol: string): Sample[] { return [...(this.s.get(this.key(venue, symbol)) ?? [])]; }
  has(venue: string, symbol: string) { return (this.s.get(this.key(venue, symbol))?.length ?? 0) > 0; }

  seed(venue: string, symbol: string, rows: { ts: number; hourly: number }[]) {
    for (const r of [...rows].sort((a, b) => a.ts - b.ts)) this.record(venue, symbol, r.hourly, r.ts);
  }
}
