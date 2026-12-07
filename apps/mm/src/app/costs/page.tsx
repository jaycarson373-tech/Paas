import { DataBadge, PageTitle, SiteFooter, SiteHeader } from "@/shared/ui";
import { loadFeeds } from "@/shared/feeds";
import { usd } from "@/shared/fmt";
import type { AdapterId } from "@/shared/venues";
import { SubNav } from "@/components/SubNav";
import { env } from "@/env";
import { costPerMillion } from "@/lib/mm";
import { QUOTABLE } from "@/lib/venues";

export const dynamic = "force-dynamic";

const n = (v: string | undefined, d: number, lo: number, hi: number) => { const x = Number(v); return Number.isFinite(x) && v !== "" && v !== undefined ? Math.min(hi, Math.max(lo, x)) : d; };

export default async function Costs({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const makerShare = n(sp.maker, 80, 0, 100) / 100;
  const adverseBps = n(sp.adverse, 1, 0, 50);
  const symbol = "ETH";
  // Half-spread per venue from the ETH top of book where we have a feed; otherwise a conservative default.
  const feeds = await loadFeeds(env.LIVE_DATA_ENABLED, QUOTABLE.filter((v) => v.adapter).map((v) => v.adapter!) as AdapterId[]);
  const halfSpread = new Map<string, number>();
  for (const f of feeds) {
    const m = f.markets.find((x) => x.symbol === symbol);
    if (m?.bidPx && m?.askPx && m.askPx > m.bidPx) halfSpread.set(f.venue, ((m.askPx - m.bidPx) / 2 / ((m.askPx + m.bidPx) / 2)) * 1e4);
  }
  const sources = new Set(feeds.map((f) => f.source));
  const rows = QUOTABLE.map((v) => {
    const hs = halfSpread.get(v.id) ?? 1.5;
    return { v, hs, measured: halfSpread.has(v.id), c: costPerMillion(v, { makerShare, adverseBps, halfSpreadBps: hs }) };
  }).sort((a, b) => a.c.usd - b.c.usd);

  return (
    <>
      <SiteHeader current="mm" badge={<DataBadge source={sources.size > 1 ? "mixed" : sources.has("live") ? "live" : "demo"} />} />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="Cost per $1M of volume">
          A quick estimate of what farming $1M of volume costs on each venue. Maker fills pay the maker fee plus adverse selection (the price tends to move against fresh fills).
          Taker fills pay the taker fee plus half the bid/ask spread. Change the mix to match how you trade.
        </PageTitle>
        <SubNav current="/costs" />
        <form method="get" className="flex flex-wrap gap-3 items-end mb-6">
          <div><label className="lbl" htmlFor="maker">Maker share of volume (%)</label><input id="maker" name="maker" type="number" min={0} max={100} defaultValue={Math.round(makerShare * 100)} className="field num w-48" /></div>
          <div><label className="lbl" htmlFor="adverse">Adverse selection on maker fills (bp)</label><input id="adverse" name="adverse" type="number" step={0.25} min={0} defaultValue={adverseBps} className="field num w-64" /></div>
          <button className="btn">Recalculate</button>
        </form>
        <div className="panel overflow-x-auto">
          <table className="tbl min-w-[760px]">
            <thead><tr><th>Venue</th><th className="r">Maker fee</th><th className="r">Taker fee</th><th className="r">Half spread ({symbol})</th><th className="r">Maker fill cost</th><th className="r">Taker fill cost</th><th className="r">Per $1M, blended</th></tr></thead>
            <tbody>
              {rows.map(({ v, hs, measured, c }) => (
                <tr key={v.id}>
                  <td className="font-medium">{v.name}</td>
                  <td className={`r num ${v.makerFeeBps < 0 ? "paid" : ""}`}>{v.makerFeeBps.toFixed(2)} bp</td>
                  <td className="r num">{v.takerFeeBps.toFixed(2)} bp</td>
                  <td className="r num">{hs.toFixed(2)} bp{measured ? "" : <span className="muted"> (assumed)</span>}</td>
                  <td className="r num">{c.makerBps.toFixed(2)} bp</td>
                  <td className="r num">{c.takerBps.toFixed(2)} bp</td>
                  <td className={`r num font-semibold ${c.usd <= 0 ? "paid" : ""}`}>{usd(c.usd, false)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[13px] muted measure">Base-tier fees from the directory, before referral or volume discounts. The paper simulator gives a fuller picture for a specific setting, including inventory risk.</p>
      </main>
      <SiteFooter />
    </>
  );
}
