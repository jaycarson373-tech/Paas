export const pct = (frac: number, digits = 2) => (Number.isFinite(frac) ? `${(frac * 100).toFixed(digits)}%` : "–");
export const signedPct = (frac: number, digits = 2) => (Number.isFinite(frac) ? `${frac > 0 ? "+" : ""}${(frac * 100).toFixed(digits)}%` : "–");
export const bps = (frac: number, digits = 1) => (Number.isFinite(frac) ? `${(frac * 1e4).toFixed(digits)} bp` : "–");
export const usd = (v: number | undefined, compact = true) =>
  v === undefined || !Number.isFinite(v)
    ? "–"
    : new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", notation: compact ? "compact" : "standard", maximumFractionDigits: compact ? 1 : 2 }).format(v);
export const num = (v: number, digits = 2) => (Number.isFinite(v) ? v.toLocaleString("en-US", { maximumFractionDigits: digits }) : "–");
export const hours = (h: number) => (!Number.isFinite(h) ? "never" : h < 1 ? `${Math.round(h * 60)} min` : h < 48 ? `${h.toFixed(1)} h` : `${(h / 24).toFixed(1)} d`);
