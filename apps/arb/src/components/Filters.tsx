import { VENUES } from "@/shared/venues";
import type { ScanParams } from "@/lib/scan";

const stringify = (p: ScanParams) => Object.fromEntries(Object.entries(p).filter(([, v]) => v !== "" && v !== undefined).map(([k, v]) => [k, String(v)]));

/** Plain GET form: works without JavaScript, URLs are shareable. */
export function Filters({ p }: { p: ScanParams }) {
  return (
    <form method="get" className="panel p-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-[auto_repeat(5,minmax(0,1fr))_auto] items-end">
      <nav className="flex gap-1" aria-label="View">
        <input type="hidden" name="view" value={p.view} />
        {(["funding", "spread"] as const).map((v) => (
          <a key={v} href={`?${new URLSearchParams({ ...stringify(p), view: v })}`} aria-pressed={p.view === v} className="btn-quiet">
            {v === "funding" ? "Funding" : "Price spread"}
          </a>
        ))}
      </nav>
      <div>
        <label className="lbl" htmlFor="size">Size per leg (USD)</label>
        <input id="size" name="size" type="number" min={100} step={100} defaultValue={p.size} className="field num" />
      </div>
      <div>
        <label className="lbl" htmlFor="hold">Hold (hours)</label>
        <input id="hold" name="hold" type="number" min={1} defaultValue={p.hold} className="field num" />
      </div>
      <div>
        <label className="lbl" htmlFor="minApr">Min net APR (%)</label>
        <input id="minApr" name="minApr" type="number" step={1} defaultValue={p.minApr} className="field num" />
      </div>
      <div>
        <label className="lbl" htmlFor="farm">Farming venue (points mode)</label>
        <select id="farm" name="farm" defaultValue={p.farm} className="field">
          <option value="">None</option>
          {VENUES.map((v) => <option key={v.id} value={v.id}>{v.name}</option>)}
        </select>
      </div>
      <div>
        <label className="lbl" htmlFor="q">Symbol</label>
        <input id="q" name="q" defaultValue={p.q} placeholder="BTC" className="field" />
      </div>
      <div className="flex gap-2 items-end">
        <div>
          <label className="lbl" htmlFor="mode">Show</label>
          <select id="mode" name="mode" defaultValue={p.mode} className="field">
            <option value="all">All</option>
            <option value="profit">Profitable</option>
            <option value="points">Points only</option>
          </select>
        </div>
        <button className="btn">Apply</button>
      </div>
    </form>
  );
}
