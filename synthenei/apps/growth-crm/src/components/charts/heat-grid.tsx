// Count heatmap with the number printed in every cell (AUD-198, UXB-077). Intensity is a tint of the accent and the count is always
// shown, so colour is never the only channel. A zero cell is drawn empty, not as the lightest tint, so "none" and "few" differ.
import { num } from "@/lib/format";
import { cn } from "@/lib/utils";

export function HeatGrid({ rows, cols, cells, max, label, rowHeader, className }: {
  rows: string[]; cols: { key: string; label: string }[]; cells: Record<string, Record<string, number>>; max: number; label: string; rowHeader: string; className?: string;
}) {
  return (
    <div className={cn("scrollbar-thin overflow-x-auto", className)}>
      <table className="w-full border-separate border-spacing-1 text-[12px]">
        <caption className="sr-only">{label}</caption>
        <thead>
          <tr>
            <th scope="col" className="pe-2 text-start font-medium text-ink-3">{rowHeader}</th>
            {cols.map((c) => <th key={c.key} scope="col" className="px-1 text-center font-medium text-ink-3">{c.label}</th>)}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r}>
              <th scope="row" className="whitespace-nowrap pe-2 text-start font-normal text-ink-2">{r}</th>
              {cols.map((c) => {
                const n = cells[r]?.[c.key] ?? 0;
                const k = max > 0 ? n / max : 0;
                return (
                  <td key={c.key} className={cn("h-8 min-w-10 rounded-[3px] text-center num", n === 0 ? "bg-paper-2 text-ink-3" : "font-semibold text-ink")}
                    style={n > 0 ? { background: `color-mix(in srgb, var(--accent) ${Math.round(12 + k * 58)}%, var(--surface))` } : undefined}>
                    {n === 0 ? <span aria-label="none">·</span> : num(n)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
