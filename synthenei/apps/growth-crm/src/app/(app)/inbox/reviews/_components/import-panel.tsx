"use client";
// Owner import: choose a CSV or paste rows, check (writes nothing), then import exactly the text that was checked.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { fmtIstDate } from "@/lib/datetime";
import { checkReviewImport, importReviews, type ImportReport } from "../actions";

const MAX_BYTES = 900_000;

export function ImportPanel({ startOpen }: { startOpen: boolean }) {
  const t = useTranslations("reviews"), router = useRouter();
  const [text, setText] = useState("");
  const [report, setReport] = useState<ImportReport | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [pending, start] = useTransition();
  const change = (v: string) => { setText(v); setReport(null); setMessage(null); };
  const run = (fn: typeof checkReviewImport, done: boolean) => start(async () => {
    setMessage(null);
    try {
      const r = await fn(text);
      if (!r.ok) { setReport(null); setMessage({ ok: false, text: r.message }); return; }
      if (done) { setText(""); setReport(null); setMessage({ ok: true, text: r.message }); router.refresh(); return; }
      setReport(r.data ?? null);
    } catch { setMessage({ ok: false, text: t("err.import") }); }
  });
  const onFile = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > MAX_BYTES) { change(""); setMessage({ ok: false, text: t("imp.file.too_big") }); return; }
    change(await f.text());
  };

  return (
    <details open={startOpen || undefined} className="rounded-control border border-line bg-paper p-4" data-testid="review-import">
      <summary className="cursor-pointer text-14 font-semibold">{t("imp.title")}</summary>
      <div className="mt-3 flex flex-col gap-3">
        <p className="text-13 text-ink-2">{t("imp.help")}</p>
        <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{t("imp.fileLabel")}
          <input type="file" accept=".csv,.tsv,.txt,text/csv" className="text-13" data-testid="import-file" onChange={(e) => { void onFile(e.target.files?.[0]); e.target.value = ""; }} />
        </label>
        <label className="flex flex-col gap-1 text-12 font-medium text-ink-2">{t("imp.pasteLabel")}
          <textarea className="min-h-32 w-full rounded-control border border-field-line bg-paper p-2 font-mono text-12" data-testid="import-text" value={text} onChange={(e) => change(e.target.value)}
            placeholder="rating,reviewer,date,review,reply" />
        </label>
        {report && (
          <div className="flex flex-col gap-2 rounded-control border border-line p-3 text-13" data-testid="import-report">
            <p className="font-medium">{t("imp.summary", { fresh: report.fresh, duplicates: report.duplicates, rejected: report.rejected })}</p>
            {report.sample.length > 0 && <ul className="flex flex-col gap-1 text-12 text-ink-2">{report.sample.map((s, i) => <li key={i}>{t("stars", { count: s.rating })} · {s.author ?? t("pg.noName")}{s.reviewedAt ? ` · ${fmtIstDate(s.reviewedAt)}` : ""}{s.text ? `: ${s.text}` : ""}</li>)}</ul>}
            {report.problems.length > 0 && <ul className="text-12 text-danger">{report.problems.map((p) => <li key={p.rowNo}>{t("imp.row", { row: p.rowNo, reason: t(`imp.reason.${p.reason}`) })}</li>)}</ul>}
            {report.fresh > 0 && <p className="text-12 text-ink-3">{t("imp.permanent")}</p>}
          </div>
        )}
        {message && <p role={message.ok ? "status" : "alert"} className={`text-13 ${message.ok ? "text-ink" : "text-danger"}`} data-testid="import-message">{message.text}</p>}
        <div className="flex flex-wrap gap-2">
          <Button size="sm" variant={report?.fresh ? "secondary" : "primary"} disabled={pending || !text.trim()} onClick={() => run(checkReviewImport, false)} data-testid="import-check">{t("imp.check")}</Button>
          {!!report?.fresh && <Button size="sm" variant="primary" disabled={pending} onClick={() => run(importReviews, true)} data-testid="import-confirm">{t("imp.confirm", { count: report.fresh })}</Button>}
        </div>
      </div>
    </details>
  );
}
