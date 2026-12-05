// Paid vs organic section of Home, streamed on its own (AUD-089): the social read is the slowest query on the page, so the rest
// of Home paints first and this section fills in behind a skeleton.
import Link from "next/link";
import { loadSocialView } from "@/lib/connectors/meta/organic/read";
import type { SocialView } from "@/lib/connectors/meta/organic/view";
import type { Campaign, CampaignDay, Lead } from "@/lib/data/types";
import { PartialState } from "@/components/ui/states";
import { Skeleton } from "@/components/ui/skeleton";
import { PaidOrganicTable } from "../analytics/_components/home-sections";
import { PairedChart } from "../analytics/_components/home-charts";
import type { DateRange } from "@/lib/date-range";
import { paidVsOrganic } from "../analytics/_lib/home";

type T = Parameters<typeof PaidOrganicTable>[0]["t"];
const section = "border-t border-line pt-5";
const h2 = "text-[15px] font-bold tracking-[-0.015em] text-ink";
const sub = "mt-0.5 text-[12px] leading-4 text-ink-3";

export function PvoFallback() {
  return <div role="status" aria-busy="true" aria-label="Loading paid and organic" className={section}><Skeleton className="mb-2 h-5 w-56" /><Skeleton className="h-48 w-full" /></div>;
}

export async function PvoSection({ t, campaigns, days, leads, now, range, tableLabels, fallbackSource }: {
  t: T; campaigns: Campaign[]; days: CampaignDay[]; leads: Lead[]; now: string; range: DateRange; tableLabels: { chart: string; table: string; toggle: string; noData: string }; fallbackSource: string;
}) {
  const social: SocialView = await loadSocialView();
  const pvo = paidVsOrganic({ campaigns, days, leads, social, now, rangeDays: range.days });
  const orgNote = ({
    not_connected: [t("orgNotConnected"), "/integrations/meta-ads", t("orgConnect")], needs_vendor_approval: [t("orgApproval"), "/analytics/social", t("pvoOpen")],
    needs_attention: [t("orgAttention"), "/integrations/meta-ads", t("orgConnect")], empty: [t("orgEmpty"), null, null], error: [t("orgError"), null, null],
    permission_denied: [t("orgDenied"), null, null], ready: null,
  } as Record<SocialView["state"], [string, string | null, string | null] | null>)[pvo.organicState];
  return (
    <>
      {social.state === "error" && <PartialState done={0} total={1} noun={t("partialNoun")} items={[{ label: social.errorSource ?? fallbackSource, status: "failed" as const, detail: t("partialFailed") }]} />}
      <section aria-labelledby="pvo-title" className={section}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div><h2 id="pvo-title" className={h2}>{t("pvoTitle")}</h2><p className={sub}>{t("pvoSub", { window: range.label })}</p></div>
          <Link href="/analytics/social" className="text-[12px] font-medium text-accent hover:underline">{t("pvoOpen")}</Link>
        </div>
        {(orgNote || !pvo.paidConnected) && (
          <ul className="mt-3 space-y-1 text-[13px] text-ink-2">
            {!pvo.paidConnected && <li>{t("paidNone")}</li>}
            {orgNote && <li>{orgNote[0]}{orgNote[1] && <> <Link href={orgNote[1]} className="font-medium text-accent hover:underline">{orgNote[2]}</Link></>}</li>}
          </ul>
        )}
        <div className="mt-3 grid gap-x-8 gap-y-6 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-5"><PaidOrganicTable t={t} data={pvo} /></div>
          <div className="min-w-0 lg:col-span-7">
            <h3 className="mb-2 text-[13px] font-semibold text-ink">{t("pvoWeeklyTitle")}</h3>
            <PairedChart data={pvo.weekly} aLabel={t("paid")} bLabel={t("organic")} aria={t("pvoWeeklyAria")} caption={t("pvoWeeklyCaption")} weekHeader={t("colWeek")} tableLabels={tableLabels} single={{ one: (week) => t("pvoWeeklyOne", { week }), note: t("pvoWeeklyOneNote"), none: t("pvoWeeklyNone") }} />
          </div>
        </div>
      </section>
    </>
  );
}
