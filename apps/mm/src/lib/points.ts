import { z } from "zod";

/** One row per venue per week: the farming spreadsheet, as data. Ported from the perps desk points module. */
export const PointsEntry = z.object({
  week: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use the Monday date, YYYY-MM-DD"),
  venue: z.string().min(1),
  account: z.string().max(40).default("main"),
  volumeUsd: z.coerce.number().min(0),
  makerVolumeUsd: z.coerce.number().min(0).default(0),
  avgOpenInterestUsd: z.coerce.number().min(0).default(0),
  feesUsd: z.coerce.number().default(0),
  pnlUsd: z.coerce.number().default(0),
  tradeCount: z.coerce.number().min(0).default(0),
  activeDays: z.coerce.number().min(0).max(7).default(0),
  points: z.coerce.number().min(0),
  note: z.string().max(200).optional(),
});
export type PointsEntry = z.infer<typeof PointsEntry>;

export function weekStart(d = new Date()): string {
  const x = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
  return x.toISOString().slice(0, 10);
}

const COLS: (keyof PointsEntry)[] = ["week", "venue", "account", "volumeUsd", "makerVolumeUsd", "avgOpenInterestUsd", "feesUsd", "pnlUsd", "tradeCount", "activeDays", "points", "note"];
export function toCsv(rows: PointsEntry[]): string {
  const esc = (v: unknown) => (v === undefined ? "" : /[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return [COLS.join(","), ...rows.map((r) => COLS.map((c) => esc(r[c])).join(","))].join("\n");
}

/* ---------- What earns points? ---------- */

export const FEATURES = ["volumeUsd", "makerVolumeUsd", "avgOpenInterestUsd", "feesUsd", "pnlUsd", "tradeCount", "activeDays"] as const;
export type Feature = (typeof FEATURES)[number];
export const FEATURE_LABEL: Record<Feature, string> = { volumeUsd: "Volume", makerVolumeUsd: "Maker volume", avgOpenInterestUsd: "Open interest", feesUsd: "Fees paid", pnlUsd: "PnL", tradeCount: "Trade count", activeDays: "Active days" };

/** Simple one-variable least squares: points = a + b * x. */
export function simpleRegression(x: number[], y: number[]) {
  const n = x.length;
  if (n < 2) return null;
  const mx = x.reduce((a, b) => a + b, 0) / n, my = y.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (x[i] - mx) * (y[i] - my); sxx += (x[i] - mx) ** 2; syy += (y[i] - my) ** 2; }
  if (!sxx) return null;
  const slope = sxy / sxx;
  return { slope, intercept: my - slope * mx, r2: syy ? (sxy * sxy) / (sxx * syy) : 0 };
}

function corr(x: number[], y: number[]) {
  const r = simpleRegression(x, y);
  if (!r) return 0;
  return Math.sign(r.slope) * Math.sqrt(r.r2);
}

/** Ridge-regularized least squares via normal equations (few features, Gauss-Jordan is fine). */
function ridge(X: number[][], y: number[], lambda: number): number[] {
  const k = X[0].length;
  const A = Array.from({ length: k }, () => new Array(k).fill(0));
  const b = new Array(k).fill(0);
  for (let r = 0; r < X.length; r++) for (let i = 0; i < k; i++) { b[i] += X[r][i] * y[r]; for (let j = 0; j < k; j++) A[i][j] += X[r][i] * X[r][j]; }
  for (let i = 0; i < k; i++) A[i][i] += lambda;
  for (let c = 0; c < k; c++) {
    let p = c;
    for (let r = c + 1; r < k; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
    if (Math.abs(A[c][c]) < 1e-18) continue;
    for (let r = 0; r < k; r++) {
      if (r === c) continue;
      const f = A[r][c] / A[c][c];
      for (let j = c; j < k; j++) A[r][j] -= f * A[c][j];
      b[r] -= f * b[c];
    }
  }
  return b.map((v, i) => (Math.abs(A[i][i]) < 1e-18 ? 0 : v / A[i][i]));
}

export interface PointsModel {
  venue: string;
  rows: number;
  coefficients: Record<Feature, number>;
  correlation: Record<Feature, number>;
  r2: number;
  pointsPer1kVolume: number;
  pointsPerUsdFees: number;
  feesPerPoint: number;
  topDriver: Feature;
  vsVolume: { slope: number; intercept: number; r2: number } | null;
  vsFees: { slope: number; intercept: number; r2: number } | null;
}

export function fitPointsModel(rows: PointsEntry[], venue: string): PointsModel | null {
  const rs = rows.filter((r) => r.venue === venue);
  if (rs.length < 2) return null;
  const y = rs.map((r) => r.points);
  const cols = FEATURES.map((f) => rs.map((r) => Number(r[f] ?? 0)));
  const correlation = Object.fromEntries(FEATURES.map((f, i) => [f, corr(cols[i], y)])) as Record<Feature, number>;
  const totVol = cols[0].reduce((a, b) => a + b, 0), totFees = cols[3].reduce((a, b) => a + b, 0), totPts = y.reduce((a, b) => a + b, 0);
  let coefficients = Object.fromEntries(FEATURES.map((f) => [f, 0])) as Record<Feature, number>;
  let r2 = 0;
  if (rs.length >= 4) {
    const mu = cols.map((c) => c.reduce((a, b) => a + b, 0) / c.length);
    const sd = cols.map((c, i) => Math.sqrt(c.reduce((a, b) => a + (b - mu[i]) ** 2, 0) / c.length) || 1);
    const ym = totPts / y.length;
    const X = rs.map((_, r) => FEATURES.map((_, i) => (cols[i][r] - mu[i]) / sd[i]));
    const beta = ridge(X, y.map((v) => v - ym), 1e-3).map((b, i) => b / sd[i]);
    const pred = rs.map((_, r) => ym + FEATURES.reduce((s, _, i) => s + beta[i] * (cols[i][r] - mu[i]), 0));
    const ssRes = y.reduce((s, v, i) => s + (v - pred[i]) ** 2, 0), ssTot = y.reduce((s, v) => s + (v - ym) ** 2, 0);
    coefficients = Object.fromEntries(FEATURES.map((f, i) => [f, beta[i]])) as Record<Feature, number>;
    r2 = ssTot ? 1 - ssRes / ssTot : 0;
  }
  return {
    venue,
    rows: rs.length,
    coefficients,
    correlation,
    r2,
    pointsPer1kVolume: totVol ? (totPts / totVol) * 1000 : 0,
    pointsPerUsdFees: totFees ? totPts / totFees : 0,
    feesPerPoint: totPts ? totFees / totPts : 0,
    topDriver: FEATURES.reduce((a, f) => (Math.abs(correlation[f]) > Math.abs(correlation[a]) ? f : a), FEATURES[0]),
    vsVolume: simpleRegression(cols[0], y),
    vsFees: simpleRegression(cols[3], y),
  };
}

/** Eight weeks of plausible sample rows so the tracker isn't empty in a demo. Clearly labelled as sample data in the UI. */
export function sampleEntries(): PointsEntry[] {
  const out: PointsEntry[] = [];
  const now = new Date();
  for (let w = 8; w >= 1; w--) {
    const d = new Date(now.getTime() - w * 7 * 86_400_000);
    const week = weekStart(d);
    const vol = 400_000 + ((w * 7919) % 9) * 90_000;
    const maker = vol * (0.55 + ((w * 31) % 5) * 0.05);
    out.push(PointsEntry.parse({ week, venue: "pacifica", account: "main", volumeUsd: vol, makerVolumeUsd: maker, avgOpenInterestUsd: 20_000 + w * 1500, feesUsd: maker * 0.00015 + (vol - maker) * 0.0004, pnlUsd: -40 + w * 3, tradeCount: 300 + w * 20, activeDays: 6, points: Math.round(vol / 1000 * 2.1 + maker / 1000 * 0.9 + (w % 3) * 40), note: "sample" }));
    const vol2 = 250_000 + ((w * 4241) % 7) * 60_000;
    out.push(PointsEntry.parse({ week, venue: "extended", account: "main", volumeUsd: vol2, makerVolumeUsd: vol2 * 0.8, avgOpenInterestUsd: 12_000, feesUsd: vol2 * 0.2 * 0.00025, pnlUsd: -10, tradeCount: 180, activeDays: 5 + (w % 3), points: Math.round(vol2 / 1000 * 0.6 + (5 + (w % 3)) * 25), note: "sample" }));
  }
  return out;
}
