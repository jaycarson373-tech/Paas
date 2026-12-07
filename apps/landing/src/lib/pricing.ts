export interface Tier {
  id: "free" | "arb" | "desk";
  name: string;
  priceUsdMonthly: number;
  forWho: string;
  includes: string[];
}

/** Monthly prices in USD. Annual billing: 2 months free. Billing is off until BILLING_ENABLED=true. */
export const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    priceUsdMonthly: 0,
    forWho: "Choosing where to trade or farm",
    includes: ["Full venue directory and farm guides", "Points season tracker", "Live funding snapshot", "Arb scanner preview: top 10 rows"],
  },
  {
    id: "arb",
    name: "Arb",
    priceUsdMonthly: 25,
    forWho: "Running funding or spread trades",
    includes: ["Every funding and spread opportunity, per-hour normalized", "Net APR after fees and slippage at your size", "Realized 24h and 7d funding, not just the snapshot", "Points mode for your farm venue", "Alerts (when launched)"],
  },
  {
    id: "desk",
    name: "Desk",
    priceUsdMonthly: 59,
    forWho: "Farming points with volume",
    includes: ["Everything in Arb", "MM strategy builder and paper simulation", "Cost per $1M volume by venue", "Points regression: what actually earns points", "Execution with your own keys (when launched)"],
  },
];
