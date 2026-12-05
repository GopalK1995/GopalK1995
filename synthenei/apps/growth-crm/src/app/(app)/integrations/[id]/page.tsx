import { notFound } from "next/navigation";
import { Callout } from "@/components/ui/callout";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { PageHeader } from "@/components/ui/misc";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { DemoIntegrationDetail } from "../_demo/demo-detail";
import { RealDetail } from "../_components/real-detail";
import { viewCtx } from "../_lib/ctx";
import { getIntT } from "../_lib/strings";
import { loadDetail } from "../_lib/view";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return { title: `Integration · ${id}` };
}
export const dynamic = "force-dynamic";

const BANNER: Record<string, string> = { oauth_denied: "oauthDenied", oauth_failed: "oauthFailed", oauth_expired: "oauthExpired", oauth_state: "oauthState", denied: "blocked.permission", redirect_not_allowed: "oauthFailed", wrong_workspace: "oauthFailed", unknown_connector: "err.unknown_connector" };

/** Gate refusals from /api/oauth/[connector]/start that have their own message. */
const ERR = new Set(["not_available", "not_configured", "needs_vendor_approval", "needs_client_credentials"]);

export default async function IntegrationDetailPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ error?: string; connected?: string }> }) {
  const { id } = await params;
  const sp = await searchParams;
  const v = await viewCtx();
  if (v.demo) return <DemoIntegrationDetail id={id} />;
  const t = await getIntT();
  if (!v.canRead) return <><PageHeader title={t("title")} /><EmptyState title={t("deniedTitle")} body={t("deniedBody", { role: v.role.replace("_", " ") })} /></>;

  const res = await loadDetail(v.ws, id);
  if (res.status === "not_found") notFound();
  if (res.status === "error") return <><PageHeader title={t("title")} /><ErrorState source={t("errorSource")} message={t("errorBody")} retry={<Link href={`/integrations/${id}`}><Button>{t("retry")}</Button></Link>} /></>;

  const manageBlocked = v.support ? t("blocked.support") : !v.canManage ? t("blocked.permission", { role: v.role.replace("_", " ") }) : null;
  const key = sp.error ? (BANNER[sp.error] ?? (ERR.has(sp.error) ? `err.${sp.error}` : "err.generic")) : null;
  return (
    <>
      {key && !(key === "err.not_available" && res.view.row.blockKey === "not_available") && <Callout tone="danger" role="alert" className="mb-4">{key.includes(".") && key.startsWith("blocked.") ? t(key, { role: v.role.replace("_", " ") }) : t(key)}</Callout>}
      <RealDetail v={res.view} t={t} now={new Date().toISOString()} ws={v.ws} failed={res.failed} manageBlocked={manageBlocked} />
    </>
  );
}
