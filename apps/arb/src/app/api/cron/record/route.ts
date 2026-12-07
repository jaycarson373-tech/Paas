import { NextResponse } from "next/server";
import { loadFeeds } from "@/shared/feeds";
import { env } from "@/env";

export const dynamic = "force-dynamic";

/**
 * Snapshot recorder for realized-funding history. Call hourly (Vercel Cron or Railway) with
 * Authorization: Bearer $CRON_SECRET. Writes per-hour funding to Supabase table funding_samples when configured.
 */
export async function GET(req: Request) {
  if (!env.CRON_SECRET || req.headers.get("authorization") !== `Bearer ${env.CRON_SECRET}`) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  if (!env.LIVE_DATA_ENABLED) return NextResponse.json({ recorded: 0, note: "LIVE_DATA_ENABLED is false; nothing to record." });
  const feeds = (await loadFeeds(true)).filter((f) => f.source === "live");
  const rows = feeds.flatMap((f) => f.markets.map((m) => ({ venue: m.venue, symbol: m.symbol, ts: new Date(m.ts).toISOString(), funding_hourly: m.fundingHourly, interval_hours: m.fundingIntervalHours, mark_px: m.markPx })));
  if (!env.SUPABASE_URL || !env.SUPABASE_SERVICE_ROLE_KEY) return NextResponse.json({ recorded: 0, sampled: rows.length, note: "Supabase not configured; samples kept in server memory only." });
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/funding_samples`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, "content-type": "application/json", prefer: "return=minimal" },
    body: JSON.stringify(rows),
  });
  if (!res.ok) return NextResponse.json({ error: `Supabase insert failed: HTTP ${res.status}` }, { status: 502 });
  return NextResponse.json({ recorded: rows.length });
}
