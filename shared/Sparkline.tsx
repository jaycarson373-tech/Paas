/** Tiny SVG line for an hourly series. Zero line drawn; positive area in ink, negative in the cost color. */
export function Sparkline({ points, height = 120, label, color = "var(--color-ink)" }: { points: { ts: number; v: number }[]; height?: number; label: string; color?: string }) {
  if (points.length < 2) return <p className="muted text-[14px]">Not enough history yet.</p>;
  const W = 720, H = height, pad = 4;
  const vs = points.map((p) => p.v);
  const lo = Math.min(0, ...vs), hi = Math.max(0, ...vs);
  const span = hi - lo || 1;
  const x = (i: number) => pad + (i / (points.length - 1)) * (W - 2 * pad);
  const y = (v: number) => pad + (1 - (v - lo) / span) * (H - 2 * pad);
  const d = points.map((p, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto" role="img" aria-label={label}>
      <line x1={pad} x2={W - pad} y1={y(0)} y2={y(0)} stroke="var(--color-rule)" strokeWidth="1" />
      <path d={d} fill="none" stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
    </svg>
  );
}
