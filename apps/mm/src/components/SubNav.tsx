const LINKS = [["/", "Strategy and paper sim"], ["/costs", "Cost per $1M"], ["/points", "Points tracker"], ["/risk", "Risk and kill switch"], ["/security", "Key security"]] as const;

export function SubNav({ current }: { current: string }) {
  return (
    <nav aria-label="MM sections" className="flex gap-2 mb-8 text-[14px] flex-wrap">
      {LINKS.map(([href, label]) => <a key={href} href={href} aria-pressed={current === href} className="btn-quiet">{label}</a>)}
    </nav>
  );
}
