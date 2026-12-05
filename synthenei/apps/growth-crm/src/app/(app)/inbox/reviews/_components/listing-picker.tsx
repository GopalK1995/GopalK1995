"use client";
// Pick which Business Profile listing this workspace reads reviews from. Only listings the connected Google user manages are offered.
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { chooseListing, listListings, type ListingChoice } from "../actions";

export function ListingPicker({ connectionId }: { connectionId: string }) {
  const t = useTranslations("reviews"), router = useRouter();
  const [choices, setChoices] = useState<ListingChoice[] | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const load = () => start(async () => { setMessage(null); const r = await listListings(connectionId); if (r.ok) setChoices(r.data ?? []); else setMessage(r.message); });
  const pick = (c: ListingChoice) => start(async () => { const r = await chooseListing(connectionId, c.account, c.location); setMessage(r.message); if (r.ok) { setChoices(null); router.refresh(); } });
  return (
    <div className="flex flex-col gap-2" data-testid="listing-picker">
      <div><Button size="sm" variant="secondary" disabled={pending} onClick={load}>{t("pickTitle")}</Button></div>
      {choices && (choices.length ? (
        <>
          <p className="text-12 text-ink-3">{t("pickHelp")}</p>
          <ul className="flex flex-col gap-1">{choices.map((c) => <li key={`${c.account}/${c.location}`}><Button size="sm" variant="ghost" disabled={pending} onClick={() => pick(c)}>{c.title}</Button></li>)}</ul>
        </>
      ) : <p className="text-13 text-ink-2">{t("gbp.noListings")}</p>)}
      {message && <p role="status" className="text-13 text-ink-2">{message}</p>}
    </div>
  );
}
