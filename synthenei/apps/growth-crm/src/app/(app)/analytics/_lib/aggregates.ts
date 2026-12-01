// Aggregate reads for Home and My day (AUD-150): the SQL views v_pipeline_summary and v_rep_scorecard answer the pipeline,
// win-rate, stage-flow and rep-won readings without counting up to 5000 deal rows in Node. Every loader returns null when the
// view is missing, errors, or has nothing to say, and the caller then keeps the Node computation (same numbers either way).
import type { DataSource } from "@/lib/data/source";
import type { PipelineAgg } from "./home";

type Row = Record<string, unknown>;
const n = (v: unknown) => { const x = Number(v); return Number.isFinite(x) ? x : 0; };

/** View rows -> deals and value per stage key (several pipelines may share a key). Null when there are no rows. */
export function pipelineAggFromRows(rows: Row[]): PipelineAgg | null {
  if (!rows.length) return null;
  const out: PipelineAgg = new Map();
  for (const r of rows) {
    const key = String(r.key ?? "");
    const cur = out.get(key) ?? { deals: 0, value: 0 };
    out.set(key, { deals: cur.deals + n(r.deals), value: cur.value + n(r.valueInr) });
  }
  return out;
}

/** Won value this month for one rep from v_rep_scorecard. Null when the rep has no row (or the view is unavailable). */
export function repWonFromRows(rows: Row[], repId: string): number | null {
  const r = rows.find((x) => String(x.repId ?? "") === repId);
  return r ? n(r.wonValueInr) : null;
}

/** v_pipeline_summary only lists roles with workspace-wide deal access: a rep sees their own deals, so reps keep the Node path. */
export async function loadPipelineAgg(ds: Pick<DataSource, "views">, role: string): Promise<PipelineAgg | null> {
  if (!ds.views || role === "sales_rep") return null;
  try { return pipelineAggFromRows(await ds.views.pipelineSummary()); } catch { return null; }
}

export async function loadRepWon(ds: Pick<DataSource, "views">, repId: string): Promise<number | null> {
  if (!ds.views) return null;
  try { return repWonFromRows(await ds.views.repScorecard(), repId); } catch { return null; }
}
