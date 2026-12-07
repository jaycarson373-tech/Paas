import { notFound } from "next/navigation";
import { signedPct, usd } from "@/shared/fmt";
import { venueLink } from "@/shared/referrals";
import { DataBadge, ReferralDisclosure, SiteFooter, SiteHeader } from "@/shared/ui";
import { productUrls } from "@/shared/urls";
import { venueById, VENUES_AS_OF } from "@/shared/venues";
import { env } from "@/env";
import { fundingSnapshot, SNAPSHOT_SYMBOLS } from "@/lib/funding";
import { costPerMillion, feePct, POINTS_LABEL, pointsPill, TOKEN_LABEL } from "@/lib/labels";
import { venueStats } from "@/lib/llama";

export const dynamic = "force-dynamic";

export default async function VenueGuide({ params }: { params: Promise<{ id: string }> }) {
  const v = venueById((await params).id);
  if (!v) notFound();
  const [stats, snap] = await Promise.all([venueStats(env.LIVE_DATA_ENABLED), v.adapter ? fundingSnapshot() : Promise.resolve(undefined)]);
  const s = stats.get(v.id);
  const feed = snap?.feeds.find((f) => f.venue === v.adapter);
  const link = venueLink(v.id, v.website);
  const urls = productUrls();
  const source = feed?.source ?? s?.source ?? "demo";
  const facts: [string, string][] = [
    ["Chain", v.chain],
    ["Model", v.model],
    ["Maker / taker", `${feePct(v.makerFeeBps)} / ${feePct(v.takerFeeBps)}`],
    ["Funding clock", `every ${v.fundingIntervalHours}h${v.fundingNote ? `. ${v.fundingNote}` : ""}`],
    ["Points", `${POINTS_LABEL[v.points.status]}${v.points.season ? `, ${v.points.season}` : ""}`],
    ["Token", `${TOKEN_LABEL[v.token.status]}${v.token.symbol ? ` (${v.token.symbol})` : ""}`],
    ["24h volume", usd(s?.volume24hUsd)],
    ["Open interest", usd(s?.openInterestUsd)],
  ];

  return (
    <>
      <SiteHeader current="directory" badge={<DataBadge source={source} errors={feed?.error ? [feed.error] : s?.error ? [s.error] : []} />} />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <a className="link text-[14px]" href="/">All venues</a>
        <div className="mt-3 flex flex-wrap items-center gap-3">
          <h1 className="display text-[44px] sm:text-[60px] font-bold">{v.name} farm guide</h1>
          <span className={`pill ${pointsPill(v.points.status)}`}>Points: {POINTS_LABEL[v.points.status]}</span>
        </div>
        <p className="mt-3 text-[17px] measure">{v.guide.summary}</p>
        {v.points.note && <p className="mt-2 text-[15px] muted measure">{v.points.note}</p>}

        <div className="mt-10 grid lg:grid-cols-[1.3fr_1fr] gap-10">
          <div className="space-y-10">
            <section>
              <h2 className="display text-[28px] font-bold mb-4">Steps</h2>
              <ol className="space-y-4">
                {v.guide.steps.map((step, i) => (
                  <li key={step} className="grid grid-cols-[2.5rem_1fr] gap-2">
                    <span className="display text-[28px] font-extrabold text-ultra leading-none" aria-hidden>{i + 1}</span>
                    <span className="text-[15px]">{step}</span>
                  </li>
                ))}
              </ol>
            </section>

            <section>
              <h2 className="display text-[28px] font-bold mb-3">What farming here costs</h2>
              <table className="tbl max-w-lg">
                <thead><tr><th>Per $1M of volume</th><th className="r">Fees</th></tr></thead>
                <tbody>
                  <tr><td>All maker orders</td><td className={`r num ${v.makerFeeBps < 0 ? "paid" : ""}`}>{usd(costPerMillion(v.makerFeeBps), false)}</td></tr>
                  <tr><td>All taker orders</td><td className="r num">{usd(costPerMillion(v.takerFeeBps), false)}</td></tr>
                  <tr><td>Half and half</td><td className="r num">{usd(costPerMillion((v.makerFeeBps + v.takerFeeBps) / 2), false)}</td></tr>
                </tbody>
              </table>
              <p className="text-[13px] muted mt-2 measure">Fees only. Spread, slippage and adverse selection come on top; the MM planner estimates those against the live book.</p>
              {v.guide.costTips.length > 0 && <ul className="mt-4 list-disc pl-5 space-y-1.5 text-[15px]">{v.guide.costTips.map((t) => <li key={t}>{t}</li>)}</ul>}
            </section>

            <section>
              <h2 className="display text-[28px] font-bold mb-3">Risks</h2>
              <ul className="list-disc pl-5 space-y-1.5 text-[15px] measure">{v.guide.risks.map((t) => <li key={t}>{t}</li>)}</ul>
            </section>
          </div>

          <aside className="space-y-6">
            <div className="panel p-5">
              <dl className="grid grid-cols-[8rem_1fr] gap-y-2.5 text-[14px]">
                {facts.map(([k, val]) => (
                  <div key={k} className="contents"><dt className="muted">{k}</dt><dd className="num">{val}</dd></div>
                ))}
              </dl>
              <a className="btn mt-5 w-full justify-center" href={link.href} target="_blank" rel={link.isReferral ? "sponsored noopener" : "noopener"}>
                Open {v.name}{link.isReferral ? " (referral link)" : ""}
              </a>
              {v.docs && <a className="link block mt-3 text-[14px]" href={v.docs} target="_blank" rel="noopener">Venue documentation</a>}
              <ReferralDisclosure className="mt-4" />
            </div>

            {feed && (
              <div className="panel p-5">
                <h2 className="font-semibold">Funding now, per hour</h2>
                <p className="text-[13px] muted mb-3">{feed.source === "live" ? "Live from the venue's public API." : "Demo numbers."} Settles every {v.fundingIntervalHours}h.</p>
                <table className="tbl">
                  <tbody>
                    {SNAPSHOT_SYMBOLS.map((sym) => {
                      const m = feed.markets.find((x) => x.symbol === sym);
                      if (!m) return null;
                      return (
                        <tr key={sym}>
                          <td className="font-medium">{sym}</td>
                          <td className={`r num ${m.fundingHourly >= 0 ? "" : "pay"}`}>{signedPct(m.fundingHourly, 4)}</td>
                          <td className="r num muted">{signedPct(m.fundingHourly * 8760, 1)} APR</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
                <a className="link block mt-3 text-[14px]" href={`${urls.arb}/?farm=${v.id}`}>Find carry trades that farm {v.name}</a>
              </div>
            )}
            <p className="text-[13px] muted">Facts as of {VENUES_AS_OF}{v.check ? ". Some fields here are unverified against the venue's docs; check before trading." : "."}</p>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
