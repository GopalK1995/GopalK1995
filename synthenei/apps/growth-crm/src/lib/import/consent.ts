// Writes the consent evidence of an import (AUD-099). Grants need an attestation and become consent_log rows captured via "import";
// the lead flag is set only after the row is in. An explicit "no" for a lead that is currently flagged is recorded as a withdrawal
// (a withdrawal needs no attestation). Anything that cannot be checked or logged leaves the lead without consent.
import { createHash } from "node:crypto";
import type { Db } from "@/lib/db/client";
import { from } from "@/lib/db/query";
import { captureRef, consentRow } from "@/lib/privacy/consent";
import { consentRowsForSubject } from "@/lib/privacy/consent-lookup";
import { insertConsentRows, registerNotice } from "@/lib/privacy/consent-write";
import { LEAD_CONSENT_FLAG, type ConsentPurpose } from "@/lib/privacy/types";
import type { ConsentAttestation } from "./attestation";

type R = Record<string, unknown>;

export interface ImportConsent {
  jobId: string;
  /** The signed-in person who attested. */
  recordedBy: string;
  attestation: ConsentAttestation;
}

export interface ConsentItem { rowNo: number; leadId: string; yes: ConsentPurpose[]; no: ConsentPurpose[] }
export type ConsentIssueReason = "consent_not_recorded" | "consent_withdrawn_since";
export interface ConsentOutcome { granted: number; withdrawn: number; issues: { rowNo: number; reason: ConsentIssueReason }[] }
export interface ConsentContext { db: Db; ws: string; tenantId: string; consent?: ImportConsent }

/** The text consent rows cite: what the importer said, kept whole. */
export function attestationSnapshot(a: ConsentAttestation): { version: string; sha256: string; text: string } {
  const text = ["Import attestation", `Source: ${a.source}`, `Consent date: ${a.date}`, `Wording: ${a.wording}`].join("\n");
  const sha256 = createHash("sha256").update(text, "utf8").digest("hex");
  return { version: `import:${sha256.slice(0, 16)}`, sha256, text };
}

/** Notice label of a withdrawal read from a file imported without an attestation. */
export const UNATTESTED_VERSION = "import:unattested";

const BLOCKING = new Set(["withdrawn", "erasure_completed"]);
const LOOKUPS = 10;

/** True when this person withdrew the purpose on or after the day the file says they agreed. Throws when it cannot be checked. */
async function withdrewSince(c: ConsentContext, subjectRef: string, purpose: ConsentPurpose, date: string): Promise<boolean> {
  const r = await consentRowsForSubject(c.db, c.ws, subjectRef, "purpose,action,occurred_at", { ascending: false, limit: 200 });
  if (r.error) throw new Error("consent history could not be read");
  const since = Date.parse(`${date}T00:00:00+05:30`);
  return ((r.data as R[] | null) ?? []).some((x) => x.purpose === purpose && BLOCKING.has(String(x.action)) && Date.parse(String(x.occurred_at)) >= since);
}

type Pending = { rowNo: number; leadId: string; purpose: ConsentPurpose; action: "granted" | "withdrawn"; row: R };

export async function applyImportConsent(c: ConsentContext, items: ConsentItem[]): Promise<ConsentOutcome> {
  const out: ConsentOutcome = { granted: 0, withdrawn: 0, issues: [] };
  const consent = c.consent;
  const a = consent?.attestation;
  const wanted = items.filter((i) => (a && i.yes.length) || i.no.length);
  if (!wanted.length) return out;
  const notRecorded = (list: { rowNo: number }[]) => out.issues.push(...list.map((i) => ({ rowNo: i.rowNo, reason: "consent_not_recorded" as const })));

  const ids = wanted.map((i) => i.leadId);
  const leadQ = await from(c.db, "leads").select("id,email,consent_marketing,consent_whatsapp").eq("workspace_id", c.ws).in("id", ids).is("deleted_at", null);
  const logQ = await from(c.db, "consent_log").select("id,lead_id,purpose,action,notice_version").eq("workspace_id", c.ws).in("lead_id", ids).order("id", { ascending: true });
  if (leadQ.error || logQ.error) { notRecorded(wanted); return out; }
  const leads = new Map(((leadQ.data as R[] | null) ?? []).map((l) => [String(l.id), l]));
  const latest = new Map<string, R>();
  for (const r of (logQ.data as R[] | null) ?? []) latest.set(`${r.lead_id}|${r.purpose}`, r);

  const snap = a ? attestationSnapshot(a) : null;
  const noticeSha = snap && (await registerNotice(c.db, c.tenantId, snap)) === "ok" ? snap.sha256 : null;
  const rows: Pending[] = [];
  const build = (i: ConsentItem, subjectRef: string, purpose: ConsentPurpose, action: Pending["action"]) => {
    const grant = action === "granted" && !!a;
    const note = grant ? `Import ${consent!.jobId.slice(0, 8)}. Consented ${a!.date}. Source: ${a!.source}. Wording: ${a!.wording}` : "The imported file said no.";
    rows.push({ rowNo: i.rowNo, leadId: i.leadId, purpose, action, row: consentRow({
      workspaceId: c.ws, subjectRef, recordedBy: consent?.recordedBy ?? null, leadId: i.leadId, purpose, action, via: "import",
      noticeVersion: snap?.version ?? UNATTESTED_VERSION, note,
      evidence: { noticeSha256: grant ? noticeSha : null, formId: consent ? `crm:import:${consent.jobId}` : "crm:import" },
    }) });
  };

  const checks: (() => Promise<void>)[] = [];
  for (const i of wanted) {
    const lead = leads.get(i.leadId);
    if (!lead) { notRecorded([i]); continue; }
    const subjectRef = captureRef(lead.email, i.leadId);
    for (const p of i.no) if (lead[LEAD_CONSENT_FLAG[p]!] === true) build(i, subjectRef, p, "withdrawn");
    if (!a) continue;
    for (const p of i.yes) {
      const last = latest.get(`${i.leadId}|${p}`);
      if (last?.action === "granted" && last.notice_version === snap!.version) continue; // a resumed job: already recorded
      checks.push(async () => {
        try {
          if (await withdrewSince(c, subjectRef, p, a.date)) out.issues.push({ rowNo: i.rowNo, reason: "consent_withdrawn_since" });
          else build(i, subjectRef, p, "granted");
        } catch { notRecorded([i]); }
      });
    }
  }
  for (let n = 0; n < checks.length; n += LOOKUPS) await Promise.all(checks.slice(n, n + LOOKUPS).map((f) => f()));
  if (!rows.length) return out;

  const ins = await insertConsentRows(c.db, rows.map((r) => r.row));
  if (ins.error) { notRecorded(rows); return out; }
  for (const purpose of new Set(rows.map((r) => r.purpose))) {
    for (const action of ["granted", "withdrawn"] as const) {
      const hit = rows.filter((r) => r.purpose === purpose && r.action === action);
      if (!hit.length) continue;
      const u = await from(c.db, "leads").update({ [LEAD_CONSENT_FLAG[purpose]!]: action === "granted" }).eq("workspace_id", c.ws).in("id", hit.map((r) => r.leadId)).select("id");
      if (u.error) notRecorded(hit);
      else out[action] += hit.length;
    }
  }
  return out;
}
