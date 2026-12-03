"use client";
import * as M from "@radix-ui/react-dropdown-menu";
import { Check, ChevronsUpDown, Plus, Search } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useTranslations } from "next-intl";
import { useSession, useVocab } from "./providers";
import { can } from "@/lib/auth/roles";
import { switchWorkspace } from "@/lib/auth/actions";
import { cn } from "@/lib/utils";
import { NewWorkspaceDialog } from "./new-workspace-dialog";
import { Input } from "@/components/ui/form";

function Monogram({ letter, size = 28, onNavy = true }: { letter: string; size?: number; onNavy?: boolean }) {
  return <span aria-hidden className={cn("grid shrink-0 place-items-center rounded-[6px] font-semibold", onNavy ? "bg-accent text-accent-ink" : "bg-accent text-accent-ink")} style={{ width: size, height: size, fontSize: size * 0.46 }}>{letter}</span>;
}

/** Workspace switcher: tenant monogram + workspace + my role. Grouped by tenant, searchable past 5. */
export function WorkspaceSwitcher({ collapsed, onNavy = true }: { collapsed?: boolean; onNavy?: boolean }) {
  const s = useSession();
  const vv = useVocab();
  const t = useTranslations("shell");
  const [q, setQ] = useState("");
  const [pending, start] = useTransition();
  const [creating, setCreating] = useState(false);
  const groups = useMemo(() => {
    const list = s.workspaces.filter((w) => `${w.tenantName} ${w.name}`.toLowerCase().includes(q.toLowerCase()));
    // Group by tenant id (two tenants may share a display name); the label is the tenant name.
    return [...new Set(list.map((w) => w.tenantId))].map((id) => { const items = list.filter((w) => w.tenantId === id); return { tenant: items[0].tenantName, key: id, items }; });
  }, [s.workspaces, q]);
  return (
    <>
    <NewWorkspaceDialog open={creating} onOpenChange={setCreating} />
    <M.Root>
      {/* No aria-label override: an override has to literal-match every piece of visible text (monogram letter,
          tenant name, workspace name, role badge -- all of it counts, even the aria-hidden monogram) as a
          contiguous word sequence (WCAG 2.5.3 / axe's label-content-name-mismatch), which is brittle to keep in
          sync by hand. Native content-derived naming can't drift out of sync since it IS the visible text. The
          sr-only span supplies the "Switch workspace" action hint plus a fallback description for the collapsed
          (icon-only) state, where the visible text block below isn't rendered at all. */}
      <M.Trigger data-testid="ws-switcher" disabled={!!s.support}
        className={cn("group flex w-full items-center gap-2.5 rounded-sm text-start outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-default",
          onNavy ? "p-1.5 hover:bg-navy-800" : "p-1 hover:bg-paper-2", collapsed && "justify-center", pending && "opacity-60")}>
        <Monogram letter={s.tenant.monogram} />{" "}
        <span className="sr-only">{`${s.tenant.name}, ${s.ws.name}, ${vv.role[s.role]}. Switch workspace`}</span>
        {!collapsed && (
          <>
            {/* Explicit {" "} between adjacent spans: JSX renders zero whitespace between sibling elements (only
                CSS gap, no text), which fused "LAWSOME"+"Tamil Nadu"+"Viewer" into unsplittable tokens like
                "lawsometamil" for any word-based text comparison (axe's label-content-name-mismatch, and screen
                readers reading raw text content) -- a real literal space is needed, not just visual gap. */}
            <span className="min-w-0 flex-1 leading-tight">
              <span title={s.tenant.name} className={cn("block truncate text-[13px] font-semibold", onNavy ? "text-navy-ink" : "text-ink")}>{s.tenant.name}</span>{" "}
              <span className={cn("flex items-center gap-1.5 truncate text-12", onNavy ? "text-navy-ink-3" : "text-ink-3")}>
                {/* AUD-173: the role is shown once, in the user menu; the switcher is about WHERE you are, not who you are (the sr-only text above still names it). */}
                <span className="truncate">{s.ws.name}</span>
              </span>
            </span>
            {!s.support && <ChevronsUpDown className={cn("size-4 shrink-0", onNavy ? "text-navy-ink-3" : "text-ink-3")} aria-hidden />}
          </>
        )}
      </M.Trigger>
      <M.Portal>
        <M.Content align="start" sideOffset={6} className="z-[60] w-[288px] rounded-md border border-line bg-surface p-1 shadow-pop data-[state=open]:animate-[pop_150ms_ease-out]">
          {s.workspaces.length > 5 && (
            <div className="relative mb-1 p-1">
              <Search className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-ink-3" aria-hidden />
              <Input autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.stopPropagation()} placeholder={t("workspaceSwitcher.find")} aria-label={t("workspaceSwitcher.find")} className="h-8 w-full rounded-sm bg-paper ps-7 pe-2 text-[13px]" />
            </div>
          )}
          {groups.map((g) => (
            <M.Group key={g.key} data-tenant={g.key}>
              <M.Label className="px-2 pb-1 pt-2 text-12 font-medium uppercase tracking-[0.08em] text-ink-3">{g.tenant}</M.Label>
              {g.items.map((w) => (
                <M.Item key={w.id} data-ws={w.id} onSelect={() => { if (w.id !== s.ws.id) start(() => switchWorkspace(w.id)); }}
                  className="flex h-10 cursor-default items-center gap-2.5 rounded-sm px-2 text-[13px] outline-none data-[highlighted]:bg-paper-2">
                  <Monogram letter={w.monogram} size={22} onNavy={false} />
                  <span className="min-w-0 flex-1"><span className="block truncate font-medium text-ink">{w.name}</span><span className="block text-12 text-ink-3">{vv.role[w.role]}</span></span>
                  {w.id === s.ws.id && <Check className="size-4 text-accent" aria-label={t("workspaceSwitcher.current")} />}
                </M.Item>
              ))}
            </M.Group>
          ))}
          {!groups.length && <div className="px-2 py-3 text-[12px] text-ink-3">No workspace matches “{q}”.</div>}
          <M.Separator className="my-1 h-px bg-line" />
          <M.Item disabled={!can("createWorkspace", { role: s.role, support: s.support })} onSelect={() => setCreating(true)}
            className="flex h-9 cursor-default items-center gap-2 rounded-sm px-2 text-[13px] text-ink-2 outline-none data-[disabled]:opacity-45 data-[highlighted]:bg-paper-2">
            <Plus className="size-4 text-ink-3" aria-hidden />{t("workspaceSwitcher.create")}{s.role !== "owner" && <span className="ms-auto text-12 text-ink-3">{t("workspaceSwitcher.ownerOnly")}</span>}
          </M.Item>
        </M.Content>
      </M.Portal>
    </M.Root>
    </>
  );
}
