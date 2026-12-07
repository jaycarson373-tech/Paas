# Legal notes

**Not legal advice.** These are working notes for a conversation with a Canadian lawyer (securities/fintech) and an accountant.
Rules change; Ontario and other provinces interpret crypto-asset activity actively. Verify everything before launch.

## 1. Non-custodial positioning
- PaaS never takes custody of user funds and never holds keys that can withdraw or transfer. The directory and scanner only read public data.
- Planned execution uses venue-native keys with trading permission only (e.g. Hyperliquid agent wallets, trade-only API keys). Keys with withdrawal
  rights are rejected. Keys are encrypted server-side with envelope encryption, never stored client-side in plain text, never logged.
- Execution is disabled (`EXECUTION_ENABLED=false`) in every app. Every order or kill-switch request must claim an idempotency key and write an audit
  row before acting (`shared/audit.ts`, `supabase/schema.sql`).
- Even without custody, *placing trades on a user's behalf* (or running automated strategies for them) may be treated as dealing, advising or
  portfolio management in some jurisdictions. Get advice before turning execution on. Offering a self-hosted executor (user runs it) reduces this.
- Don't describe outputs as recommendations. The UI uses "opportunity", shows costs and risks, and carries a not-advice note.

## 2. Referral disclosure
- Every referral link has a disclosure next to it and in the footer (`ReferralDisclosure` in `shared/ui.tsx`), and uses `rel="sponsored"`.
- Referral payouts must never change ranking or listing order. The directory sorts by volume, fees or name only.
- Codes live only in `shared/referrals.ts`. While a code is `PLACEHOLDER` the site links to the plain venue site, so there is no misleading link.
- Canada's Competition Act prohibits misleading representations, including undisclosed material connections in endorsements. US FTC
  endorsement guides apply to US audiences. Disclose clearly and close to the link, as done here.
- Check each venue's referral terms: some forbid paid ads on their brand name, self-referral, or referral use from restricted countries.

## 3. Canadian considerations
- **Who can use the venues.** Several perp venues restrict or geo-block Canadian (and especially Ontario) users, or require users to confirm
  they aren't in a restricted region. Directing Canadians to venues that exclude them is a risk. Consider a jurisdiction notice in the directory,
  and don't encourage VPN use to bypass venue restrictions.
- **Securities law.** The CSA and OSC have treated many crypto derivatives and crypto trading platforms as subject to securities/derivatives law.
  Perpetual futures are derivatives. Tools that only display public data are lower risk than tools that route orders or manage positions.
  Ask counsel whether the paid scanner, alerts, and especially execution trigger registration (e.g. adviser or dealer) obligations.
- **Advertising.** Ontario regulators have acted against crypto ads that target Ontario residents for unregistered platforms. Be careful with
  paid promotion of specific venues to Canadian audiences.
- **Privacy.** Waitlist and account data are personal information under PIPEDA. Publish a privacy policy, collect the minimum (email, optional
  handle), and allow deletion. Supabase region choice matters if you promise Canadian data residency.
- **Consumer protection / payments.** Stripe subscriptions to Ontario consumers: clear pricing, cancellation terms, and taxes.
- **Tax.** HST registration (13% in Ontario) once taxable revenue passes the small-supplier threshold ($30k over four quarters).
  Referral income and subscriptions are business income. Users' funding payments, points and airdrops can be taxable for them; the site
  tells them to ask a tax professional, not how to file.
- **Business structure.** Consider incorporating before taking payments or accepting execution liability; get E&O/cyber insurance quotes.

## 4. Terms of service checklist (before launch)
- No advice; information only; data can be wrong or late; demo data is labelled.
- User responsible for legality in their jurisdiction and for venue terms.
- No custody; limitation of liability; no guarantee of points or airdrops.
- Acceptable use: no wash trading or market manipulation. Points farming via self-matching can breach venue terms and market-abuse rules; the MM
  tool must not facilitate self-trading across a user's own accounts.
- Referral and affiliate disclosure (as above).
