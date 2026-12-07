"use client";
import { useEffect, useState } from "react";

interface Limits { maxInventoryUsd: number; maxDailyLossUsd: number; maxOpenOrders: number; maxQuoteAgeSec: number; maxDeviationBps: number; pauseOnFundingAbovePctH: number }
const KEY = "paas.mm.risk.v1";
const DEFAULTS: Limits = { maxInventoryUsd: 5000, maxDailyLossUsd: 250, maxOpenOrders: 10, maxQuoteAgeSec: 20, maxDeviationBps: 50, pauseOnFundingAbovePctH: 0.01 };
const HELP: Record<keyof Limits, [string, string]> = {
  maxInventoryUsd: ["Inventory limit (USD)", "Stop quoting the side that grows the position past this."],
  maxDailyLossUsd: ["Daily loss limit (USD)", "Cancel everything and stop for the day when realized + unrealized loss hits this."],
  maxOpenOrders: ["Max open orders", "Refuse to place more than this many resting orders."],
  maxQuoteAgeSec: ["Max quote age (s)", "Cancel quotes the bot hasn't refreshed within this time (stale data guard)."],
  maxDeviationBps: ["Max price deviation (bp)", "Pause if the venue's mid moves this far from a reference venue (oracle or feed failure)."],
  pauseOnFundingAbovePctH: ["Pause above funding (%/h)", "Stop holding inventory when funding against you is above this per hour."],
};

const newKey = () => `kill-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

export function RiskPanel({ executionEnabled }: { executionEnabled: boolean }) {
  const [l, setL] = useState<Limits>(DEFAULTS);
  const [saved, setSaved] = useState("");
  const [kill, setKill] = useState<{ state: "armed" | "sending" | "tripped"; msg: string }>({ state: "armed", msg: "" });
  useEffect(() => { try { const raw = localStorage.getItem(KEY); if (raw) setL({ ...DEFAULTS, ...JSON.parse(raw) }); } catch { /* ignore */ } }, []);

  async function trip() {
    setKill({ state: "sending", msg: "" });
    try {
      const r = await fetch("/api/kill-switch", { method: "POST", headers: { "content-type": "application/json", "idempotency-key": newKey() }, body: JSON.stringify({ scope: "all", reason: "manual" }) });
      const j = await r.json().catch(() => ({}));
      setKill({ state: r.ok ? "tripped" : "armed", msg: j.message ?? j.error ?? `HTTP ${r.status}` });
    } catch {
      setKill({ state: "armed", msg: "Could not reach the server. If anything is running, revoke the key on the venue directly." });
    }
  }

  return (
    <div className="grid lg:grid-cols-[1.4fr_1fr] gap-8">
      <form className="panel p-5 grid gap-4" onSubmit={(e) => { e.preventDefault(); localStorage.setItem(KEY, JSON.stringify(l)); setSaved("Limits saved in this browser."); }}>
        <h2 className="font-semibold text-[17px]">Risk limits</h2>
        <div className="grid sm:grid-cols-2 gap-4">
          {(Object.keys(HELP) as (keyof Limits)[]).map((k) => (
            <div key={k}>
              <label className="lbl" htmlFor={k}>{HELP[k][0]}</label>
              <input id={k} type="number" step="any" min={0} value={l[k]} onChange={(e) => { setL({ ...l, [k]: Math.max(0, Number(e.target.value)) }); setSaved(""); }} className="field num" />
              <p className="text-[12px] muted mt-1">{HELP[k][1]}</p>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4">
          <button className="btn">Save limits</button>
          <p role="status" className="text-[14px] paid">{saved}</p>
        </div>
        <p className="text-[12.5px] muted">When live quoting ships these limits are enforced server-side, on every order, before anything is sent. Browser copies are only your draft.</p>
      </form>

      <div className="panel p-6 border-2 !border-ink">
        <h2 className="display text-[30px] font-bold">Kill switch</h2>
        <p className="mt-2 text-[15px] measure">Cancels every open order on every venue and stops all automation for your account. It is always allowed, even when execution is off, and every press is logged.</p>
        <button
          type="button"
          onClick={trip}
          disabled={kill.state === "sending"}
          className="mt-5 w-full rounded-lg bg-pay text-white font-bold text-[18px] py-4 hover:brightness-110 disabled:opacity-60"
        >
          {kill.state === "sending" ? "Stopping..." : kill.state === "tripped" ? "Stopped. Press again to re-send" : "Stop everything"}
        </button>
        <p role="status" aria-live="assertive" className="mt-3 text-[14px]">{kill.msg}</p>
        <p className="mt-4 text-[13px] muted">Execution is {executionEnabled ? "flagged on" : "off"} on this deployment, so there is nothing running to stop yet. You can always revoke your key on the venue itself; that works even if this site is down.</p>
      </div>
    </div>
  );
}
