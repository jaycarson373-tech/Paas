import { signedPct } from "@/shared/fmt";
import { DataBadge, PageTitle, SiteFooter, SiteHeader } from "@/shared/ui";
import { productUrls } from "@/shared/urls";
import { venueById } from "@/shared/venues";
import { SubNav } from "@/components/SubNav";
import { fundingSnapshot, SNAPSHOT_SYMBOLS } from "@/lib/funding";

export const dynamic = "force-dynamic";

export default async function FundingNow() {
  const snap = await fundingSnapshot();
  const urls = productUrls();
  return (
    <>
      <SiteHeader current="directory" badge={<DataBadge source={snap.source} errors={snap.errors} />} />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="Funding now">
          Current funding for venues with a public API, converted to per hour so the columns compare directly. Positive means longs pay shorts. The raw rate each venue
          quotes is shown underneath with its settlement clock.
        </PageTitle>
        <SubNav current="/funding" />
        <div className="panel overflow-x-auto">
          <table className="tbl min-w-[900px]">
            <thead>
              <tr>
                <th>Symbol</th>
                {snap.feeds.map((f) => (
                  <th key={f.venue} className="r">
                    {venueById(f.venue)?.name ?? f.venue}
                    <div className="font-normal text-[12px]">{venueById(f.venue)?.fundingIntervalHours}h clock{f.source === "demo" ? ", demo" : ""}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {SNAPSHOT_SYMBOLS.map((sym) => {
                const vals = snap.feeds.map((f) => f.markets.find((m) => m.symbol === sym));
                const hourly = vals.map((m) => m?.fundingHourly).filter((x): x is number => x !== undefined);
                const max = Math.max(...hourly), min = Math.min(...hourly);
                return (
                  <tr key={sym}>
                    <td className="font-semibold">{sym}</td>
                    {vals.map((m, i) => (
                      <td key={snap.feeds[i].venue} className="r num">
                        {m ? (
                          <>
                            <span className={m.fundingHourly === max ? "font-semibold" : m.fundingHourly === min ? "pay" : ""}>{signedPct(m.fundingHourly, 4)}</span>
                            <div className="text-[12px] muted">{signedPct(m.fundingHourly * m.fundingIntervalHours, 4)} / {m.fundingIntervalHours}h</div>
                          </>
                        ) : <span className="muted">–</span>}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="mt-4 text-[14px] measure">
          Highest per-hour rate in bold, lowest in red. The gap between them is the gross funding spread. <a className="link" href={urls.arb}>The arb scanner</a> nets out fees and spread and ranks every pair.
        </p>
      </main>
      <SiteFooter />
    </>
  );
}
