// Sync runs as a timeline (AUD-200, UXA-068): one row per connector, one mark per run on a shared time axis. Status has its own shape
// (circle ok, square partial, diamond failed) as well as colour, and every mark has a text title. Only the runs passed in are drawn;
// the row says when there is no good run among them.
import { Chart } from "@/components/charts/chart";
import { Legend } from "@/components/charts/kit";
import { Marker, type MarkerShape } from "@/components/charts/marker";
import { syncStrips, type RunDot } from "@/lib/chart-data-200";
import { fmtDateTime, relTime } from "@/lib/format";

const LOOK: Record<RunDot["status"], { word: string; shape: MarkerShape; color: string }> = {
  success: { word: "Success", shape: "circle", color: "var(--success)" },
  partial: { word: "Partial", shape: "square", color: "var(--warn)" },
  failed: { word: "Failed", shape: "diamond", color: "var(--danger)" },
};

export function SyncStrip({ runs, names, now, simulated }: { runs: (RunDot & { source: string })[]; names: Record<string, string>; now: string; simulated?: boolean }) {
  const { strips, from, to } = syncStrips(runs, (s) => names[s] ?? s);
  const word = (s: RunDot["status"]) => (simulated ? `Simulated ${LOOK[s].word.toLowerCase()}` : LOOK[s].word);
  const rows = runs.map((r) => ({ connector: names[r.source] ?? r.source, at: `${fmtDateTime(r.at)} IST`, status: word(r.status) }));
  return (
    <Chart title="Sync runs over time" question="When did each connector last sync, and did it work?" headingAs="h2" n={runs.length} lowN={0} source={simulated ? "Sample runs" : "Sync run log"}
      columns={[{ key: "connector", header: "Connector" }, { key: "at", header: "Started" }, { key: "status", header: "Status" }]} rows={rows} isEmpty={strips.length === 0}
      empty={{ title: "No sync runs yet", body: "Runs appear here after a connector has synced." }}>
      <Legend className="mb-3" items={(Object.keys(LOOK) as RunDot["status"][]).map((k) => ({ label: word(k), color: LOOK[k].color, marker: LOOK[k].shape }))} />
      <ul className="space-y-2" data-testid="sync-strip">
        {strips.map((s) => (
          <li key={s.key} className="grid grid-cols-[minmax(88px,160px)_minmax(0,1fr)] items-center gap-3 text-[12px] sm:grid-cols-[160px_minmax(0,1fr)_120px]">
            <span className="truncate text-ink-2">{s.label}</span>
            <span className="relative mx-1.5 block h-5 border-b border-line">
              {s.dots.map((d) => (
                <span key={d.id} className="absolute top-1/2 -translate-x-1/2 -translate-y-1/2" style={{ left: `${d.pos}%` }} title={`${word(d.status)}, ${fmtDateTime(d.at)} IST`}>
                  <Marker shape={LOOK[d.status].shape} color={LOOK[d.status].color} size={11} />
                  <span className="sr-only">{word(d.status)} {fmtDateTime(d.at)} IST. </span>
                </span>
              ))}
            </span>
            <span className="col-span-2 text-ink-3 sm:col-span-1 sm:text-end">{s.lastGood ? `Last good ${relTime(s.lastGood, now)}` : "No good run shown"}</span>
          </li>
        ))}
      </ul>
      {from && to && <p className="mt-2 text-12 text-ink-3">Axis: {fmtDateTime(from)} to {fmtDateTime(to)} IST.</p>}
    </Chart>
  );
}
