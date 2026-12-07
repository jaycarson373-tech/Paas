import { NextResponse } from "next/server";
import { env } from "@/env";
import { FREE_ROWS, parseParams, runScan } from "@/lib/scan";

export const dynamic = "force-dynamic";

/** JSON scan for alert workers and integrations. Same gating as the UI. */
export async function GET(req: Request) {
  const p = parseParams(Object.fromEntries(new URL(req.url).searchParams));
  const r = await runScan(p);
  const limit = env.PRO_ENABLED ? undefined : FREE_ROWS;
  return NextResponse.json({
    source: r.source,
    at: r.at,
    feeds: r.feeds,
    funding: r.funding.slice(0, limit).map((o) => (env.PRO_ENABLED ? o : { ...o, realized7dHourly: undefined })),
    spread: r.spread.slice(0, limit),
    note: "All funding fields are per hour. naiveRawSpread is the raw-rate difference shown for comparison only.",
  });
}
