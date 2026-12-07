import { PageTitle, SiteFooter, SiteHeader } from "@/shared/ui";
import { RiskPanel } from "@/components/RiskPanel";
import { SubNav } from "@/components/SubNav";
import { env } from "@/env";

export const dynamic = "force-dynamic";

export default function Risk() {
  return (
    <>
      <SiteHeader current="mm" />
      <main className="mx-auto max-w-7xl px-4 sm:px-6 py-10">
        <PageTitle title="Risk controls">Limits a quoting bot must respect on every order, and one button that stops everything.</PageTitle>
        <SubNav current="/risk" />
        <RiskPanel executionEnabled={env.EXECUTION_ENABLED} />
      </main>
      <SiteFooter />
    </>
  );
}
