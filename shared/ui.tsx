import type { ReactNode } from "react";
import { BRAND, type ProductKey } from "./brand";
import { productUrls } from "./urls";

const NAV: ProductKey[] = ["directory", "arb", "mm"];

export function Wordmark({ product }: { product: ProductKey }) {
  const p = BRAND.products[product];
  return (
    <span className="inline-flex items-baseline gap-2">
      <span className="display text-[26px] font-extrabold">{BRAND.umbrella.name}</span>
      {product !== "landing" && <span className="display text-[20px] font-normal text-muted">{p.short}</span>}
    </span>
  );
}

/** One header across all apps: wordmark, product switcher, data-source badge. */
export function SiteHeader({ current, badge }: { current: ProductKey; badge?: ReactNode }) {
  const urls = productUrls();
  return (
    <header className="border-b border-rule bg-paper/95 backdrop-blur sticky top-0 z-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 h-14 flex items-center gap-4 sm:gap-8">
        <a href={urls.landing} aria-label={`${BRAND.umbrella.name} home`} className="shrink-0">
          <Wordmark product={current} />
        </a>
        <nav aria-label="Products" className="flex gap-1 sm:gap-4 text-[14px] overflow-x-auto">
          {NAV.map((k) => (
            <a
              key={k}
              href={urls[k]}
              aria-current={k === current ? "page" : undefined}
              className={`px-1.5 py-1 border-b-2 ${k === current ? "border-ink font-semibold" : "border-transparent text-muted hover:text-ink"}`}
            >
              {BRAND.products[k].short}
            </a>
          ))}
        </nav>
        <div className="ml-auto shrink-0">{badge}</div>
      </div>
    </header>
  );
}

/** Data-source badge. Demo data is never presented as live. */
export function DataBadge({ source, errors = [] }: { source: "live" | "demo" | "mixed"; errors?: string[] }) {
  const title =
    source === "live"
      ? "Live public market data, fetched server-side."
      : `Demo data generated for illustration. ${errors.length ? `Live fetch failed: ${errors.join("; ")}` : "Set LIVE_DATA_ENABLED=true to fetch public venue data."}`;
  return (
    <span className={`pill ${source === "live" ? "pill-paid" : "pill-marker"}`} title={title}>
      <span aria-hidden className={`inline-block size-1.5 rounded-full ${source === "live" ? "bg-paid" : "bg-ink"}`} />
      {source === "live" ? "Live data" : source === "mixed" ? "Partly demo data" : "Demo data"}
    </span>
  );
}

export function ReferralDisclosure({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[13px] text-muted measure ${className}`}>
      Some venue links are referral links. If you sign up through one, {BRAND.umbrella.name} may earn a share of your fees and you may get a fee discount
      or points boost from the venue. It never changes what you pay beyond the venue&apos;s own terms, and it does not affect how venues are listed or ranked.
    </p>
  );
}

export function RiskNote({ className = "" }: { className?: string }) {
  return (
    <p className={`text-[13px] text-muted measure ${className}`}>
      Perpetual futures are leveraged and can lose more than you expect, fast. Nothing here is financial advice or a recommendation to trade. Data can be wrong
      or late; check the venue before acting. {BRAND.umbrella.name} never holds your funds or your keys.
    </p>
  );
}

export function SiteFooter({ children }: { children?: ReactNode }) {
  const urls = productUrls();
  return (
    <footer className="border-t border-rule mt-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 py-10 grid gap-6 sm:grid-cols-[1fr_auto]">
        <div className="space-y-3">
          <Wordmark product="landing" />
          <p className="text-[13px] text-muted">{BRAND.umbrella.long}. {BRAND.umbrella.tagline}</p>
          {children}
          <RiskNote />
        </div>
        <nav aria-label="Footer" className="flex sm:flex-col gap-3 text-[14px]">
          <a className="link" href={urls.landing}>Home</a>
          <a className="link" href={urls.directory}>Directory</a>
          <a className="link" href={urls.arb}>Arb scanner</a>
          <a className="link" href={urls.mm}>MM planner</a>
          <a className="link" href={`${urls.landing}/#risk`}>Risks</a>
        </nav>
      </div>
    </footer>
  );
}

export function PageTitle({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="mb-6 sm:mb-8">
      <h1 className="display text-[40px] sm:text-[52px] font-bold">{title}</h1>
      {children && <div className="mt-3 text-[16px] text-muted measure">{children}</div>}
    </div>
  );
}
