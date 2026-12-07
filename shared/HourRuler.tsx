"use client";
import { useState } from "react";

export interface RulerRow {
  label: string;
  intervalHours: number;
  /** raw rate per settlement, e.g. 0.0008 = 0.08% per 8h */
  rawRate: number;
}

/**
 * The signature: 24 hourly ticks per venue. In "raw" mode bars sit only on settlement hours at the raw rate,
 * which is what a naive scanner compares. In "hourly" mode every hour carries rate / interval: the comparable number.
 */
export function HourRuler({ rows, height = 64, initial = "raw" }: { rows: RulerRow[]; height?: number; initial?: "raw" | "hourly" }) {
  const [mode, setMode] = useState<"raw" | "hourly">(initial);
  const max = Math.max(...rows.map((r) => Math.abs(r.rawRate)), 1e-9);
  return (
    <div>
      <div role="group" aria-label="Rate view" className="flex flex-wrap gap-2 mb-5">
        <button type="button" className="btn-quiet" aria-pressed={mode === "raw"} onClick={() => setMode("raw")}>
          As venues quote it
        </button>
        <button type="button" className="btn-quiet" aria-pressed={mode === "hourly"} onClick={() => setMode("hourly")}>
          Per hour
        </button>
      </div>
      <div className="space-y-4">
        {rows.map((r) => {
          const perHour = r.rawRate / r.intervalHours;
          return (
            <div key={r.label} className="grid grid-cols-[6.5rem_1fr_6.5rem] sm:grid-cols-[8rem_1fr_8rem] items-end gap-3">
              <div className="text-[14px] leading-tight">
                <div className="font-semibold">{r.label}</div>
                <div className="text-muted text-[12.5px]">settles every {r.intervalHours}h</div>
              </div>
              <div className="ruler" style={{ height }} aria-hidden>
                {Array.from({ length: 24 }, (_, h) => {
                  const settles = h % r.intervalHours === 0;
                  const v = mode === "raw" ? (settles ? r.rawRate : 0) : perHour;
                  return <span key={h} style={{ height: `${Math.max(2, (Math.abs(v) / max) * height)}px`, backgroundColor: v === 0 ? "var(--color-rule)" : v > 0 ? "var(--color-ink)" : "var(--color-pay)" }} />;
                })}
              </div>
              <div className="text-right num">
                <div className="font-semibold text-[15px]">{((mode === "raw" ? r.rawRate : perHour) * 100).toFixed(4)}%</div>
                <div className="text-muted text-[12.5px]">{mode === "raw" ? `per ${r.intervalHours}h` : "per hour"}</div>
              </div>
            </div>
          );
        })}
        <div className="grid grid-cols-[6.5rem_1fr_6.5rem] sm:grid-cols-[8rem_1fr_8rem] gap-3">
          <span />
          <div className="ruler-scale" aria-hidden>
            {Array.from({ length: 24 }, (_, h) => <span key={h} className="text-center">{h % 4 === 0 ? `${String(h).padStart(2, "0")}` : ""}</span>)}
          </div>
          <span className="text-right text-[12px] text-muted">UTC hour</span>
        </div>
      </div>
    </div>
  );
}
