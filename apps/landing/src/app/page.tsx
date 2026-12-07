import { BRAND } from "@/shared/brand";
import { HourRuler } from "@/shared/HourRuler";
import { SiteFooter, SiteHeader } from "@/shared/ui";
import { productUrls } from "@/shared/urls";
import { VENUES, VENUES_AS_OF } from "@/shared/venues";
import { CheckoutButton } from "@/components/CheckoutButton";
import { WaitlistForm } from "@/components/WaitlistForm";
import { env } from "@/env";
import { TIERS } from "@/lib/pricing";

export const dynamic = "force-dynamic";

// Illustrative rates for the hero, chosen so all three are similar per hour.
const RULER = [
  { label: "Hyperliquid", intervalHours: 1, rawRate: 0.0001 },
  { label: "EdgeX", intervalHours: 4, rawRate: 0.0004 },
  { label: "Paradex", intervalHours: 8, rawRate: 0.0006 },
];

export default function Home() {
  const urls = productUrls();
  const livePoints = VENUES.filter((v) => v.points.status === "live" || v.points.status === "pre-deposit").length;
  const steps = [
    { key: "directory" as const, verb: "Pick your venues", price: "Free", body: `Fees, funding clock, points season and token status for ${VENUES.length} perp venues, with a farm guide for each. ${livePoints} have a live or pre-deposit points program right now.` },
    { key: "arb" as const, verb: "Find carry that pays you to farm", price: "Paid", body: "Every cross-venue funding and price spread, converted to per-hour rates, then charged for fees and slippage at your size. Points mode highlights pairs with one leg on the venue you're farming." },
    { key: "mm" as const, verb: "Farm volume at a known cost", price: "Paid", body: "Set spread, skew, size and inventory limits, paper-trade against the book, and see cost per $1M of volume. Log weekly points to learn what each venue actually rewards." },
  ];

  return (
    <>
      <SiteHeader current="landing" />
      <main>
        {/* Hero: the hour ruler is the argument */}
        <section className="mx-auto max-w-7xl px-4 sm:px-6 pt-12 sm:pt-20 pb-16 grid lg:grid-cols-[1fr_1.1fr] gap-12 items-start">
          <div>
            <h1 className="display text-[46px] sm:text-[68px] font-bold">Funding settles on different clocks. Compare it on one.</h1>
            <p className="mt-6 text-[17px] text-muted measure">
              {BRAND.umbrella.name} is three tools for perp traders and points farmers: a free venue directory, a scanner that compares every venue&apos;s funding per hour,
              and a market-making planner for farming volume. Your funds and keys stay with you.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <a className="btn" href={urls.directory}>Open the free directory</a>
              <a className="btn-quiet" href="#waitlist">Join the waitlist for Arb and MM</a>
            </div>
          </div>
          <div className="panel p-5 sm:p-7">
            <HourRuler rows={RULER} />
            <p className="mt-6 text-[14px] text-muted measure">
              Quoted as each venue reports it, the 8-hour venue looks six times richer than the hourly one. Per hour it pays less. Scanners that compare raw rates
              across 1h, 4h and 8h venues rank these trades backwards. Ours divides by the settlement interval first. Rates shown are illustrative.
            </p>
          </div>
        </section>

        {/* Funnel: a real sequence, so numbered */}
        <section className="border-y border-rule bg-raised">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
            <h2 className="display text-[34px] sm:text-[42px] font-bold mb-10">How the three tools connect</h2>
            <ol className="grid md:grid-cols-3 gap-10">
              {steps.map((s, i) => (
                <li key={s.key} className="relative pl-14">
                  <span className="display absolute left-0 top-0 text-[44px] font-extrabold leading-none text-ultra" aria-hidden>{i + 1}</span>
                  <h3 className="text-[19px] font-semibold">{s.verb}</h3>
                  <p className="text-[14px] text-muted mt-1">
                    {BRAND.products[s.key].name}, {s.price.toLowerCase()}
                  </p>
                  <p className="mt-3 text-[15px]">{s.body}</p>
                  <a className="link mt-3 inline-block text-[14px]" href={urls[s.key]}>Open {BRAND.products[s.key].short}</a>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
          <h2 className="display text-[34px] sm:text-[42px] font-bold">Pricing</h2>
          <p className="mt-2 text-muted measure">
            Monthly, in US dollars. Annual plans get two months free. {env.BILLING_ENABLED ? "" : "Paid plans aren't open yet: join the waitlist and we'll email you when they are."}
          </p>
          <div className="mt-8 overflow-x-auto">
            <table className="tbl min-w-[720px]">
              <thead>
                <tr>
                  <th className="w-1/4">Plan</th>
                  {TIERS.map((t) => <th key={t.id}>{t.name}</th>)}
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td className="muted">Price</td>
                  {TIERS.map((t) => (
                    <td key={t.id}>
                      <span className="display text-[34px] font-bold">${t.priceUsdMonthly}</span>
                      <span className="muted"> / month</span>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td className="muted">Best for</td>
                  {TIERS.map((t) => <td key={t.id}>{t.forWho}</td>)}
                </tr>
                <tr>
                  <td className="muted">Includes</td>
                  {TIERS.map((t) => (
                    <td key={t.id}>
                      <ul className="space-y-1.5 text-[14px] list-disc pl-4">{t.includes.map((x) => <li key={x}>{x}</li>)}</ul>
                    </td>
                  ))}
                </tr>
                <tr>
                  <td />
                  {TIERS.map((t) => (
                    <td key={t.id}>{t.id === "free" ? <a className="btn-quiet" href={urls.directory}>Use it now</a> : <CheckoutButton tier={t.id} enabled={env.BILLING_ENABLED} />}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Non-custodial */}
        <section id="custody" className="border-y border-rule bg-raised">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16 grid lg:grid-cols-2 gap-12">
            <div>
              <h2 className="display text-[34px] sm:text-[42px] font-bold">We never hold your money</h2>
              <p className="mt-4 measure">
                Your funds stay in your own account on each venue. The directory and scanner only read public market data. Order execution is switched off today.
                When it ships, it will work only through keys you create on the venue with trading permission and no withdrawal rights.
              </p>
            </div>
            <dl className="grid gap-5 text-[15px]">
              <div>
                <dt className="font-semibold">What we can see</dt>
                <dd className="text-muted">Public prices, funding and order books. If you log points, the numbers you type in.</dd>
              </div>
              <div>
                <dt className="font-semibold">What we can never do</dt>
                <dd className="text-muted">Withdraw, transfer or move funds between your accounts. Venue agent and API keys can be scoped to block that, and we'll only accept keys scoped that way.</dd>
              </div>
              <div>
                <dt className="font-semibold">Where keys would live</dt>
                <dd className="text-muted">Encrypted at rest on the server with a per-user key, never in your browser in plain text, never in logs. Or keep them on your own machine and run the executor yourself.</dd>
              </div>
              <div>
                <dt className="font-semibold">Before any order</dt>
                <dd className="text-muted">Every order carries an idempotency key and is written to an audit log before it is sent, so a retry can&apos;t double-fill and every action can be traced.</dd>
              </div>
            </dl>
          </div>
        </section>

        {/* Waitlist */}
        <section id="waitlist" className="mx-auto max-w-7xl px-4 sm:px-6 py-16 grid lg:grid-cols-[1fr_1.2fr] gap-12">
          <div>
            <h2 className="display text-[34px] sm:text-[42px] font-bold">Get early access</h2>
            <p className="mt-3 text-muted measure">The directory is open now. Arb and MM open to the waitlist first. One email at launch, no newsletter.</p>
          </div>
          <WaitlistForm />
        </section>

        {/* Risk */}
        <section id="risk" className="border-t border-rule">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 py-16">
            <h2 className="display text-[34px] sm:text-[42px] font-bold">Risks you should know</h2>
            <ul className="mt-6 grid md:grid-cols-2 gap-x-12 gap-y-4 text-[15px] max-w-5xl">
              <li><strong>Leverage.</strong> Perpetual futures are leveraged. Losses can exceed what you expect and liquidations happen fast.</li>
              <li><strong>Hedges break.</strong> A delta-neutral pair can lose money if one leg is liquidated, a venue halts, or funding flips.</li>
              <li><strong>Points may be worth nothing.</strong> Venues can change formulas, exclude farmed volume, or never launch a token.</li>
              <li><strong>Venue risk.</strong> Smart-contract bugs, oracle failures, bridge hacks and operator decisions can freeze or lose funds.</li>
              <li><strong>Data can be wrong.</strong> Our numbers come from public endpoints and our own model. Check the venue before acting. Demo data is always labelled.</li>
              <li><strong>Not advice.</strong> Nothing here is financial, investment, tax or legal advice. You are responsible for whether trading is legal where you live.</li>
              <li><strong>Taxes.</strong> Funding payments, points and airdrops can be taxable. In Canada, ask a tax professional how they apply to you.</li>
              <li><strong>Referrals.</strong> Some directory links are referral links. We may earn a share of fees from sign-ups through them; it never changes what you pay beyond the venue&apos;s terms or how venues are ranked.</li>
            </ul>
            <p className="mt-8 text-[13px] text-muted">Venue data as of {VENUES_AS_OF}.</p>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
