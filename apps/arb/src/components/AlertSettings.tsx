"use client";
import { useEffect, useState } from "react";

interface Settings { minNetApr: number; symbols: string; farmVenue: string; channel: "telegram" | "email"; destination: string; muted: string }
const KEY = "paas.arb.alerts.v1";
const DEFAULTS: Settings = { minNetApr: 20, symbols: "", farmVenue: "", channel: "telegram", destination: "", muted: "" };

/** Alert preferences. Saved in this browser only until alert delivery ships (ALERTS_ENABLED). No secrets are stored here. */
export function AlertSettings({ venues, enabled }: { venues: { id: string; name: string }[]; enabled: boolean }) {
  const [s, setS] = useState<Settings>(DEFAULTS);
  const [saved, setSaved] = useState("");
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setS({ ...DEFAULTS, ...JSON.parse(raw) }); } catch { /* ignore corrupt settings */ }
  }, []);
  const set = <K extends keyof Settings>(k: K, v: Settings[K]) => { setS((x) => ({ ...x, [k]: v })); setSaved(""); };
  return (
    <form
      className="panel p-5 grid gap-4 max-w-2xl"
      onSubmit={(e) => { e.preventDefault(); localStorage.setItem(KEY, JSON.stringify(s)); setSaved(enabled ? "Saved." : "Saved in this browser. Alerts will use these settings when delivery opens."); }}
    >
      <div className="grid sm:grid-cols-2 gap-4">
        <div>
          <label className="lbl" htmlFor="a-apr">Alert when net APR is at least (%)</label>
          <input id="a-apr" type="number" className="field num" value={s.minNetApr} onChange={(e) => set("minNetApr", Number(e.target.value))} />
        </div>
        <div>
          <label className="lbl" htmlFor="a-sym">Only these symbols (comma separated, blank for all)</label>
          <input id="a-sym" className="field" value={s.symbols} onChange={(e) => set("symbols", e.target.value.toUpperCase())} placeholder="BTC, ETH, HYPE" />
        </div>
        <div>
          <label className="lbl" htmlFor="a-farm">Also alert on points trades for</label>
          <select id="a-farm" className="field" value={s.farmVenue} onChange={(e) => set("farmVenue", e.target.value)}>
            <option value="">No farming venue</option>
            {venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
          </select>
        </div>
        <div>
          <label className="lbl" htmlFor="a-mute">Mute symbols</label>
          <input id="a-mute" className="field" value={s.muted} onChange={(e) => set("muted", e.target.value.toUpperCase())} placeholder="PUMP" />
        </div>
        <fieldset>
          <legend className="lbl">Send alerts by</legend>
          <div className="flex gap-4 text-[14px]">
            {(["telegram", "email"] as const).map((c) => (
              <label key={c} className="inline-flex items-center gap-2">
                <input type="radio" name="channel" checked={s.channel === c} onChange={() => set("channel", c)} className="accent-[var(--color-ultra)]" />
                {c === "telegram" ? "Telegram" : "Email"}
              </label>
            ))}
          </div>
        </fieldset>
        <div>
          <label className="lbl" htmlFor="a-dest">{s.channel === "telegram" ? "Telegram username" : "Email address"}</label>
          <input id="a-dest" className="field" value={s.destination} onChange={(e) => set("destination", e.target.value)} />
        </div>
      </div>
      <div className="flex items-center gap-4">
        <button className="btn">Save alert settings</button>
        <p role="status" className="text-[14px] paid">{saved}</p>
      </div>
    </form>
  );
}
