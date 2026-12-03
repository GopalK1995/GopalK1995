import Link from "next/link";
import { Callout } from "@/components/ui/callout";
import { getT, pageTitle } from "@/i18n/server";
import { loadPrincipal } from "@/lib/authz/load";
import { can } from "@/lib/authz";
import { loadSocialView } from "@/lib/connectors/meta/organic/read";
import { Button } from "@/components/ui/button";
import { StatusChip } from "@/components/ui/badge";
import { PageHeader } from "@/components/ui/misc";
import { EmptyState, ErrorState, PartialState } from "@/components/ui/states";
import { AssetPicker } from "./_components/asset-picker";
import { SocialBody } from "./_components/social-view";

export const generateMetadata = pageTitle("social");
export const dynamic = "force-dynamic";

/** Accounts that failed the same way share one line, so one Meta message is not repeated per account. */
function groupNotes(xs: { name: string; status?: string | null; lastError?: string | null }[]) {
  const m = new Map<string, { key: string; status: string; detail: string; names: string[] }>();
  for (const a of xs) {
    const key = `${a.status}|${a.lastError ?? ""}`;
    const g = m.get(key) ?? { key, status: a.status ?? "", detail: a.lastError ?? "", names: [] };
    g.names.push(a.name); m.set(key, g);
  }
  return [...m.values()];
}

export default async function SocialPage() {
  const [t, view, principal] = await Promise.all([getT("social"), loadSocialView(), loadPrincipal()]);
  const canManage = can(principal, "integrations.manage");
  const integrations = <Link href="/integrations/meta-ads"><Button variant="primary">{t("connectCta")}</Button></Link>;
  const head = <PageHeader eyebrow={t("eyebrow")} title={t("title")} sub={t("sub")} />;

  switch (view.state) {
    case "permission_denied":
      return <>{head}<EmptyState title={t("deniedTitle")} body={t("deniedBody")} /></>;
    case "error":
      return <>{head}<ErrorState source={view.errorSource ?? t("title")} message={t("errorMessage")} /></>;
    case "not_connected":
      return <>{head}<EmptyState title={t("notConnectedTitle")} body={t("notConnectedBody")} action={integrations} /></>;
    case "needs_vendor_approval":
      return <>{head}<EmptyState title={t("approvalTitle")} body={<>{t("approvalBody")}{view.missingScopes.length ? <> {t("approvalMissing", { list: view.missingScopes.join(", ") })}</> : null}</>} /></>;
    case "empty":
      return <>{head}<div className="grid gap-4"><EmptyState title={t("emptyTitle")} body={t("emptyBody")} />{canManage && view.connectionId && !view.demo ? <AssetPicker connectionId={view.connectionId} /> : null}</div></>;
    default:
      return (
        <>
          {head}
          <div className="grid gap-4">
            {view.demo && <Callout tone="note" icon={false}><span className="flex flex-wrap items-center gap-3"><StatusChip status="showcase" /><span>{t("sampleBand")}</span></span></Callout>}
            {view.state === "needs_attention" && (
              <Callout tone="warn" role="alert" title={t("attentionTitle")} action={<Link href="/integrations/meta-ads" className="font-medium text-accent hover:underline">{t("reconnectCta")}</Link>}>{t("attentionBody")}</Callout>
            )}
            {!view.demo && view.accounts.filter((a) => a.status === "no_data" || a.status === "partial").length > 0 && (
              <div role="note" className="rounded-md border border-warn/50 bg-surface px-4 py-3 text-13 text-ink-2" data-testid="sync-note">
                <p className="font-medium text-warn-ink">{t("syncNoteTitle")}</p>
                <ul className="mt-1 list-disc ps-4">{groupNotes(view.accounts.filter((a) => a.status === "no_data" || a.status === "partial")).map((g) => <li key={g.key}>{t(g.status === "no_data" ? "syncNoteNoData" : "syncNotePartial", { name: g.names.join(", "), detail: g.detail })}</li>)}</ul>
              </div>
            )}
            {view.synced.total > 0 && view.synced.done < view.synced.total && (
              <PartialState done={view.synced.done} total={view.synced.total} noun={t("partialNoun")} items={[{ label: t("partialLabel"), status: "pending" }]} />
            )}
            <SocialBody view={view} canManage={canManage} />
          </div>
        </>
      );
  }
}
