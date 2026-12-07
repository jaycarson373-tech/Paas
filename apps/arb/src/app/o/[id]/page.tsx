import { notFound, redirect } from "next/navigation";
import { bps, hours, signedPct, usd } from "@/shared/fmt";
import { loadBook } from "@/shared/feeds";
import { DataBadge, SiteFooter, SiteHeader } from "@/shared/ui";
import type { AdapterId } from "@/shared/venues";
import { PositionCalc } from "@/components/PositionCalc";
import { Sparkline } from "@/shared/Sparkline";
import { env } from "@/env";
import { execCost, legRoundTrip, type ExecCost } from "@/lib/execCost";
import { scanFundingArb } from "@/lib/fundingArb";
import { history, parseParams, runScan, venueName } from "@/lib/scan";

export const dynamic = "force-dynamic";

export default async function Opportunity({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const [symbol, shortVenue, longVenue] = decodeURIComponent((await params).id).split(":");
  const p = parseParams(await searchParams);
  const r = await runScan({ ...p, q: "", minApr: -1000, mode: "all" });
  const hi = r.markets.find((m) => m.venue === shortVenue && m.symbol === symbol);
  const lo = r.markets.find((m) => m.venue === longVenue && m.symbol === symbol);
  if (!hi || !lo) notFound();
  // Funding flipped since the link was made: the pair now runs the other way.
  if (hi.fundingHourly <= lo.fundingHourly) {
    const qs = new URLSearchParams({ size: String(p.size), hold: String(p.hold), ...(p.farm ? { farm: p.farm } : {}) });
    redirect(`/o/${encodeURIComponent(`${symbol}:${longVenue}:${shortVenue}`)}?${qs}`);
  }

  const [bh, bl] = await Promise.all([loadBook(env.LIVE_DATA_ENABLED, shortVenue as AdapterId, symbol, hi.markPx), loadBook(env.LIVE_DATA_ENABLED, longVenue as AdapterId, symbol, lo.markPx)]);
  const ch = execCost(bh.book, p.size), cl = execCost(bl.book, p.size);
  const costs = new Map<string, ExecCost>();
  if (ch) costs.set(`${shortVenue}:${symbol}`, ch);
  if (cl) costs.set(`${longVenue}:${symbol}`, cl);
  const o = scanFundingArb([hi, lo], { ...r.config, costs }).find((x) => x.shortVenue === shortVenue);
  if (!o) notFound();

  const sh = history.series(shortVenue, symbol), sl = history.series(longVenue, symbol);
  const byHour = new Map(sl.map((s) => [Math.floor(s.ts / 3_600_000), s.hourly]));
  const spreadSeries = sh.map((s) => ({ ts: s.ts, v: s.hourly - (byHour.get(Math.floor(s.ts / 3_600_000)) ?? NaN) })).filter((x) => Number.isFinite(x.v)).slice(-168);
  const bookSource = bh.source === bl.source ? bh.source : "mixed";
  const legs = [
    { role: "Short", venue: shortVenue, m: hi, c: ch, src: bh.source },
    { role: "Long", venue: longVenue, m: lo, c: cl, src: bl.source },
  ];

  return (
    <>
      <SiteHeader current="arb" badge={<DataBadge source={bookSource} errors={[bh.error, bl.error].filter(Boolean) as string[]} />} />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <a className="link text-[14px]" href={`/?size=${p.size}&hold=${p.hold}${p.farm ? `&farm=${p.farm}` : ""}`}>Back to scanner</a>
        <h1 className="display text-[40px] sm:text-[52px] font-bold mt-3">
          {symbol}: short {venueName(shortVenue)}, long {venueName(longVenue)}
        </h1>
        <p className="muted mt-2">Costs below walk the order book at {usd(p.size, false)} per leg over a {p.hold}-hour hold.</p>

        <div className="mt-8 grid lg:grid-cols-[1.4fr_1fr] gap-8">
          <div className="space-y-8">
            <div className="panel p-5 overflow-x-auto">
              <table className="tbl min-w-[560px]">
                <thead><tr><th>Leg</th><th className="r">Funding, raw</th><th className="r">Per hour</th><th className="r">Half spread</th><th className="r">Slippage in/out</th><th className="r">Book depth</th></tr></thead>
                <tbody>
                  {legs.map((l) => (
                    <tr key={l.role}>
                      <td><div className="font-semibold">{l.role} {venueName(l.venue)}</div><div className="text-[12.5px] muted">{l.src === "live" ? "live book" : "demo book"}</div></td>
                      <td className="r num">{signedPct(l.m.fundingHourly * l.m.fundingIntervalHours, 4)} / {l.m.fundingIntervalHours}h</td>
                      <td className="r num">{signedPct(l.m.fundingHourly, 4)}</td>
                      <td className="r num">{l.c ? bps(l.c.halfSpreadFrac, 2) : "–"}</td>
                      <td className="r num">{l.c ? `${bps(l.c.buySlipFrac, 2)} / ${bps(l.c.sellSlipFrac, 2)}` : "–"}</td>
                      <td className="r num">{l.c ? usd(l.c.depthUsd) : "–"}{l.c && !l.c.fillable && <div className="pay text-[12px]">too thin for size</div>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              {[
                ["Spread per hour", signedPct(o.rankHourly, 4)],
                ["Round-trip cost", bps(o.feeCostFrac + o.execCostFrac)],
                ["Net APR", signedPct(o.netApr, 1)],
                ["Breakeven", hours(o.breakevenHours)],
              ].map(([k, v]) => (
                <div key={k}>
                  <dt className="text-[13px] muted">{k}</dt>
                  <dd className="display text-[30px] font-bold num">{v}</dd>
                </div>
              ))}
            </dl>
            {o.flags.length > 0 && <p className="text-[14px] muted">Notes: {o.flags.join("; ")}.</p>}

            <div className="panel p-5">
              <h2 className="text-[17px] font-semibold">Funding spread, last 7 days (per hour)</h2>
              <p className="text-[13px] muted mb-4">Short-leg hourly rate minus long-leg hourly rate. Above the line, this pair paid you. Realized 24h: {o.realized24hHourly === undefined ? "building" : signedPct(o.realized24hHourly, 4)}; 7d: {!env.PRO_ENABLED ? "Arb plan" : o.realized7dHourly === undefined ? "building" : signedPct(o.realized7dHourly, 4)}.</p>
              <Sparkline points={spreadSeries} label={`${symbol} funding spread history`} />
            </div>
          </div>

          <aside className="space-y-8">
            <div className="panel p-5">
              <h2 className="text-[17px] font-semibold mb-4">Position calculator</h2>
              <PositionCalc spreadHourly={o.rankHourly} roundTripCostFrac={o.feeCostFrac + (ch && cl ? legRoundTrip(ch) + legRoundTrip(cl) : o.execCostFrac)} size={p.size} hold={p.hold} />
            </div>
            <div className="panel p-5">
              <h2 className="text-[17px] font-semibold">Execute both legs</h2>
              <p className="text-[14px] muted mt-2">
                {env.EXECUTION_ENABLED
                  ? "Execution is enabled on this deployment, but the order router is not implemented yet."
                  : "Execution is off. When it ships, both legs are sent with your own venue keys (trade-only, no withdrawals), each order carries an idempotency key, and every request is written to an audit log before anything is sent."}
              </p>
              <button className="btn mt-4" disabled title="Execution is disabled">Open both legs</button>
              <a className="link block mt-3 text-[14px]" href="/execution">How execution will work</a>
            </div>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
