import { DataBadge, PageTitle, SiteFooter, SiteHeader } from "@/shared/ui";
import { VENUES } from "@/shared/venues";
import { AlertSettings } from "@/components/AlertSettings";
import { env } from "@/env";

export const dynamic = "force-dynamic";

export default function Alerts() {
  return (
    <>
      <SiteHeader current="arb" badge={<DataBadge source={env.LIVE_DATA_ENABLED ? "live" : "demo"} />} />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="Alerts">
          {env.ALERTS_ENABLED ? "Alert delivery is enabled on this deployment." : "Alert delivery isn't live yet. Set your thresholds now; they're kept in this browser and used when alerts open."}
        </PageTitle>
        <AlertSettings venues={VENUES.map((v) => ({ id: v.id, name: v.name }))} enabled={env.ALERTS_ENABLED} />
      </main>
      <SiteFooter />
    </>
  );
}
