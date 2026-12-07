import { PageTitle, SiteFooter, SiteHeader } from "@/shared/ui";
import { SubNav } from "@/components/SubNav";

export const dynamic = "force-static";

const RULES: [string, string][] = [
  ["Bring your own key, scoped to trading", "On Hyperliquid, approve an agent wallet: it can place and cancel orders but cannot withdraw. Elsewhere, create an API key with trade permission only. Keys that can withdraw or transfer are refused."],
  ["Never in your browser in plain text", "Keys are typed into a form that posts straight to the server over TLS. They are not kept in localStorage, cookies, URLs or client state after submission."],
  ["Encrypted at rest", "Envelope encryption: each user gets a data key, the data key is wrapped by a master key held in a key-management service, and only the executor process can unwrap it at order time."],
  ["Never logged, never returned", "No API returns a key, even masked beyond the last 4 characters. Logs redact request bodies on key routes."],
  ["Separated from the website", "The executor runs as its own service (Railway), not inside the web app, with its own credentials and no inbound public traffic."],
  ["Revocable by you, anywhere", "Revoke the agent wallet or API key on the venue at any time. That works even if this site is down, and it's the first thing to do if you suspect a problem."],
  ["Self-host option", "Run the executor on your own machine with keys in your own keychain. The web app then only shows plans and logs."],
  ["Every action is audited", "Order and kill-switch requests carry an idempotency key and are written to an audit log before anything is sent."],
];

export default function Security() {
  return (
    <>
      <SiteHeader current="mm" />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="How your keys would be handled">
          Live quoting is off and no keys are accepted today. This is the security model it will follow. We never hold your funds; at most we would hold a trade-only key you can
          revoke.
        </PageTitle>
        <SubNav current="/security" />
        <dl className="grid md:grid-cols-2 gap-x-12 gap-y-7 max-w-5xl">
          {RULES.map(([t, b]) => (
            <div key={t}>
              <dt className="font-semibold text-[17px]">{t}</dt>
              <dd className="muted mt-1 text-[15px]">{b}</dd>
            </div>
          ))}
        </dl>
      </main>
      <SiteFooter />
    </>
  );
}
