"use client";
import { usePathname, useSearchParams } from "next/navigation";
import { cn } from "@/lib/utils";
import { IntentLink, LinkPending } from "@/components/shell/intent-link";

export type MenuSection = { key: string; label: string; items: { href: string; label: string; tab: string | null }[] };

/** Active = same path (and same ?tab= for the items that live inside /settings itself). */
export const isMenuActive = (item: { href: string; tab: string | null }, path: string, tab: string | null) =>
  item.tab ? path === "/settings" && tab === item.tab : path === item.href || path.startsWith(item.href + "/");

/** The one Settings menu. A vertical list from md up; on a phone the same links scroll sideways so nothing nests. */
export function SettingsMenu({ sections }: { sections: MenuSection[] }) {
  const path = usePathname();
  const tab = useSearchParams().get("tab");
  return (
    <nav aria-label="Settings" className="mb-5 md:mb-0">
      <div className="flex gap-5 overflow-x-auto pb-1 md:flex-col md:gap-5 md:overflow-visible md:pb-0">
        {sections.map((s) => (
          <section key={s.key} aria-labelledby={`settings-sec-${s.key}`} className="shrink-0 md:shrink">
            <h2 id={`settings-sec-${s.key}`} className="mb-1 px-2 text-12 font-semibold uppercase tracking-wide text-ink-3">{s.label}</h2>
            <ul className="flex gap-1 md:flex-col">
              {s.items.map((i) => {
                const on = isMenuActive(i, path, tab);
                return (
                  <li key={i.href}>
                    <IntentLink href={i.href} aria-current={on ? "page" : undefined}
                      className={cn("focus-ring flex min-h-11 items-center whitespace-nowrap rounded-sm px-2 text-[13px] md:min-h-8 md:whitespace-normal", on ? "bg-paper-2 font-medium text-ink" : "text-ink-2 hover:bg-paper-2 hover:text-ink")}>{i.label}<LinkPending className="ms-2" /></IntentLink>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </nav>
  );
}
