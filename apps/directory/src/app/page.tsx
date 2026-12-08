import { usd } from "@/shared/fmt";
import { venueLink } from "@/shared/referrals";
import { DataBadge, PageTitle, ReferralDisclosure, SiteFooter, SiteHeader } from "@/shared/ui";
import { VENUES, VENUES_AS_OF, type PointsStatus } from "@/shared/venues";
import { env } from "@/env";
import { feePct, POINTS_LABEL, pointsPill, TOKEN_LABEL } from "@/lib/labels";
import { venueStats } from "@/lib/llama";
import { SubNav } from "@/components/SubNav";

export const dynamic = "force-dynamic";

const SORTS = { volume: "24h volume", taker: "Lowest taker fee", name: "Name" } as const;

export default async function Directory({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  const sp = await searchParams;
  const points = (["live", "pre-deposit", "ended", "none", "unclear"] as PointsStatus[]).includes(sp.points as PointsStatus) ? (sp.points as PointsStatus) : "";
  const sort = (sp.sort && sp.sort in SORTS ? sp.sort : "volume") as keyof typeof SORTS;
  const q = (sp.q ?? "").trim().toLowerCase().slice(0, 40);
  const stats = await venueStats(env.LIVE_DATA_ENABLED);
  const source = [...stats.values()][0]?.source ?? "demo";
  const error = [...stats.values()][0]?.error;

  let rows = VENUES.filter((v) => (!points || v.points.status === points) && (!q || `${v.name} ${v.chain}`.toLowerCase().includes(q)));
  rows = [...rows].sort((a, b) =>
    sort === "name" ? a.name.localeCompare(b.name) : sort === "taker" ? a.takerFeeBps - b.takerFeeBps : (stats.get(b.id)?.volume24hUsd ?? 0) - (stats.get(a.id)?.volume24hUsd ?? 0),
  );

  return (
    <>
      <SiteHeader current="directory" badge={<DataBadge source={source} errors={error ? [error] : []} />} />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="Perp DEX directory">
          Fees, funding clock, points season and token status for {VENUES.length} perpetual venues. Funding clock matters: a venue that settles every 8 hours quotes a rate
          eight times larger than the same hourly rate elsewhere. Venue facts as of {VENUES_AS_OF}; volume and open interest {source === "live" ? "from venue APIs and DefiLlama" : "are demo numbers until live data is enabled"}.
        </PageTitle>
        <SubNav current="/" />

        <form method="get" className="flex flex-wrap gap-3 items-end mb-5">
          <div>
            <label className="lbl" htmlFor="q">Search venue or chain</label>
            <input id="q" name="q" defaultValue={q} className="field w-56" placeholder="Solana" />
          </div>
          <div>
            <label className="lbl" htmlFor="points">Points program</label>
            <select id="points" name="points" defaultValue={points} className="field w-44">
              <option value="">Any</option>
              {Object.entries(POINTS_LABEL).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          <div>
            <label className="lbl" htmlFor="sort">Sort by</label>
            <select id="sort" name="sort" defaultValue={sort} className="field w-48">
              {Object.entries(SORTS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}
            </select>
          </div>
          <button className="btn">Apply</button>
        </form>

        <div className="panel overflow-x-auto">
          <table className="tbl min-w-[1080px]">
            <thead>
              <tr>
                <th>Venue</th>
                <th>Chain</th>
                <th className="r">Maker</th>
                <th className="r">Taker</th>
                <th className="r">Funding clock</th>
                <th>Points</th>
                <th>Token</th>
                <th className="r">24h volume</th>
                <th className="r">Open interest</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.map((v) => {
                const s = stats.get(v.id);
                const link = venueLink(v.id, v.website);
                return (
                  <tr key={v.id}>
                    <td>
                      <a className="link font-semibold" href={`/venue/${v.id}`}>{v.name}</a>
                      <div className="text-[12.5px] muted">{v.model}{v.check ? " (verify)" : ""}</div>
                    </td>
                    <td className="text-[14px]">{v.chain}</td>
                    <td className={`r num ${v.makerFeeBps < 0 ? "paid" : ""}`}>{feePct(v.makerFeeBps)}</td>
                    <td className="r num">{feePct(v.takerFeeBps)}</td>
                    <td className="r num">{v.fundingIntervalHours}h</td>
                    <td>
                      <span className={`pill ${pointsPill(v.points.status)}`}>{POINTS_LABEL[v.points.status]}</span>
                      {v.points.season && <div className="text-[12.5px] muted mt-1">{v.points.season}</div>}
                    </td>
                    <td className="text-[14px]">{TOKEN_LABEL[v.token.status]}{v.token.symbol ? ` (${v.token.symbol})` : ""}</td>
                    <td className="r num">{usd(s?.volume24hUsd)}</td>
                    <td className="r num">{usd(s?.openInterestUsd)}</td>
                    <td className="whitespace-nowrap text-[14px]">
                      <a className="link" href={`/venue/${v.id}`}>Farm guide</a>
                      <a className="link ml-3" href={link.href} target="_blank" rel={link.isReferral ? "sponsored noopener" : "noopener"}>
                        Visit{link.isReferral ? " (referral)" : ""}
                      </a>
                    </td>
                  </tr>
                );
              })}
              {!rows.length && (
                <tr><td colSpan={10} className="!py-10 text-center"><strong>No venues match.</strong> <span className="muted">Clear the search or pick another points status.</span></td></tr>
              )}
            </tbody>
          </table>
        </div>
        <ReferralDisclosure className="mt-4" />
        <p className="text-[13px] muted mt-2 measure">Fees are base tier before discounts. Rows marked verify have fields that could not be confirmed against the venue&apos;s own documentation on {VENUES_AS_OF}. Check the venue before trading.</p>
      </main>
      <SiteFooter><ReferralDisclosure /></SiteFooter>
    </>
  );
}
