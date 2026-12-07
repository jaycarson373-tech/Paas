"use client";
import { useMemo, useState } from "react";
import { Sparkline } from "@/shared/Sparkline";
import type { OrderBook } from "@/shared/types";
import { simulate, type MMParams } from "@/lib/mm";

const money = (v: number) => (Number.isFinite(v) ? v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 }) : "–");

export function Builder({ book, makerFeeBps, venueName }: { book: OrderBook; makerFeeBps: number; venueName: string }) {
  const [p, setP] = useState<MMParams>({ halfSpreadBps: 4, inventorySkewBps: 6, quoteSizeUsd: 1000, maxInventoryUsd: 5000 });
  const [hours, setHours] = useState(24);
  const [vol, setVol] = useState(3);
  const [kill, setKill] = useState(250);
  const [seed, setSeed] = useState(1);
  const mid = ((book.bids[0]?.[0] ?? 0) + (book.asks[0]?.[0] ?? 0)) / 2;
  const touchBps = mid ? (((book.asks[0]?.[0] ?? 0) - (book.bids[0]?.[0] ?? 0)) / 2 / mid) * 1e4 : NaN;

  const res = useMemo(() => {
    try {
      return simulate(book, p, { steps: Math.round((hours * 3600) / 30), stepSec: 30, dailyVolPct: vol, makerFeeBps, flowPerStep: 0.5, flowDecayPerBp: 0.35, killLossUsd: kill, seed: `${book.venue}:${book.symbol}:${seed}` });
    } catch {
      return null;
    }
  }, [book, p, hours, vol, kill, seed, makerFeeBps]);

  const num = (id: keyof MMParams, label: string, step: number, help: string) => (
    <div>
      <label className="lbl" htmlFor={id}>{label}</label>
      <input id={id} type="number" step={step} min={0} value={p[id]} onChange={(e) => setP({ ...p, [id]: Math.max(0, Number(e.target.value)) })} className="field num" aria-describedby={`${id}-h`} />
      <p id={`${id}-h`} className="text-[12px] muted mt-1">{help}</p>
    </div>
  );

  return (
    <div className="grid lg:grid-cols-[22rem_1fr] gap-8">
      <form className="panel p-5 grid gap-4 content-start" onSubmit={(e) => e.preventDefault()}>
        <h2 className="font-semibold text-[17px]">Strategy</h2>
        {num("halfSpreadBps", "Quote distance from fair (bp)", 0.5, `Book touch is ${touchBps.toFixed(2)} bp from mid. Tighter means more fills and more adverse selection.`)}
        {num("inventorySkewBps", "Inventory skew (bp at max)", 0.5, "How far quotes lean away from your position as it grows.")}
        {num("quoteSizeUsd", "Size per quote (USD)", 100, "Each side.")}
        {num("maxInventoryUsd", "Inventory limit (USD)", 500, "Stop quoting the side that would grow the position past this.")}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="lbl" htmlFor="hours">Sim length (h)</label>
            <input id="hours" type="number" min={1} max={168} value={hours} onChange={(e) => setHours(Math.min(168, Math.max(1, Number(e.target.value))))} className="field num" />
          </div>
          <div>
            <label className="lbl" htmlFor="vol">Daily volatility (%)</label>
            <input id="vol" type="number" min={0.1} step={0.5} value={vol} onChange={(e) => setVol(Math.max(0.1, Number(e.target.value)))} className="field num" />
          </div>
          <div>
            <label className="lbl" htmlFor="kill">Stop at loss (USD)</label>
            <input id="kill" type="number" min={0} step={50} value={kill} onChange={(e) => setKill(Math.max(0, Number(e.target.value)))} className="field num" />
          </div>
          <div className="flex items-end">
            <button type="button" className="btn-quiet w-full justify-center" onClick={() => setSeed((s) => s + 1)}>New price path</button>
          </div>
        </div>
      </form>

      <div className="space-y-6">
        {!res ? (
          <div className="panel p-8"><strong>This book has no top of book.</strong> <span className="muted">Pick another venue or symbol.</span></div>
        ) : (
          <>
            <dl className="grid grid-cols-2 sm:grid-cols-4 gap-6">
              {[
                ["Volume", money(res.volumeUsd)],
                ["Fills", res.fills.toLocaleString()],
                ["PnL incl. inventory", money(res.pnlUsd)],
                ["Cost per $1M", Number.isFinite(res.costPerMillionUsd) ? money(res.costPerMillionUsd) : "–"],
              ].map(([k, v]) => (
                <div key={k}><dt className="text-[13px] muted">{k}</dt><dd className="display text-[30px] font-bold num">{v}</dd></div>
              ))}
            </dl>
            <p className="text-[14px] muted measure">
              {venueName} maker fee {makerFeeBps < 0 ? `rebate ${(-makerFeeBps).toFixed(2)}` : makerFeeBps.toFixed(2)} bp: {money(Math.abs(res.feesUsd))} {res.feesUsd < 0 ? "earned" : "paid"}. Largest position {money(res.maxAbsInventoryUsd)}, ending at {money(res.endInventoryUsd)}.
              {res.killedAtStep !== undefined && <strong className="pay"> Stopped by the loss limit after {((res.killedAtStep * 30) / 3600).toFixed(1)} hours.</strong>}
            </p>
            <div className="panel p-5">
              <h3 className="font-semibold">PnL over the simulation</h3>
              <Sparkline points={res.pnlSeries} label="Simulated PnL" />
            </div>
            <div className="panel p-5">
              <h3 className="font-semibold">Inventory (USD)</h3>
              <Sparkline points={res.invSeries} label="Simulated inventory" color="var(--color-ultra)" height={90} />
            </div>
            <p className="text-[12.5px] muted measure">
              A model, not a forecast: price follows a random walk from the current mid, the book keeps its current shape, and fills come from price trading through your quote
              plus random taker flow that thins out with distance from mid. Compare settings with it; don&apos;t budget with it.
            </p>
          </>
        )}
      </div>
    </div>
  );
}
