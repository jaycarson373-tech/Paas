# Competitor notes

Researched 2026-12-06 with web search and fetch. Some pages could not be fetched directly from the research
environment; where that happened it says so, and the notes rely on search results and third-party data instead.
We study these products to find gaps. We do not copy their names, copy, design or code.

## 1. arbxyz.com: funding and price-spread arb scanner

Sources: https://arbxyz.com (fetched 2026-12-06), https://arbxyz.com/pricing (fetched 2026-12-06).

**What it does**
- Funding-rate board and a separate price-spread board, a combined funding + spread chart, and a funding backtest page.
- Exchange list showed 38 venues on 2026-12-06, a mix of CEXs (Binance, Bybit, MEXC, Bitget, Gate, Kraken, Deribit and others)
  and perp DEXs (Hyperliquid, Lighter, Pacifica, Paradex, edgeX, GRVT, Extended, Aster, ApeX, Variational and others), plus
  Polymarket. Filters for crypto vs RWA.
- The page doesn't describe its methodology: how spreads are computed, whether fees or slippage are netted, or how the backtest works.

**Pricing** (pricing page, 2026-12-06)
| Plan | Price | Main features |
|---|---|---|
| Free | $0 | Funding and spread boards, 1-minute updates, charts 1m-4h, funding backtest, 15 days history |
| Premium | $22.50/mo (shown as $67.50 per 3 months) | Live boards up to every second, 30s charts, 2 months history, Telegram alerts, 10 custom chart alerts, coin muting |
| Pro | $54/mo ($162 per 3 months) | 6 months history, 1s/15s charts, 50 chart alerts, 500 alerts/day, saved layouts, index/premium charts |

One-time payment in USDT/USDC, no auto-renew; 10% off for 3 months and 20% off for a year. No referral program or free trial mentioned.

**Monetization**: subscriptions paid in stablecoins.

**Weaknesses and our angle**
- **Mixed settlement intervals.** The brief flags that it compares raw funding rates across venues that settle every 1h, 4h and 8h.
  A raw 8h rate of 0.06% looks larger than a 1h rate of 0.01%, but per hour it pays less (0.0075%/h vs 0.01%/h). Ranking on raw
  rates puts some trades in the wrong order and some in the wrong direction. **Ours divides every rate by its interval first**
  (`apps/arb/src/lib/normalize.ts`, covered by tests) and flags mixed-clock pairs.
- No visible net-of-cost ranking. We charge taker fees plus spread and slippage (book walk at the user's size) and show breakeven hours.
- Snapshot ranking. We rank conservatively on min(snapshot, realized 24h) and show realized 7d.
- No points angle. Our points mode highlights pairs with one leg on the venue you're farming and keeps mildly negative-carry pairs that buy points cheaply.
- No execution path. Ours has a documented non-custodial execution design (disabled for now).
- Wider CEX coverage is their strength; we cover fewer venues (DEX-first, public keyless endpoints only).

## 2. perpdexlist / perpsdexlist: directory plus points and airdrop guides

Sources: direct fetch of perpdexlist.com was blocked from the research environment on 2026-12-06 (URL not reached). Search on
2026-12-06 returned no indexed page for that domain. Notes below come from the brief and from comparable directories found in search:
- nftcalendar.io/perps: a directory of perp DEXs with chain, launch year and status.
- intercom.help/cryptoreferralcodes "Best Perp DEX for Airdrops 2026" (retrieved 20 Aug 2026 by its author): lists live points programs
  (Paradex Season 3 XP, Extended, Pacifica), referral codes on each venue, and notes Drift rebranded to Velocity after an April 2026 exploit.
- airdrops.io perp DEX tier list, oakresearch.io farming guide, Stacy Muur's 2026 perp DEX airdrop guide (via TechFlow/Odaily).

**Pattern**: venue list, fee and chain facts, points status, step-by-step farm guides, monetized by referral links.

**Weaknesses of the category and our angle**
- Static content goes stale fast (points seasons change monthly). We keep an `as of` date on every venue, mark unverified fields,
  and pull volume/OI from DefiLlama live when enabled.
- Referral disclosure is often thin. We show a disclosure next to every referral link and in the footer, use `rel="sponsored"`, and never
  rank by referral payout.
- Directories rarely show **funding clock** or **cost per $1M volume**. Ours shows both and links each venue to the arb scanner in points mode.

## 3. Vesper (cipherscore.com/vesper): automated market making

Sources: direct fetch of cipherscore.com/vesper was blocked from the research environment on 2026-12-06 (URL not reached).
DefiLlama lists the product as "Vesper by SypherScore" (https://defillama.com/protocol/vesper-by-sypherscore, fetched 2026-12-06),
so the brand may be spelled SypherScore.

**What we could confirm (DefiLlama, 2026-12-06)**
- Operates on Hyperliquid L1 only.
- Earns Hyperliquid **builder-code fees** on perp trades placed through it; all kept as revenue.
- Perp volume: about $50.8M over 30 days, $6.9M over 7 days, $267M cumulative. Fees/revenue: about $1.1k over 30 days, $4.8k cumulative.
  That implies a very small builder fee per $1M of volume.

**Inferred model**: a market-making / volume bot for points and volume farmers on Hyperliquid, monetized per trade through builder codes
instead of subscriptions. Comparable products found in search: TreadFi (market-maker bot for points farming, own points season),
HyperFlash (no-code MM, delta-neutral, grid and DCA bots on Hyperliquid).

**Weaknesses and our angle**
- Single venue. Points programs are on other venues now (Pacifica, Extended, Paradex). Ours plans across venues and compares cost per $1M.
- No visible points accounting. Ours logs weekly points per venue and fits points against volume, maker volume, OI, fees and active days.
- Unknown custody details. Ours documents a trade-only key model, kill switch, idempotency and audit before any order.
- Their builder-code model is worth copying as a *pricing idea* for our execution layer later (per-trade fee instead of, or on top of, subscription).

## Pricing implications
- arbxyz anchors scanner pricing around $22-54/mo. We set Arb at $25/mo and Desk (Arb + MM) at $59/mo, free directory as the funnel.
- Consider stablecoin one-time payments like arbxyz for crypto-native buyers (Stripe stubbed for now).
- Builder-code or referral revenue can subsidize the free tier.
