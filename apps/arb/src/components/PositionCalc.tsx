"use client";
import { useState } from "react";
import { positionCalc } from "@/lib/position";

const money = (v: number) => (Number.isFinite(v) ? v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 }) : "–");

export function PositionCalc({ spreadHourly, roundTripCostFrac, size, hold }: { spreadHourly: number; roundTripCostFrac: number; size: number; hold: number }) {
  const [notional, setNotional] = useState(size);
  const [leverage, setLeverage] = useState(3);
  const [holdHours, setHold] = useState(hold);
  const [spread, setSpread] = useState(+(spreadHourly * 100).toFixed(5));
  const r = positionCalc({ notionalUsd: notional, leverage, holdHours, spreadHourly: spread / 100, roundTripCostFrac });
  const field = (id: string, label: string, value: number, set: (n: number) => void, step = 1) => (
    <div>
      <label className="lbl" htmlFor={id}>{label}</label>
      <input id={id} type="number" step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="field num" />
    </div>
  );
  return (
    <div className="grid gap-5">
      <div className="grid grid-cols-2 gap-3">
        {field("pc-n", "Size per leg (USD)", notional, setNotional, 100)}
        {field("pc-l", "Leverage per leg", leverage, setLeverage, 0.5)}
        {field("pc-h", "Hold (hours)", holdHours, setHold)}
        {field("pc-s", "Spread (% per hour)", spread, setSpread, 0.0001)}
      </div>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-[14px] num">
        <dt className="muted">Margin per leg</dt><dd className="text-right">{money(r.marginPerLegUsd)}</dd>
        <dt className="muted">Capital, both legs</dt><dd className="text-right">{money(r.capitalUsd)}</dd>
        <dt className="muted">Funding collected</dt><dd className="text-right paid">{money(r.fundingUsd)}</dd>
        <dt className="muted">Fees, spread, slippage</dt><dd className="text-right pay">{money(-r.costUsd)}</dd>
        <dt className="font-semibold">Net</dt><dd className={`text-right font-semibold ${r.netUsd >= 0 ? "paid" : "pay"}`}>{money(r.netUsd)}</dd>
        <dt className="muted">Net APR on capital</dt><dd className="text-right">{Number.isFinite(r.netAprOnCapital) ? `${(r.netAprOnCapital * 100).toFixed(1)}%` : "–"}</dd>
        <dt className="muted">Breakeven</dt><dd className="text-right">{Number.isFinite(r.breakevenHours) ? `${r.breakevenHours.toFixed(1)} h` : "never"}</dd>
        <dt className="muted">Move that wipes one leg&apos;s margin</dt><dd className="text-right">{(r.adverseMoveToLiqFrac * 100).toFixed(0)}%</dd>
      </dl>
      <p className="text-[12.5px] muted">Liquidation comes before the margin is fully gone (maintenance margin). Keep extra collateral on both venues and rebalance before either leg gets close.</p>
    </div>
  );
}
