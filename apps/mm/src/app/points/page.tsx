import { PageTitle, SiteFooter, SiteHeader } from "@/shared/ui";
import { VENUES } from "@/shared/venues";
import { PointsTracker } from "@/components/PointsTracker";
import { SubNav } from "@/components/SubNav";
import { supabaseConfigured } from "@/env";

export const dynamic = "force-dynamic";

export default function Points() {
  return (
    <>
      <SiteHeader current="mm" />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="Points tracker">
          Log what you traded and what you earned each week, per venue. After a few weeks the fits below show what each venue seems to reward: raw volume, maker volume,
          open positions, or just showing up every day.
        </PageTitle>
        <SubNav current="/points" />
        <PointsTracker venues={VENUES.map((v) => ({ id: v.id, name: v.name }))} canSync={supabaseConfigured} />
      </main>
      <SiteFooter />
    </>
  );
}
