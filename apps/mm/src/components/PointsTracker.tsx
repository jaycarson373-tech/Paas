"use client";
import { useEffect, useMemo, useState } from "react";
import { FEATURE_LABEL, fitPointsModel, PointsEntry, sampleEntries, toCsv, weekStart } from "@/lib/points";

const KEY = "paas.mm.points.v1";
const usd = (v: number) => v.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 0 });

export function PointsTracker({ venues, canSync }: { venues: { id: string; name: string }[]; canSync: boolean }) {
  const [rows, setRows] = useState<PointsEntry[]>([]);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");
  useEffect(() => {
    try { const raw = localStorage.getItem(KEY); if (raw) setRows(JSON.parse(raw)); } catch { /* ignore */ }
  }, []);
  const save = (next: PointsEntry[]) => { setRows(next); localStorage.setItem(KEY, JSON.stringify(next)); };
  const name = (id: string) => venues.find((v) => v.id === id)?.name ?? id;
  const usedVenues = useMemo(() => [...new Set(rows.map((r) => r.venue))], [rows]);
  const models = useMemo(() => usedVenues.map((v) => fitPointsModel(rows, v)).filter((m) => m !== null), [rows, usedVenues]);

  function add(form: HTMLFormElement) {
    const fd = new FormData(form);
    const parsed = PointsEntry.safeParse(Object.fromEntries([...fd.entries()].filter(([, v]) => v !== "")));
    if (!parsed.success) { setErr(parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")); return; }
    setErr("");
    const e = parsed.data;
    save([...rows.filter((r) => !(r.week === e.week && r.venue === e.venue && r.account === e.account)), e].sort((a, b) => a.week.localeCompare(b.week)));
    setMsg(`Saved ${name(e.venue)}, week of ${e.week}.`);
  }

  function download() {
    const blob = new Blob([toCsv(rows)], { type: "text/csv" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `points-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  async function sync() {
    const r = await fetch("/api/points", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ entries: rows }) });
    const j = await r.json().catch(() => ({}));
    setMsg(r.ok ? `Synced ${j.saved} rows.` : j.error ?? "Sync failed.");
  }

  const field = (n: string, label: string, type = "number", extra: Record<string, unknown> = {}) => (
    <div>
      <label className="lbl" htmlFor={`pt-${n}`}>{label}</label>
      <input id={`pt-${n}`} name={n} type={type} className="field num" {...extra} />
    </div>
  );

  return (
    <div className="space-y-10">
      <form className="panel p-5 grid gap-4" onSubmit={(e) => { e.preventDefault(); add(e.currentTarget); }}>
        <h2 className="font-semibold text-[17px]">Add a week</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
          {field("week", "Week starting (Monday)", "date", { defaultValue: weekStart(), required: true })}
          <div>
            <label className="lbl" htmlFor="pt-venue">Venue</label>
            <select id="pt-venue" name="venue" className="field">{venues.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}</select>
          </div>
          {field("account", "Account label", "text", { defaultValue: "main", maxLength: 40 })}
          {field("volumeUsd", "Volume (USD)", "number", { required: true, min: 0 })}
          {field("makerVolumeUsd", "of which maker (USD)", "number", { min: 0 })}
          {field("feesUsd", "Fees paid (USD)", "number", { step: "0.01" })}
          {field("avgOpenInterestUsd", "Avg open position (USD)", "number", { min: 0 })}
          {field("pnlUsd", "PnL (USD)", "number", { step: "0.01" })}
          {field("tradeCount", "Trades", "number", { min: 0 })}
          {field("activeDays", "Active days", "number", { min: 0, max: 7 })}
          {field("points", "Points earned", "number", { required: true, min: 0, step: "any" })}
          {field("note", "Note", "text", { maxLength: 200 })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn">Save week</button>
          {rows.length === 0 && <button type="button" className="btn-quiet" onClick={() => { save(sampleEntries()); setMsg("Loaded 8 weeks of sample rows (marked 'sample'). Clear them before entering your own."); }}>Load sample data</button>}
          {rows.length > 0 && <button type="button" className="btn-quiet" onClick={download}>Download CSV</button>}
          {rows.length > 0 && canSync && <button type="button" className="btn-quiet" onClick={sync}>Sync to database</button>}
          {rows.length > 0 && <button type="button" className="btn-quiet" onClick={() => { if (confirm("Delete all points rows in this browser?")) save([]); }}>Clear all</button>}
          <p role="status" className={`text-[14px] ${err ? "pay" : "paid"}`}>{err || msg}</p>
        </div>
        <p className="text-[12.5px] muted">Saved in this browser only{canSync ? ", unless you sync" : ""}. Points numbers aren&apos;t secrets, but don&apos;t paste wallet keys anywhere on this page.</p>
      </form>

      {models.length > 0 && (
        <section>
          <h2 className="display text-[28px] font-bold mb-1">What earns points, by venue</h2>
          <p className="muted text-[14px] mb-4 measure">Straight-line fits of weekly points against volume and fees, plus the input that tracks points most closely. With fewer than 6 weeks, treat these as hints.</p>
          <div className="grid md:grid-cols-2 gap-6">
            {models.map((m) => (
              <div key={m.venue} className="panel p-5">
                <div className="flex items-baseline justify-between gap-3">
                  <h3 className="font-semibold text-[17px]">{name(m.venue)}</h3>
                  <span className="text-[13px] muted">{m.rows} weeks</span>
                </div>
                <dl className="mt-3 grid grid-cols-[1fr_auto] gap-y-2 text-[14px] num">
                  <dt className="muted">Points per $1k volume</dt><dd className="text-right">{m.pointsPer1kVolume.toFixed(2)}</dd>
                  <dt className="muted">Fees per point</dt><dd className="text-right">{m.feesPerPoint ? `$${m.feesPerPoint.toFixed(3)}` : "–"}</dd>
                  <dt className="muted">Points vs volume, fit</dt><dd className="text-right">{m.vsVolume ? `${(m.vsVolume.slope * 1000).toFixed(2)} per $1k, R² ${m.vsVolume.r2.toFixed(2)}` : "–"}</dd>
                  <dt className="muted">Points vs fees, fit</dt><dd className="text-right">{m.vsFees ? `${m.vsFees.slope.toFixed(2)} per $1, R² ${m.vsFees.r2.toFixed(2)}` : "–"}</dd>
                  <dt className="muted">Tracks points most closely</dt><dd className="text-right font-semibold">{FEATURE_LABEL[m.topDriver]} ({m.correlation[m.topDriver].toFixed(2)})</dd>
                  {m.rows >= 4 && <><dt className="muted">All inputs together, R²</dt><dd className="text-right">{m.r2.toFixed(2)}</dd></>}
                </dl>
              </div>
            ))}
          </div>
        </section>
      )}

      {rows.length > 0 && (
        <section>
          <h2 className="display text-[28px] font-bold mb-4">Weekly log</h2>
          <div className="panel overflow-x-auto">
            <table className="tbl min-w-[860px]">
              <thead><tr><th>Week</th><th>Venue</th><th>Account</th><th className="r">Volume</th><th className="r">Maker</th><th className="r">Fees</th><th className="r">PnL</th><th className="r">Points</th><th className="r">Pts / $1k</th><th /></tr></thead>
              <tbody>
                {[...rows].reverse().map((r) => (
                  <tr key={`${r.week}:${r.venue}:${r.account}`}>
                    <td className="num">{r.week}</td>
                    <td>{name(r.venue)}</td>
                    <td className="muted">{r.account}{r.note === "sample" ? ", sample" : ""}</td>
                    <td className="r num">{usd(r.volumeUsd)}</td>
                    <td className="r num">{usd(r.makerVolumeUsd)}</td>
                    <td className="r num">{usd(r.feesUsd)}</td>
                    <td className={`r num ${r.pnlUsd < 0 ? "pay" : ""}`}>{usd(r.pnlUsd)}</td>
                    <td className="r num font-semibold">{r.points.toLocaleString()}</td>
                    <td className="r num">{r.volumeUsd ? ((r.points / r.volumeUsd) * 1000).toFixed(2) : "–"}</td>
                    <td><button className="link text-[13px]" onClick={() => save(rows.filter((x) => x !== r))}>Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
