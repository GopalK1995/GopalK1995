// Are we replying fast? Inbound-to-reply time, bucketed (AUD-198, UXB-080). Only real replies count: queued, simulated and failed sends
// and internal notes are not replies, so a queue-only workspace shows the empty state that says why instead of a made-up speed.
// Collapsed by default so the conversation list keeps the screen.
import { Chart } from "@/components/charts/chart";
import { BucketBars } from "@/components/charts/bucket-bars";
import { RESPONSE_BOUNDS, bucketize, median, responseMinutes, type Reply } from "@/lib/chart-data";

const SLA_MINUTES = 120;
const fmtMin = (m: number) => (m < 60 ? `${Math.round(m)} min` : m < 1440 ? `${Math.round(m / 6) / 10} h` : `${Math.round(m / 144) / 10} days`);

export function ResponseTime({ items, queueOnly = false }: { items: { messages: Reply[] }[]; queueOnly?: boolean }) {
  if (items.length === 0) return null;
  const mins = responseMinutes(items);
  const { counts } = bucketize(mins, RESPONSE_BOUNDS);
  const within = mins.filter((m) => m < SLA_MINUTES).length;
  const med = median(mins);
  const tones = ["ok", "ok", "ok", "warn", "danger"] as const;
  const rows = RESPONSE_BOUNDS.map((b, i) => ({ key: b.key, label: b.label, n: counts[i], tone: tones[i] }));
  return (
    <details className="mb-3 rounded-md border border-line bg-surface" data-testid="response-time">
      <summary className="cursor-pointer select-none px-4 py-2 text-[13px] font-medium text-ink-2">
        Response time{med !== null ? `: median ${fmtMin(med)}, ${within} of ${mins.length} within 2 hours` : ""}
      </summary>
      <div className="border-t border-line p-4">
        <Chart title="How fast do we reply?" headingAs="h2" n={mins.length} lowN={20} source="Conversations in this inbox"
          columns={[{ key: "band", header: "Time to reply" }, { key: "n", header: "Replies", format: "num" }]} rows={rows.map((r) => ({ band: r.label, n: r.n }))}
          isEmpty={mins.length === 0}
          empty={{ title: "No replies sent yet", body: queueOnly ? "Replies in this workspace are queued, not sent, so there is no response time to measure." : "Response time appears once a reply has been sent to a lead." }}>
          <BucketBars rows={rows} label="Replies by time taken" footnote={`Target: reply within 2 hours. ${within} of ${mins.length} did.`} />
        </Chart>
      </div>
    </details>
  );
}
