// Live segment size as two bars (AUD-198, UXB-063): matching contacts against everyone, and contactable (consented) against matching.
// Each bar is a share of its own base and the bases are printed, so a small segment never looks big. With no base (0 or unknown) the
// bar is not drawn and the row says so, instead of drawing an empty or full bar.
import { num, pct } from "@/lib/format";

type Row = { label: string; n: number | null; of: number | null; ofLabel: string };
const share = (n: number | null, of: number | null) => (n !== null && of !== null && of > 0 && Number.isFinite(n) ? Math.min(1, Math.max(0, n / of)) : null);

export function sizeRows(match: number | null, everyone: number | null, consented: number | null): Row[] {
  const rows: Row[] = [];
  if (everyone !== null) rows.push({ label: "Matching", n: match, of: everyone, ofLabel: "all contacts" });
  rows.push({ label: "Can be contacted", n: consented, of: match, ofLabel: "matching" });
  return rows;
}

export function SizeBars({ match, everyone, consented }: { match: number | null; everyone: number | null; consented: number | null }) {
  const rows = sizeRows(match, everyone, consented);
  return (
    <ul aria-label="Segment size" className="mt-3 space-y-2" data-testid="segment-size-bars">
      {rows.map((r) => {
        const s = share(r.n, r.of);
        return (
          <li key={r.label} className="text-[12px]">
            <div className="mb-1 flex items-baseline justify-between gap-2 text-ink-2"><span>{r.label}</span><span className="num text-ink-3">{s === null ? "No data" : `${pct(s, 0)} of ${num(r.of ?? 0)} ${r.ofLabel}`}</span></div>
            <div className="h-2.5 rounded-full bg-paper-2"><div className="h-full rounded-full bg-accent" style={{ width: `${s === null ? 0 : Math.max(s > 0 ? 2 : 0, s * 100)}%` }} /></div>
          </li>
        );
      })}
    </ul>
  );
}
