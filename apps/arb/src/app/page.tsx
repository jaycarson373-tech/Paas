import { DataBadge, PageTitle, SiteFooter, SiteHeader } from "@/shared/ui";
import { venueById } from "@/shared/venues";
import { Filters } from "@/components/Filters";
import { FundingTable, SpreadTable } from "@/components/Tables";
import { env } from "@/env";
import { FREE_ROWS, parseParams, runScan, venueName } from "@/lib/scan";

export const dynamic = "force-dynamic";

export default async function Scanner({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const p = parseParams(await searchParams);
  const r = await runScan(p);
  const errors = r.feeds.filter((f) => f.error).map((f) => `${venueName(f.venue)}: ${f.error}`);
  const farm = p.farm ? venueById(p.farm) : undefined;
  const profitable = r.funding.filter((o) => o.mode === "profit").length;

  return (
    <>
      <SiteHeader current="arb" badge={<DataBadge source={r.source} errors={errors} />} />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="Funding and spread scanner">
          Every rate below is per hour. A venue that settles every 8 hours has its rate divided by 8 before it is compared with an hourly venue, so pairs are
          ranked by what they actually pay. Net APR charges taker fees and the bid/ask spread for opening and closing both legs over your hold time.
        </PageTitle>

        <Filters p={p} />

        <div className="mt-5 mb-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-[14px]">
          <span><strong className="num">{p.view === "funding" ? r.funding.length : r.spread.length}</strong> <span className="muted">opportunities</span></span>
          {p.view === "funding" && <span><strong className="num">{profitable}</strong> <span className="muted">clear {Math.round(r.config.minNetApr * 100)}% net APR</span></span>}
          {farm && <span className="pill pill-marker">Points mode: rows touching {farm.name} are highlighted</span>}
          {!env.PRO_ENABLED && <span className="muted">Free view: top {FREE_ROWS} rows.</span>}
          <span className="muted ml-auto">Updated {new Date(r.at).toISOString().slice(11, 16)} UTC</span>
        </div>

        {p.view === "funding" ? (
          <FundingTable rows={r.funding} p={p} pro={env.PRO_ENABLED} freeRows={FREE_ROWS} />
        ) : (
          <SpreadTable rows={r.spread} pro={env.PRO_ENABLED} freeRows={FREE_ROWS} />
        )}

        <section className="mt-12 grid lg:grid-cols-2 gap-10">
          <div>
            <h2 className="display text-[28px] font-bold">Venues in this scan</h2>
            <p className="muted text-[14px] mt-1 measure">Public, keyless endpoints only. If a venue&apos;s live fetch fails, its rows use demo data and the badge says so.</p>
            <table className="tbl mt-4">
              <thead><tr><th>Venue</th><th className="r">Settles every</th><th className="r">Taker fee</th><th className="r">Markets</th><th>Data</th></tr></thead>
              <tbody>
                {r.feeds.map((f) => {
                  const v = venueById(f.venue);
                  return (
                    <tr key={f.venue}>
                      <td className="font-medium">{venueName(f.venue)}</td>
                      <td className="r num">{v?.fundingIntervalHours ?? "?"}h</td>
                      <td className="r num">{v ? `${(v.takerFeeBps / 100).toFixed(3)}%` : "–"}</td>
                      <td className="r num">{f.count}</td>
                      <td><span className={`pill ${f.source === "live" ? "pill-paid" : "pill-marker"}`} title={f.error}>{f.source === "live" ? "Live" : "Demo"}</span></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="space-y-4 text-[15px] measure">
            <h2 className="display text-[28px] font-bold">How to read a row</h2>
            <p><strong>Short</strong> is the venue with the higher per-hour funding: shorts there receive it. <strong>Long</strong> is the lower one. Holding both is roughly price-neutral, and you keep the difference.</p>
            <p><strong>Realized 24h</strong> is what the pair actually paid over the last day. When it is far below the snapshot, the snapshot is probably a spike, and the row is ranked on the realized number instead.</p>
            <p><strong>Round-trip cost</strong> covers taker fees plus half the bid/ask spread, in and out, on both legs. Open a row to walk the full order book at your size.</p>
            <p><strong>Breakeven</strong> is how long you must hold for funding to pay back that cost.</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
