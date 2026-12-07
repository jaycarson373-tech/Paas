import { venueLink } from "@/shared/referrals";
import { PageTitle, ReferralDisclosure, SiteFooter, SiteHeader } from "@/shared/ui";
import { productUrls } from "@/shared/urls";
import { VENUES, VENUES_AS_OF, type PointsStatus } from "@/shared/venues";
import { SubNav } from "@/components/SubNav";
import { feePct, POINTS_LABEL, TOKEN_LABEL } from "@/lib/labels";

export const dynamic = "force-dynamic";

const ORDER: { status: PointsStatus; title: string; blurb: string }[] = [
  { status: "live", title: "Live programs", blurb: "Points are being awarded now." },
  { status: "pre-deposit", title: "Pre-deposit", blurb: "You lock capital before trading opens. Read the withdrawal terms first." },
  { status: "unclear", title: "Unconfirmed", blurb: "Has run a program before; we couldn't confirm the current season." },
  { status: "ended", title: "Ended", blurb: "Program closed, usually after a token launch." },
  { status: "none", title: "No program", blurb: "No points program we know of." },
];

export default function PointsTracker() {
  const urls = productUrls();
  return (
    <>
      <SiteHeader current="directory" />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="Points tracker">
          Which venues are paying points, what stage they&apos;re in, and whether a token exists yet. As of {VENUES_AS_OF}. Points are promises, not money: venues can change
          the rules or never launch a token. Log your own weekly results in the <a className="link" href={urls.mm}>MM planner</a> to see what each venue actually rewards.
        </PageTitle>
        <SubNav current="/points" />
        <div className="space-y-12">
          {ORDER.map(({ status, title, blurb }) => {
            const vs = VENUES.filter((v) => v.points.status === status);
            if (!vs.length) return null;
            return (
              <section key={status}>
                <div className="flex items-baseline gap-3 flex-wrap">
                  <h2 className="display text-[30px] font-bold">{title}</h2>
                  <span className="muted text-[14px]">{vs.length} venue{vs.length > 1 ? "s" : ""}. {blurb}</span>
                </div>
                <div className="panel overflow-x-auto mt-4">
                  <table className="tbl min-w-[820px]">
                    <thead><tr><th>Venue</th><th>Season / stage</th><th>Notes</th><th>Token</th><th className="r">Maker / taker</th><th /></tr></thead>
                    <tbody>
                      {vs.map((v) => {
                        const link = venueLink(v.id, v.website);
                        return (
                          <tr key={v.id} className={status === "live" ? "marked" : undefined}>
                            <td className="font-semibold"><a className="link" href={`/venue/${v.id}`}>{v.name}</a><div className="text-[12.5px] muted font-normal">{v.chain}</div></td>
                            <td>{v.points.season ?? POINTS_LABEL[v.points.status]}</td>
                            <td className="text-[14px] muted max-w-[22rem]">{v.points.note ?? ""}</td>
                            <td>{TOKEN_LABEL[v.token.status]}{v.token.symbol ? ` (${v.token.symbol})` : ""}</td>
                            <td className="r num whitespace-nowrap">{feePct(v.makerFeeBps)} / {feePct(v.takerFeeBps)}</td>
                            <td className="whitespace-nowrap"><a className="link" href={link.href} target="_blank" rel={link.isReferral ? "sponsored noopener" : "noopener"}>Visit{link.isReferral ? " (referral)" : ""}</a></td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            );
          })}
        </div>
        <ReferralDisclosure className="mt-8" />
      </main>
      <SiteFooter />
    </>
  );
}
