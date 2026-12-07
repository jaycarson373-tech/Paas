import { NextResponse } from "next/server";
import { z } from "zod";
import { env, supabaseConfigured } from "@/env";
import { PointsEntry } from "@/lib/points";

export const dynamic = "force-dynamic";

const Body = z.object({ entries: z.array(PointsEntry).max(1000) });

/** Optional sync of browser-held points rows to Supabase table points_entries. Needs auth before real launch (see README). */
export async function POST(req: Request) {
  if (!supabaseConfigured) return NextResponse.json({ error: "Database isn't configured on this deployment; rows stay in your browser." }, { status: 503 });
  const body = Body.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: "Invalid rows.", issues: body.error.issues.slice(0, 5) }, { status: 400 });
  const rows = body.data.entries.map((e) => ({ week: e.week, venue: e.venue, account: e.account, volume_usd: e.volumeUsd, maker_volume_usd: e.makerVolumeUsd, avg_open_interest_usd: e.avgOpenInterestUsd, fees_usd: e.feesUsd, pnl_usd: e.pnlUsd, trade_count: e.tradeCount, active_days: e.activeDays, points: e.points, note: e.note ?? null }));
  const res = await fetch(`${env.SUPABASE_URL}/rest/v1/points_entries?on_conflict=user_id,week,venue,account`, {
    method: "POST",
    headers: { apikey: env.SUPABASE_SERVICE_ROLE_KEY!, authorization: `Bearer ${env.SUPABASE_SERVICE_ROLE_KEY}`, "content-type": "application/json", prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify(rows),
  });
  if (!res.ok) return NextResponse.json({ error: `Database insert failed (HTTP ${res.status}).` }, { status: 502 });
  return NextResponse.json({ saved: rows.length });
}
