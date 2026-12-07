import { PageTitle, SiteFooter, SiteHeader } from "@/shared/ui";
import { env } from "@/env";

export const dynamic = "force-dynamic";

const STEPS = [
  ["You create a key on the venue", "A Hyperliquid agent wallet, or an API key elsewhere, scoped to trading only. Keys that can withdraw or transfer are rejected."],
  ["The key is sealed before it is stored", "Encrypted server-side with a per-user data key (envelope encryption, key-management service holds the master key). Never stored in your browser in plain text, never logged, never returned by any API."],
  ["You approve a trade", "Both legs, sizes, limit prices and max slippage are shown. Nothing is sent without your click, or a rule you set explicitly."],
  ["Idempotency key and audit row first", "The request is claimed with an idempotency key and written to the audit log before any order leaves. A retry with the same key does nothing."],
  ["Legs are sent with guards", "Limit orders with a price cap; if one leg fills and the other doesn't within the timeout, the filled leg is unwound and you're told."],
  ["Kill switch", "One button cancels open orders and stops all automation for your account. It also revokes nothing on the venue: you can always revoke the key there yourself."],
];

export default function Execution() {
  return (
    <>
      <SiteHeader current="arb" />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="How execution will work">
          Execution is {env.EXECUTION_ENABLED ? "flagged on but not implemented" : "switched off"} on this deployment. This is the design it will follow. We never take custody: funds stay in your
          venue accounts, and the only thing we could ever hold is a trade-only key you can revoke at any time.
        </PageTitle>
        <ol className="grid md:grid-cols-2 gap-x-12 gap-y-8 max-w-5xl">
          {STEPS.map(([t, b], i) => (
            <li key={t} className="relative pl-12">
              <span className="display absolute left-0 top-0 text-[34px] font-extrabold leading-none text-ultra" aria-hidden>{i + 1}</span>
              <h2 className="font-semibold text-[17px]">{t}</h2>
              <p className="muted mt-1 text-[15px]">{b}</p>
            </li>
          ))}
        </ol>
        <p className="mt-10 text-[14px] muted measure">Prefer to hold your own keys? The same executor will be available to self-host, so keys never leave your machine.</p>
      </main>
      <SiteFooter />
    </>
  );
}
