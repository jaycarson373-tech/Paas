"use client";
import { useState } from "react";

/** Calls the checkout stub. With billing off the button is disabled and points to the waitlist. */
export function CheckoutButton({ tier, enabled }: { tier: "arb" | "desk"; enabled: boolean }) {
  const [msg, setMsg] = useState("");
  if (!enabled) return <a href="#waitlist" className="btn-quiet">Join the waitlist</a>;
  return (
    <div>
      <button
        className="btn"
        onClick={async () => {
          const r = await fetch("/api/checkout", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ tier }) });
          const j = await r.json().catch(() => ({}));
          setMsg(j.error ?? "Redirecting...");
          if (j.url) window.location.href = j.url;
        }}
      >
        Subscribe
      </button>
      {msg && <p className="text-[13px] muted mt-2" role="status">{msg}</p>}
    </div>
  );
}
