/**
 * Referral links: the ONLY place referral codes live. Replace every PLACEHOLDER with your own code.
 * While a code is PLACEHOLDER the UI links to the venue's plain website (no broken referral links, no fake codes).
 * Disclosure is shown next to every referral link (see ReferralDisclosure in ui.tsx).
 */
export interface Referral {
  /** URL template; {code} is replaced with `code`. */
  template: string;
  code: string;
  /** What the user gets, as stated by the venue. Leave undefined if unsure. */
  perk?: string;
}

export const REFERRALS: Record<string, Referral> = {
  hyperliquid: { template: "https://app.hyperliquid.xyz/join/{code}", code: "PLACEHOLDER" },
  pacifica: { template: "https://app.pacifica.fi/?referral={code}", code: "PLACEHOLDER" },
  lighter: { template: "https://app.lighter.xyz/?referral={code}", code: "PLACEHOLDER" },
  variational: { template: "https://omni.variational.io/?ref={code}", code: "PLACEHOLDER" },
  extended: { template: "https://app.extended.exchange/join/{code}", code: "PLACEHOLDER" },
  paradex: { template: "https://app.paradex.trade/r/{code}", code: "PLACEHOLDER" },
  edgex: { template: "https://pro.edgex.exchange/referral/{code}", code: "PLACEHOLDER" },
  grvt: { template: "https://grvt.io/exchange/sign-up?ref={code}", code: "PLACEHOLDER" },
  aster: { template: "https://www.asterdex.com/en/referral/{code}", code: "PLACEHOLDER" },
  apex: { template: "https://omni.apex.exchange/?referralCode={code}", code: "PLACEHOLDER" },
  backpack: { template: "https://backpack.exchange/join/{code}", code: "PLACEHOLDER" },
  drift: { template: "https://app.drift.trade/ref/{code}", code: "PLACEHOLDER" },
  dydx: { template: "https://dydx.trade/r/{code}", code: "PLACEHOLDER" },
  gmx: { template: "https://app.gmx.io/#/?ref={code}", code: "PLACEHOLDER" },
  ostium: { template: "https://app.ostium.com/trade?ref={code}", code: "PLACEHOLDER" },
  avantis: { template: "https://www.avantisfi.com/referral?code={code}", code: "PLACEHOLDER" },
  nado: { template: "https://app.nado.xyz/?join={code}", code: "PLACEHOLDER" },
  bulk: { template: "https://bulk.trade/?ref={code}", code: "PLACEHOLDER" },
};

export const isPlaceholder = (r?: Referral) => !r || !r.code || r.code === "PLACEHOLDER";

/** Returns { href, isReferral }. Falls back to the plain website while the code is a placeholder. */
export function venueLink(venueId: string, website: string): { href: string; isReferral: boolean } {
  const r = REFERRALS[venueId];
  if (isPlaceholder(r)) return { href: website, isReferral: false };
  return { href: r!.template.replace("{code}", encodeURIComponent(r!.code)), isReferral: true };
}
