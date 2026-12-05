import Link from "next/link";
import { StarRating } from "@/components/reviews/star-rating";
import { Card, CardBody } from "@/components/ui/card";
import { Chip, type ChipTone } from "@/components/ui/chip";
import { Meter, PageHeader } from "@/components/ui/misc";
import { EmptyState, ErrorState } from "@/components/ui/states";
import { getT, pageTitle } from "@/i18n/server";
import { fmtIstDate } from "@/lib/datetime";
import { loadReviews, type GoogleState } from "@/lib/reviews/load";
import { starFilter, summarise, type ReplyState } from "@/lib/reviews/model";
import { ImportPanel } from "./_components/import-panel";
import { ListingPicker } from "./_components/listing-picker";

export const generateMetadata = pageTitle("reviews");
export const dynamic = "force-dynamic";

const PER_PAGE = 50;
const TONE: Record<ReplyState, ChipTone> = { replied: "success", draft: "info", pending_approval: "warn", approved: "accent", failed: "danger", none: "neutral" };
const href = (stars: number | null, page = 1) => { const q = new URLSearchParams(); if (stars) q.set("stars", String(stars)); if (page > 1) q.set("page", String(page)); const s = q.toString(); return `/inbox/reviews${s ? `?${s}` : ""}`; };

export default async function ReviewsPage({ searchParams }: { searchParams: Promise<{ stars?: string; page?: string }> }) {
  const [t, view, sp] = await Promise.all([getT("reviews"), loadReviews(), searchParams]);
  const head = <PageHeader eyebrow={t("pg.eyebrow")} title={t("pg.title")} sub={t("pg.sub")} />;
  if (view.state === "denied") return <>{head}<EmptyState title={t("pg.deniedTitle")} body={t("pg.deniedBody")} /></>;
  if (view.state === "error") return <>{head}<ErrorState source={t("pg.title")} message={t("pg.errorBody")} /></>;

  const stars = starFilter(sp.stars), s = summarise(view.items);
  const shown = stars ? view.items.filter((i) => i.rating === stars) : view.items;
  const pages = Math.max(1, Math.ceil(shown.length / PER_PAGE));
  const page = Math.min(pages, Math.max(1, Number.parseInt(sp.page ?? "1", 10) || 1));

  return (
    <>
      {head}
      <div className="grid gap-4">
        {s.total === 0 ? (
          <EmptyState title={t("empty")} body={view.canImport ? t("pg.emptyImport") : t("pg.emptyAsk")} data-testid="reviews-empty" />
        ) : (
          <>
            <Card data-testid="review-summary">
              <CardBody className="grid gap-4 pt-4 sm:pt-5 sm:grid-cols-[minmax(160px,auto)_1fr]">
                <div>
                  <p className="num text-[32px] font-semibold leading-9" data-testid="review-average">{s.average === null ? "-" : s.average.toFixed(1)}</p>
                  <p className="text-13 text-ink-2">{t("pg.average")}</p>
                  <p className="mt-2 text-13 font-medium" data-testid="review-total">{t("pg.total", { count: s.total })}</p>
                  {s.imported > 0 && <p className="text-12 text-ink-3">{t("pg.importedCount", { count: s.imported })}</p>}
                </div>
                <ul className="flex flex-col gap-1">
                  {([5, 4, 3, 2, 1] as const).map((n) => (
                    <li key={n}>
                      <Link href={href(stars === n ? null : n)} aria-current={stars === n ? "true" : undefined} data-testid={`star-row-${n}`}
                        className={`grid grid-cols-[64px_1fr_48px] items-center gap-3 rounded-control px-2 py-1 text-13 hover:bg-paper-2 ${stars === n ? "bg-paper-2 font-semibold" : ""}`}>
                        <span>{t("pg.starRow", { count: n })}</span>
                        <Meter value={s.byStar[n]} max={Math.max(1, s.rated)} />
                        <span className="num text-end">{s.byStar[n]}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </CardBody>
            </Card>
            {view.truncated && <p className="text-12 text-warn-ink" role="note">{t("pg.truncated")}</p>}
            <nav aria-label={t("pg.filter")} className="flex flex-wrap gap-2">
              {([null, 5, 4, 3, 2, 1] as const).map((n) => (
                <Link key={n ?? "all"} href={href(n)} aria-current={stars === n ? "true" : undefined} data-testid={`filter-${n ?? "all"}`}
                  className={`rounded-chip border px-3 py-1 text-13 ${stars === n ? "border-accent bg-accent-soft font-medium text-accent-strong" : "border-line text-ink-2 hover:bg-paper-2"}`}>
                  {n ? t("pg.starRow", { count: n }) : t("pg.all")}
                </Link>
              ))}
            </nav>
            <ul className="flex flex-col gap-3" data-testid="review-list">
              {shown.length === 0 && <li className="text-13 text-ink-3">{t("pg.noneForFilter")}</li>}
              {shown.slice((page - 1) * PER_PAGE, page * PER_PAGE).map((r) => (
                <li key={r.id}>
                  <Card data-testid="review-item">
                    <CardBody className="flex flex-col gap-2 pt-4 sm:pt-5">
                      <div className="flex flex-wrap items-center gap-2">
                        <StarRating rating={r.rating} label={r.rating === null ? t("noRating") : t("stars", { count: r.rating })} />
                        <span className="text-13 font-medium">{r.author ?? t("pg.noName")}</span>
                        <span className="text-12 text-ink-3">{r.reviewedAt ? fmtIstDate(r.reviewedAt) : t("pg.noDate")}</span>
                        <span className="ms-auto flex flex-wrap gap-2">
                          <Chip tone={r.source === "imported" ? "neutral" : "info"} data-testid="review-source">{t(`pg.source.${r.source}`)}</Chip>
                          <Chip tone={TONE[r.reply]} data-testid="review-reply">{t(`pg.reply.${r.reply}`)}</Chip>
                        </span>
                      </div>
                      <p className="whitespace-pre-wrap break-words text-13">{r.text ?? <span className="text-ink-3">{t("noText")}</span>}</p>
                      {r.replyText && <p className="whitespace-pre-wrap break-words rounded-control border border-line p-2 text-12 text-ink-2">{t("pg.replyText", { text: r.replyText })}</p>}
                    </CardBody>
                  </Card>
                </li>
              ))}
            </ul>
            {pages > 1 && (
              <div className="flex items-center gap-3 text-13">
                {page > 1 && <Link className="text-accent hover:underline" href={href(stars, page - 1)}>{t("pg.prev")}</Link>}
                <span className="text-ink-3">{t("pg.page", { page, pages })}</span>
                {page < pages && <Link className="text-accent hover:underline" href={href(stars, page + 1)}>{t("pg.next")}</Link>}
              </div>
            )}
          </>
        )}
        {view.canImport && <ImportPanel startOpen={s.total === 0} />}
        {view.google.state !== "hidden" && <GoogleCard google={view.google} canManage={view.canManage} t={t} />}
      </div>
    </>
  );
}

function GoogleCard({ google: g, canManage, t }: { google: GoogleState; canManage: boolean; t: Awaited<ReturnType<typeof getT>> }) {
  return (
    <Card data-testid="google-status" data-state={g.state}>
      <CardBody className="flex flex-col gap-2 pt-4 sm:pt-5">
        <h2 className="text-14 font-semibold">{t("gbp.title")}</h2>
        <p className="text-13 text-ink-2">{t(`gbp.state.${g.state}`, { listing: g.listing ?? "" })}</p>
        {g.state === "ready" && <p className="text-12 text-ink-3">{g.lastSyncAt ? t("gbp.lastSync", { date: fmtIstDate(g.lastSyncAt) }) : t("gbp.neverSynced")}</p>}
        {g.state !== "ready" && (
          <>
            <p className="text-13 font-medium">{t("gbp.needs")}</p>
            <ol className="list-decimal ps-5 text-13 text-ink-2">
              <li>{t("gbp.need.profile")}</li>
              <li>{t("gbp.need.access")}</li>
              <li>{t("gbp.need.oauth")} <span className="text-ink-3">({t(g.oauthConfigured ? "gbp.oauthSet" : "gbp.oauthMissing")})</span></li>
              <li>{t("gbp.need.switch")} <span className="text-ink-3">({t(g.switchedOn ? "gbp.switchOn" : "gbp.switchOff")})</span></li>
              <li>{t("gbp.need.connect")}</li>
            </ol>
          </>
        )}
        {canManage && g.switchedOn && g.connectionId && (g.state === "pick" || g.state === "ready") && <ListingPicker connectionId={g.connectionId} />}
        {canManage && g.switchedOn && <p><Link className="text-13 font-medium text-accent hover:underline" href="/integrations/google-business">{t("gbp.open")}</Link></p>}
      </CardBody>
    </Card>
  );
}
