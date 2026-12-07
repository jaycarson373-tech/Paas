import { bps, hours, pct, signedPct, usd } from "@/shared/fmt";
import type { FundingArbOpportunity } from "@/lib/fundingArb";
import type { SpreadArbOpportunity } from "@/lib/spreadArb";
import { venueName, type ScanParams } from "@/lib/scan";
import { productUrls } from "@/shared/urls";

const rate = (hourly: number) => `${signedPct(hourly, 4)}/h`;
const qs = (p: ScanParams) => `size=${p.size}&hold=${p.hold}${p.farm ? `&farm=${p.farm}` : ""}`;

function Locked({ hidden, cols }: { hidden: number; cols: number }) {
  if (hidden <= 0) return null;
  return (
    <tr>
      <td colSpan={cols} className="!py-6 text-center">
        <span className="font-semibold">{hidden} more rows</span> <span className="muted">are in the Arb plan, along with realized 7-day funding.</span>{" "}
        <a className="link" href={`${productUrls().landing}/#pricing`}>See plans</a>
      </td>
    </tr>
  );
}

export function FundingTable({ rows, p, pro, freeRows }: { rows: FundingArbOpportunity[]; p: ScanParams; pro: boolean; freeRows: number }) {
  const shown = pro ? rows : rows.slice(0, freeRows);
  if (!rows.length) return <Empty />;
  return (
    <div className="panel overflow-x-auto">
      <table className="tbl min-w-[1100px]">
        <thead>
          <tr>
            <th>Symbol</th>
            <th>Short (receive)</th>
            <th>Long (pay)</th>
            <th className="r">Spread now</th>
            <th className="r">Realized 24h</th>
            <th className="r">Realized 7d</th>
            <th className="r">Gross APR</th>
            <th className="r">Round-trip cost</th>
            <th className="r">Net APR</th>
            <th className="r">Breakeven</th>
            <th>Notes</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((o) => (
            <tr key={o.id} className={o.pointsEligible ? "marked" : undefined}>
              <td className="whitespace-nowrap">
                <a className="link font-semibold" href={`/o/${encodeURIComponent(o.id)}?${qs(p)}`}>{o.symbol}</a>
                {o.mode && <span className={`pill ml-2 ${o.mode === "profit" ? "pill-paid" : "pill-marker"}`}>{o.mode === "profit" ? "Profitable" : "Points"}</span>}
              </td>
              <td>
                <div className="font-medium">{venueName(o.shortVenue)}</div>
                <div className="num text-[12.5px] muted whitespace-nowrap">{rate(o.shortFundingHourly)}, {o.shortIntervalHours}h clock</div>
              </td>
              <td>
                <div className="font-medium">{venueName(o.longVenue)}</div>
                <div className="num text-[12.5px] muted whitespace-nowrap">{rate(o.longFundingHourly)}, {o.longIntervalHours}h clock</div>
              </td>
              <td className="r num">{rate(o.spreadHourly)}</td>
              <td className="r num">{o.realized24hHourly === undefined ? <span className="muted">building</span> : rate(o.realized24hHourly)}</td>
              <td className="r num">{!pro ? <span className="muted" title="Arb plan">locked</span> : o.realized7dHourly === undefined ? <span className="muted">building</span> : rate(o.realized7dHourly)}</td>
              <td className="r num">{pct(o.grossApr, 1)}</td>
              <td className="r num" title={`fees ${bps(o.feeCostFrac)} + spread/slippage ${bps(o.execCostFrac)} (${o.costSource})`}>{bps(o.feeCostFrac + o.execCostFrac)}</td>
              <td className={`r num font-semibold ${o.netApr >= 0 ? "paid" : "pay"}`}>{signedPct(o.netApr, 1)}</td>
              <td className="r num">{hours(o.breakevenHours)}</td>
              <td className="text-[12.5px] muted min-w-[14rem]">{o.flags.join("; ")}</td>
            </tr>
          ))}
          {!pro && <Locked hidden={rows.length - shown.length} cols={11} />}
        </tbody>
      </table>
    </div>
  );
}

export function SpreadTable({ rows, pro, freeRows }: { rows: SpreadArbOpportunity[]; pro: boolean; freeRows: number }) {
  const shown = pro ? rows : rows.slice(0, freeRows);
  if (!rows.length) return <Empty />;
  return (
    <div className="panel overflow-x-auto">
      <table className="tbl min-w-[860px]">
        <thead>
          <tr>
            <th>Symbol</th>
            <th>Buy at</th>
            <th>Sell at</th>
            <th className="r">Gross</th>
            <th className="r">Taker fees</th>
            <th className="r">Net</th>
            <th>Quotes</th>
          </tr>
        </thead>
        <tbody>
          {shown.map((o) => (
            <tr key={o.id} className={o.pointsEligible ? "marked" : undefined}>
              <td className="font-semibold whitespace-nowrap">
                {o.symbol}
                {o.mode && <span className={`pill ml-2 ${o.mode === "profit" ? "pill-paid" : "pill-marker"}`}>{o.mode === "profit" ? "Profitable" : "Points"}</span>}
              </td>
              <td><div className="font-medium">{venueName(o.buyVenue)}</div><div className="num text-[12.5px] muted">{usd(o.buyPx, false)}</div></td>
              <td><div className="font-medium">{venueName(o.sellVenue)}</div><div className="num text-[12.5px] muted">{usd(o.sellPx, false)}</div></td>
              <td className="r num">{o.grossBps.toFixed(1)} bp</td>
              <td className="r num">{o.feeBps.toFixed(1)} bp</td>
              <td className={`r num font-semibold ${o.netBps >= 0 ? "paid" : "pay"}`}>{o.netBps.toFixed(1)} bp</td>
              <td className="text-[12.5px] muted">{o.quoteSource === "mark" ? "mark price only: indicative" : "top of book"}</td>
            </tr>
          ))}
          {!pro && <Locked hidden={rows.length - shown.length} cols={7} />}
        </tbody>
      </table>
    </div>
  );
}

function Empty() {
  return (
    <div className="panel p-10 text-center">
      <p className="font-semibold">Nothing matches these filters.</p>
      <p className="muted mt-1">Lower the minimum net APR, clear the symbol, or pick a farming venue to include points trades.</p>
    </div>
  );
}
