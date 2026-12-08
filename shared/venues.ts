/**
 * Venue registry: the one table every app reads (directory rows, arb fee model, mm cost model).
 * Values are a desk snapshot as of VENUES_AS_OF. Fees are base-tier, before referral or volume discounts.
 * Anything marked `check: true` was not confirmed against the venue's own docs on that date: verify before trading.
 * Funding intervals matter: the arb scanner divides every raw rate by `fundingIntervalHours` before comparing.
 */
export const VENUES_AS_OF = "2026-12-06";

export type PointsStatus = "live" | "pre-deposit" | "ended" | "none" | "unclear";
export type TokenStatus = "live" | "announced" | "none" | "unclear";
export type Model = "order book" | "RFQ" | "pool" | "hybrid";

export interface FarmGuide {
  summary: string;
  steps: string[];
  costTips: string[];
  risks: string[];
}

export interface Venue {
  id: string;
  name: string;
  chain: string;
  model: Model;
  makerFeeBps: number; // 1 bp = 0.01%. Negative = rebate.
  takerFeeBps: number;
  feeNote?: string;
  fundingIntervalHours: number; // settlement cadence; raw rate / this = hourly rate
  fundingNote?: string;
  points: { status: PointsStatus; season?: string; note?: string };
  token: { status: TokenStatus; symbol?: string; note?: string };
  /** id of a public market-data adapter in adapters.ts, if we have one */
  adapter?: AdapterId;
  /** DefiLlama protocol slugs / names to try, first match wins */
  llama: string[];
  website: string;
  docs?: string;
  check?: boolean;
  guide: FarmGuide;
}

export type AdapterId = "hyperliquid" | "pacifica" | "lighter" | "extended" | "paradex" | "backpack" | "aster";

const genericRisks = [
  "Points are discretionary. The venue can change the formula, cut wash-like volume, or never launch a token.",
  "Smart-contract, bridge, oracle and operator risk. Only deposit what you can afford to lose entirely.",
  "Funding can flip. A hedge that pays today can cost tomorrow.",
];

export const VENUES: Venue[] = [
  {
    id: "hyperliquid",
    name: "Hyperliquid",
    chain: "Hyperliquid L1",
    model: "order book",
    makerFeeBps: 1.5,
    takerFeeBps: 4.5,
    feeNote: "Tiered by 14-day volume; staking discounts available.",
    fundingIntervalHours: 1,
    fundingNote: "Paid every hour (1/8 of the 8h formula rate).",
    points: { status: "ended", season: "Seasons 1-2 closed", note: "Token already distributed. Volume here still counts for builder-code and HIP-3 deployer programs." },
    token: { status: "live", symbol: "HYPE" },
    adapter: "hyperliquid",
    llama: ["hyperliquid-perps", "hyperliquid"],
    website: "https://app.hyperliquid.xyz",
    docs: "https://hyperliquid.gitbook.io/hyperliquid-docs",
    guide: {
      summary: "The deepest venue and the usual hedge leg. Farm elsewhere, hedge here, because fees and spreads are among the lowest.",
      steps: [
        "Bridge USDC to Hyperliquid and keep a buffer for margin.",
        "Use it as the low-cost hedge leg when farming a points venue with a delta-neutral pair.",
        "Post maker orders where you can: maker fee is a third of taker.",
      ],
      costTips: ["Maker-only orders cut a round trip from about 9 bp to 3 bp.", "Hourly funding means short holds pay or earn very little funding."],
      risks: genericRisks,
    },
  },
  {
    id: "pacifica",
    name: "Pacifica",
    chain: "Solana",
    model: "hybrid",
    makerFeeBps: 1.5,
    takerFeeBps: 4,
    fundingIntervalHours: 1,
    points: { status: "live", season: "Weekly points distribution", note: "Points are awarded weekly; the venue does not say whether they convert to a token." },
    token: { status: "none" },
    adapter: "pacifica",
    llama: ["pacifica"],
    website: "https://app.pacifica.fi",
    docs: "https://docs.pacifica.fi",
    check: true,
    guide: {
      summary: "A live weekly points program on Solana. Volume and open positions both appear to matter; keep a steady weekly cadence rather than one burst.",
      steps: [
        "Deposit USDC on Solana and enter a referral code before the first trade if you have one.",
        "Run a hedged pair: long here, short on a cheap venue (or the reverse when funding favours it).",
        "Log weekly volume, fees and points in the MM points tracker to see what actually earns points.",
      ],
      costTips: ["Check the arb scanner for pairs where funding pays you to hold the farm leg."],
      risks: genericRisks,
    },
  },
  {
    id: "lighter",
    name: "Lighter",
    chain: "Ethereum (ZK rollup)",
    model: "order book",
    makerFeeBps: 0,
    takerFeeBps: 0,
    feeNote: "Zero fees on standard accounts; premium (low-latency) accounts pay small fees.",
    fundingIntervalHours: 1,
    points: { status: "ended", note: "Points seasons have closed; check the venue for any new program." },
    token: { status: "live", symbol: "LIT", note: "Verify contract address on the venue's own site." },
    adapter: "lighter",
    llama: ["lighter-perps", "lighter"],
    website: "https://app.lighter.xyz",
    docs: "https://docs.lighter.xyz",
    check: true,
    guide: {
      summary: "Zero-fee standard accounts make Lighter a cheap hedge leg. Your real cost is the bid/ask spread and latency.",
      steps: ["Deposit USDC through the official bridge.", "Use standard accounts for zero fees; accept slightly slower order handling.", "Pair against a points venue to farm the other side."],
      costTips: ["With zero fees, spread is the whole cost. Use limit orders."],
      risks: genericRisks,
    },
  },
  {
    id: "variational",
    name: "Variational",
    chain: "Arbitrum",
    model: "RFQ",
    makerFeeBps: 0,
    takerFeeBps: 0,
    feeNote: "No explicit trading fee; you pay the quoted spread.",
    fundingIntervalHours: 8,
    points: { status: "unclear", note: "Has run a points program; current season status unconfirmed." },
    token: { status: "none" },
    llama: ["variational"],
    website: "https://omni.variational.io",
    check: true,
    guide: {
      summary: "RFQ venue with no explicit fees. Cost is embedded in the quote, so compare the quote to a reference mid before trading.",
      steps: ["Connect wallet on Arbitrum and deposit USDC.", "Compare the quoted price with Hyperliquid's mid to see the real spread.", "Funding settles every 8h: divide by 8 before comparing with hourly venues."],
      costTips: ["The spread is the fee. Track it per trade."],
      risks: genericRisks,
    },
  },
  {
    id: "extended",
    name: "Extended",
    chain: "Starknet",
    model: "order book",
    makerFeeBps: 0,
    takerFeeBps: 2.5,
    fundingIntervalHours: 1,
    points: { status: "live", note: "Points program running; boosts for referrals and vault deposits reported." },
    token: { status: "none" },
    adapter: "extended",
    llama: ["extended"],
    website: "https://app.extended.exchange",
    docs: "https://api.docs.extended.exchange",
    check: true,
    guide: {
      summary: "Live points, zero maker fees and hourly funding. A strong farm leg for maker-heavy strategies.",
      steps: ["Onboard with an EVM or Starknet wallet and deposit USDC.", "Quote maker-only: zero maker fee makes two-sided quoting cheap.", "Hedge inventory on a deep venue when it drifts past your limit."],
      costTips: ["Maker fills cost nothing here; adverse selection is the cost to watch."],
      risks: genericRisks,
    },
  },
  {
    id: "paradex",
    name: "Paradex",
    chain: "Paradex Chain (Starknet appchain)",
    model: "order book",
    makerFeeBps: 0,
    takerFeeBps: 0,
    feeNote: "Zero fees for retail UI trading; API/pro tiers differ.",
    fundingIntervalHours: 8,
    fundingNote: "Funding accrues continuously; the API quotes an 8h rate.",
    points: { status: "live", season: "Season 3 XP" },
    token: { status: "unclear", symbol: "DIME", note: "Token plans announced; check status." },
    adapter: "paradex",
    llama: ["paradex"],
    website: "https://app.paradex.trade",
    docs: "https://docs.paradex.trade",
    check: true,
    guide: {
      summary: "Season 3 XP is live and retail trading is zero-fee, so the cost of farming is mostly spread and funding.",
      steps: ["Onboard and deposit USDC.", "Hold hedged positions: XP has historically rewarded open interest as well as volume.", "Funding is quoted per 8h; the scanner converts it to per hour."],
      costTips: ["Zero retail fees: farm through the UI rather than the API if fees differ for your tier."],
      risks: genericRisks,
    },
  },
  {
    id: "edgex",
    name: "EdgeX",
    chain: "EdgeX (StarkEx-based)",
    model: "order book",
    makerFeeBps: 1.2,
    takerFeeBps: 3.8,
    fundingIntervalHours: 4,
    points: { status: "unclear", note: "Has run points seasons; confirm the current one." },
    token: { status: "unclear" },
    llama: ["edgex-v2", "edgex"],
    website: "https://pro.edgex.exchange",
    check: true,
    guide: {
      summary: "4-hour funding. A raw EdgeX rate looks four times larger than the same hourly rate elsewhere; compare per hour.",
      steps: ["Deposit USDC.", "Check funding per hour in the arb scanner before choosing which side to farm.", "Prefer maker orders."],
      costTips: ["Raw 4h funding of 0.04% equals 0.01% per hour."],
      risks: genericRisks,
    },
  },
  {
    id: "grvt",
    name: "GRVT",
    chain: "ZKsync (validium)",
    model: "order book",
    makerFeeBps: -0.1,
    takerFeeBps: 4.5,
    feeNote: "Small maker rebate on base tier (check current schedule).",
    fundingIntervalHours: 8,
    points: { status: "unclear" },
    token: { status: "unclear" },
    llama: ["grvt-perps", "grvt"],
    website: "https://grvt.io",
    check: true,
    guide: {
      summary: "A maker rebate makes passive quoting slightly positive before adverse selection.",
      steps: ["Onboard and deposit.", "Quote maker-only to earn the rebate.", "Convert 8h funding to hourly before comparing."],
      costTips: ["Rebates only apply to maker fills."],
      risks: genericRisks,
    },
  },
  {
    id: "aster",
    name: "Aster",
    chain: "BNB Chain / Aster Chain",
    model: "order book",
    makerFeeBps: 1,
    takerFeeBps: 3.5,
    fundingIntervalHours: 8,
    fundingNote: "Default 8h; some pairs settle hourly. Check per market.",
    points: { status: "unclear", note: "Stage-based rewards; confirm the current stage." },
    token: { status: "live", symbol: "ASTER" },
    adapter: "aster",
    llama: ["aster-perps", "aster"],
    website: "https://www.asterdex.com",
    check: true,
    guide: {
      summary: "Mixed funding intervals per pair. Always check the specific market's cadence.",
      steps: ["Deposit on BNB Chain.", "Confirm the market's funding interval before entering a funding trade.", "Use the scanner's per-hour column, not the raw rate."],
      costTips: ["Some pairs moved to 1h settlement; the raw rate is not comparable across pairs."],
      risks: genericRisks,
    },
  },
  {
    id: "apex",
    name: "ApeX Omni",
    chain: "Multi-chain (zk)",
    model: "order book",
    makerFeeBps: 2,
    takerFeeBps: 5,
    fundingIntervalHours: 1,
    points: { status: "unclear" },
    token: { status: "live", symbol: "APEX" },
    llama: ["apex-omni", "apex-protocol"],
    website: "https://omni.apex.exchange",
    check: true,
    guide: { summary: "Multi-chain deposits; higher base fees than most farm venues.", steps: ["Deposit from a supported chain.", "Prefer maker orders."], costTips: ["At 5 bp taker, a taker round trip costs 10 bp."], risks: genericRisks },
  },
  {
    id: "backpack",
    name: "Backpack",
    chain: "Exchange (Solana ecosystem)",
    model: "order book",
    makerFeeBps: 2,
    takerFeeBps: 5,
    fundingIntervalHours: 1,
    points: { status: "unclear", note: "Has run season-based points; confirm current." },
    token: { status: "none" },
    adapter: "backpack",
    llama: ["backpack"],
    website: "https://backpack.exchange",
    docs: "https://docs.backpack.exchange",
    check: true,
    guide: { summary: "A regulated-exchange model with KYC, not a self-custody DEX. Check availability in your jurisdiction.", steps: ["Complete KYC if your region is supported.", "Deposit USDC.", "Hourly funding."], costTips: ["Fee tiers depend on volume."], risks: [...genericRisks, "Custodial: the exchange holds your funds."] },
  },
  {
    id: "drift",
    name: "Drift (Velocity)",
    chain: "Solana",
    model: "hybrid",
    makerFeeBps: -0.25,
    takerFeeBps: 3.5,
    fundingIntervalHours: 1,
    points: { status: "none", note: "Reported rebrand to Velocity after the April 2026 exploit; private beta." },
    token: { status: "live", symbol: "DRIFT" },
    llama: ["drift-trade", "drift"],
    website: "https://www.drift.trade",
    check: true,
    guide: { summary: "Status changed in 2026. Confirm the venue is open to you before depositing.", steps: ["Check the official announcement channel for current status."], costTips: [], risks: genericRisks },
  },
  {
    id: "dydx",
    name: "dYdX",
    chain: "dYdX Chain (Cosmos)",
    model: "order book",
    makerFeeBps: 1,
    takerFeeBps: 5,
    fundingIntervalHours: 1,
    points: { status: "unclear", note: "Periodic trading-reward programs." },
    token: { status: "live", symbol: "DYDX" },
    llama: ["dydx-v4", "dydx"],
    website: "https://dydx.trade",
    guide: { summary: "Mature order-book venue with hourly funding.", steps: ["Deposit USDC via Noble or a supported bridge.", "Hourly funding: comparable with Hyperliquid directly."], costTips: [], risks: genericRisks },
  },
  {
    id: "gmx",
    name: "GMX",
    chain: "Arbitrum / Avalanche",
    model: "pool",
    makerFeeBps: 4,
    takerFeeBps: 6,
    feeNote: "Position fee depends on whether the trade balances the pool.",
    fundingIntervalHours: 1,
    fundingNote: "Continuous adaptive funding plus borrow fees; shown per hour.",
    points: { status: "none" },
    token: { status: "live", symbol: "GMX" },
    llama: ["gmx-v2-perps", "gmx-v2", "gmx"],
    website: "https://app.gmx.io",
    check: true,
    guide: { summary: "Pool-based: no order book, so no maker quoting. Borrow fees add to funding.", steps: ["Include borrow fees when comparing carry."], costTips: [], risks: genericRisks },
  },
  {
    id: "ostium",
    name: "Ostium",
    chain: "Arbitrum",
    model: "pool",
    makerFeeBps: 3,
    takerFeeBps: 3,
    fundingIntervalHours: 1,
    points: { status: "unclear" },
    token: { status: "none" },
    llama: ["ostium"],
    website: "https://ostium.app",
    check: true,
    guide: { summary: "RWA-focused perps (FX, commodities, indices).", steps: ["Mind market hours on RWA pairs: funding and prices behave differently when closed."], costTips: [], risks: genericRisks },
  },
  {
    id: "avantis",
    name: "Avantis",
    chain: "Base",
    model: "pool",
    makerFeeBps: 4,
    takerFeeBps: 6,
    fundingIntervalHours: 1,
    points: { status: "unclear" },
    token: { status: "unclear" },
    llama: ["avantis"],
    website: "https://www.avantisfi.com",
    check: true,
    guide: { summary: "Pool-based perps on Base with crypto and RWA pairs.", steps: ["Check fee schedule per pair."], costTips: [], risks: genericRisks },
  },
  {
    id: "nado",
    name: "Nado",
    chain: "Ink",
    model: "order book",
    makerFeeBps: 1,
    takerFeeBps: 3.5,
    fundingIntervalHours: 1,
    points: { status: "unclear" },
    token: { status: "none" },
    llama: ["nado"],
    website: "https://nado.xyz",
    check: true,
    guide: { summary: "Newer order-book venue on Ink.", steps: ["Confirm fees and any points program in the venue docs."], costTips: [], risks: genericRisks },
  },
  {
    id: "bulk",
    name: "Bulk",
    chain: "Solana",
    model: "order book",
    makerFeeBps: 0,
    takerFeeBps: 0,
    feeNote: "Pre-launch; fees not final.",
    fundingIntervalHours: 1,
    points: { status: "pre-deposit", note: "Pre-deposit campaign reported." },
    token: { status: "none" },
    llama: ["bulk"],
    website: "https://bulk.trade",
    check: true,
    guide: { summary: "Pre-deposit stage: you lock capital before trading exists. Your cost is the opportunity cost of that capital.", steps: ["Read the pre-deposit terms: lockup, withdrawal rules, what earns points."], costTips: ["Compare with the APR you would earn running a funding arb with the same capital."], risks: [...genericRisks, "Pre-deposit contracts may lock funds until launch."] },
  },
];

export const venueById = (id: string) => VENUES.find((v) => v.id === id);
export const feeFrac = (bps: number) => bps / 1e4;
