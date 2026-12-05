// First-run checklist for a new workspace (AUD-133). Pure: the Home page reads the real state and passes it in, this decides
// what the owner still has to do. Nothing here invents data: an item whose state could not be read is left out, never guessed.
export type StepId = "target" | "import" | "connect" | "invite";
/** Where the monthly target lives: Settings > Workspace configuration > Data, scrolled to the field. Shared by every "set the target" link on Home. */
export const TARGET_HREF = "/settings?tab=config&section=data#monthly-target";
export interface StepInput {
  /** A monthly target exists (per-rep targets or the workspace default). */
  hasTarget: boolean;
  /** Leads in the workspace, before any role scoping. */
  leadCount: number;
  /** At least one connector is connected; null when the integrations list could not be read. */
  connected: boolean | null;
  /** People in the workspace including the owner; null when the team could not be read. */
  memberCount: number | null;
  can: { settings: boolean; importData: boolean; integrations: boolean };
}
export interface Step { id: StepId; done: boolean; href: string }

export function buildChecklist(i: StepInput): Step[] {
  const s: Step[] = [];
  if (i.can.settings) s.push({ id: "target", done: i.hasTarget, href: TARGET_HREF });
  if (i.can.importData) s.push({ id: "import", done: i.leadCount > 0, href: "/import" });
  if (i.can.integrations && i.connected !== null) s.push({ id: "connect", done: i.connected, href: "/integrations" });
  if (i.can.settings && i.memberCount !== null) s.push({ id: "invite", done: i.memberCount > 1, href: "/settings?tab=users" });
  return s;
}

/** The checklist shows while any step is open. The pace explainer is a hint under the list, never a step. */
export const pending = (steps: Step[]): number => steps.filter((s) => !s.done).length;
