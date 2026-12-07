const LINKS = [["/", "All venues"], ["/points", "Points tracker"], ["/funding", "Funding now"]] as const;

export function SubNav({ current }: { current: string }) {
  return (
    <nav aria-label="Directory sections" className="flex gap-2 mb-8 text-[14px] flex-wrap">
      {LINKS.map(([href, label]) => (
        <a key={href} href={href} aria-pressed={current === href} className="btn-quiet">{label}</a>
      ))}
    </nav>
  );
}
