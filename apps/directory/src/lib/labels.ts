import type { PointsStatus, TokenStatus } from "@/shared/venues";

export const POINTS_LABEL: Record<PointsStatus, string> = { live: "Live", "pre-deposit": "Pre-deposit", ended: "Ended", none: "None", unclear: "Unconfirmed" };
export const TOKEN_LABEL: Record<TokenStatus, string> = { live: "Live", announced: "Announced", none: "No token", unclear: "Unconfirmed" };
export const pointsPill = (s: PointsStatus) => (s === "live" ? "pill-paid" : s === "pre-deposit" ? "pill-marker" : s === "ended" ? "pill-ink" : "");
export const feePct = (b: number) => `${b < 0 ? "-" : ""}${(Math.abs(b) / 100).toFixed(3)}%`;
/** Cost of $1M traded volume on one venue: all-maker vs all-taker fees (excludes spread and adverse selection). */
export const costPerMillion = (bps: number) => bps * 100; // 1 bp of $1M = $100
