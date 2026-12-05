// ONE place for the wording of a headline tile (UX2-03). Home and the Settings > Dashboard tab both call tileLabelFor, so the
// name in a tile can never drift from the name in the settings preview. The catalogue labels are written with the neutral
// nouns; a neutral/restaurant workspace gets its own nouns ("Lead to booking conversion"), legal and hospitality keep theirs.
import { TILE_CATALOGUE } from "./types";
import { makeRewriter } from "./rewrite";
import { vocabFor } from "../vertical";

type Tenant = Parameters<typeof vocabFor>[0];

export function tileLabelFor(id: string, tenant: Tenant): string {
  const base = TILE_CATALOGUE.find((x) => x.id === id)?.label ?? id;
  const v = vocabFor(tenant);
  if (v.id !== "general") return base;
  const rw = makeRewriter({ lead: { one: "lead", many: "leads" }, demo: { one: "demo", many: "demos" } }, v.n);
  return rw ? rw(base) : base;
}
