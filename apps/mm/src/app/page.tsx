import { demoBook } from "@/shared/demo";
import { loadBook } from "@/shared/feeds";
import { DataBadge, PageTitle, SiteFooter, SiteHeader } from "@/shared/ui";
import { type AdapterId } from "@/shared/venues";
import { Builder } from "@/components/Builder";
import { SubNav } from "@/components/SubNav";
import { env } from "@/env";
import { MM_SYMBOLS, QUOTABLE } from "@/lib/venues";

export const dynamic = "force-dynamic";

export default async function StrategyPage({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const venue = QUOTABLE.find((v) => v.id === sp.venue) ?? QUOTABLE.find((v) => v.id === "pacifica")!;
  const symbol = MM_SYMBOLS.includes(sp.symbol ?? "") ? sp.symbol! : "ETH";
  const { book: shownBook, source, error } = venue.adapter
    ? await loadBook(env.LIVE_DATA_ENABLED, venue.adapter as AdapterId, symbol)
    : { book: demoBook(venue.id, symbol), source: "demo" as const, error: undefined };

  return (
    <>
      <SiteHeader current="mm" badge={<DataBadge source={source} errors={error ? [error] : []} />} />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="Market-making planner">
          Plan two-sided quoting for points volume, then paper-trade it against {source === "live" ? "the live order book" : "a demo order book"}. You see how much volume a setting
          produces, what it costs per $1M, and how far inventory drifts. Live quoting is off; nothing here places orders.
        </PageTitle>
        <SubNav current="/" />
        <form method="get" className="flex flex-wrap gap-3 items-end mb-6">
          <div>
            <label className="lbl" htmlFor="venue">Venue</label>
            <select id="venue" name="venue" defaultValue={venue.id} className="field w-48">
              {QUOTABLE.map((v) => <option key={v.id} value={v.id}>{v.name}{v.adapter ? "" : " (demo book)"}</option>)}
            </select>
          </div>
          <div>
            <label className="lbl" htmlFor="symbol">Market</label>
            <select id="symbol" name="symbol" defaultValue={symbol} className="field w-32">
              {MM_SYMBOLS.map((s) => <option key={s}>{s}</option>)}
            </select>
          </div>
          <button className="btn">Load book</button>
        </form>
        <Builder book={shownBook} makerFeeBps={venue.makerFeeBps} venueName={venue.name} />
      </main>
      <SiteFooter />
    </>
  );
}
