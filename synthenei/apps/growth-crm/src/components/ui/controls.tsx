"use client";
// Form controls on Radix, restyled to tokens: Select, Popover, Switch, Checkbox, RadioGroup.
import * as S from "@radix-ui/react-select";
import * as P from "@radix-ui/react-popover";
import * as SW from "@radix-ui/react-switch";
import * as CB from "@radix-ui/react-checkbox";
import * as RG from "@radix-ui/react-radio-group";
import { Check, ChevronDown } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";
import { cn } from "@/lib/utils";
import { DisabledReason } from "./disabled-reason";
import { fieldBase } from "./field-styles";

const field = cn(fieldBase, "h-8 rounded-control px-2.5 text-13 disabled:opacity-45 aria-disabled:opacity-45");

export type Option = { value: string; label: string; disabled?: boolean };
export type OptionGroup = { label: string; options: Option[] };

// Radix Items reject value="" (it means "cleared"), but forms use "" for "none / unassigned". Map it to a sentinel inside, "" outside.
const EMPTY = "__select_empty__";

type SelectProps = {
  value?: string; defaultValue?: string; onValueChange?: (v: string) => void;
  /** Flat options. Combine with `groups`, or use either alone. */
  options?: Option[]; groups?: OptionGroup[];
  placeholder?: string; disabled?: boolean; disabledReason?: string; invalid?: boolean;
  /** Form participation. With `name` the value posts with the surrounding native <form> (FormData / server actions). */
  name?: string;
  /** Native constraint validation when the form is submitted. Not enforced if an option has the empty value "" (that option counts as a choice). */
  required?: boolean;
  /** Adds a filter box at the top of the list. Use for long lists (12+ options). */
  searchable?: boolean; searchPlaceholder?: string; noResultsLabel?: string;
  id?: string; className?: string;
  "aria-label"?: string; "aria-labelledby"?: string; "aria-describedby"?: string; "aria-invalid"?: boolean; "aria-required"?: boolean;
  /** data-cy / data-testid etc. land on the trigger button. */
  [dataAttr: `data-${string}`]: string | undefined;
};

export function Select({
  value, defaultValue, onValueChange, options, groups, placeholder = "Select", disabled, disabledReason, invalid, name, required,
  searchable, searchPlaceholder = "Search", noResultsLabel = "No matches", id, className, ...rest
}: SelectProps) {
  const [inner, setInner] = useState(defaultValue ?? "");
  const [q, setQ] = useState("");
  const cur = value !== undefined ? value : inner;
  const all: Option[] = useMemo(() => [...(options ?? []), ...(groups ?? []).flatMap((g) => g.options)], [options, groups]);
  const hasEmpty = all.some((o) => o.value === "");
  const enc = (v: string) => (v === "" && hasEmpty ? EMPTY : v);
  const dec = (v: string) => (v === EMPTY ? "" : v);
  const norm = q.trim().toLowerCase();
  const match = (o: Option) => !norm || o.label.toLowerCase().includes(norm);
  const flat = (options ?? []).filter(match);
  const grouped = (groups ?? []).map((g) => ({ ...g, options: g.options.filter(match) })).filter((g) => g.options.length > 0);
  const shown = flat.length + grouped.reduce((n, g) => n + g.options.length, 0);
  // required/name go to Radix (its hidden native <select> validates) unless "" is a real option, then a plain hidden input carries the value.
  const viaRadix = !!name && !hasEmpty;
  const { "aria-required": ariaRequired, ...aria } = rest;
  const item = (o: Option) => (
    <S.Item key={o.value} value={enc(o.value)} disabled={o.disabled} className="flex h-8 cursor-default select-none items-center gap-2 rounded-chip px-2 text-13 text-ink outline-none data-[disabled]:opacity-45 data-[highlighted]:bg-paper-2">
      <S.ItemText>{o.label}</S.ItemText>
      <S.ItemIndicator className="ms-auto"><Check className="size-3.5 text-accent" aria-hidden /></S.ItemIndicator>
    </S.Item>
  );
  return (
    <S.Root
      value={enc(cur)}
      onValueChange={(v) => { const d = dec(v); if (value === undefined) setInner(d); onValueChange?.(d); }}
      disabled={disabled || !!disabledReason}
      name={viaRadix ? name : undefined}
      required={viaRadix ? required : undefined}
      onOpenChange={(o) => { if (!o) setQ(""); }}
    >
      <DisabledReason reason={disabledReason}>
        <S.Trigger id={id} aria-invalid={invalid || undefined} aria-required={ariaRequired ?? (required || undefined)} {...aria} className={cn(field, "inline-flex w-full min-w-40 items-center justify-between gap-2", className)}>
          <S.Value placeholder={placeholder} />
          <S.Icon><ChevronDown className="size-3.5 text-ink-3" aria-hidden /></S.Icon>
        </S.Trigger>
      </DisabledReason>
      {name && !viaRadix && <input type="hidden" name={name} value={cur} disabled={disabled || !!disabledReason} />}
      <S.Portal>
        <S.Content position="popper" sideOffset={4} className="z-50 max-h-72 min-w-(--radix-select-trigger-width) overflow-hidden rounded-control border border-line bg-surface p-1 shadow-pop">
          {searchable && (
            <div className="border-b border-line p-1 pb-1.5">
              <input
                type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder={searchPlaceholder} aria-label={searchPlaceholder} autoComplete="off"
                // Typing must not trigger Radix type-ahead; arrows and Escape still reach the list.
                onKeyDown={(e) => { if (!["ArrowDown", "ArrowUp", "Escape", "Tab"].includes(e.key)) e.stopPropagation(); }}
                className={cn(fieldBase, "h-8 w-full rounded-control px-2 text-13")}
              />
            </div>
          )}
          <S.Viewport>
            {flat.map(item)}
            {grouped.map((g, i) => (
              <S.Group key={g.label}>
                {(i > 0 || flat.length > 0) && <S.Separator className="my-1 h-px bg-line" />}
                <S.Label className="px-2 pb-1 pt-1.5 text-12 font-medium text-ink-3">{g.label}</S.Label>
                {g.options.map(item)}
              </S.Group>
            ))}
            {searchable && shown === 0 && <div role="status" className="px-2 py-2 text-13 text-ink-3">{noResultsLabel}</div>}
          </S.Viewport>
        </S.Content>
      </S.Portal>
    </S.Root>
  );
}

export const Popover = P.Root;
export const PopoverTrigger = P.Trigger;
export function PopoverContent({ children, className, align = "start" }: { children: ReactNode; className?: string; align?: "start" | "center" | "end" }) {
  return (
    <P.Portal>
      <P.Content align={align} sideOffset={6} className={cn("zone-work z-50 w-72 rounded-control border border-line bg-surface shadow-pop focus:outline-none", className)}>{children}</P.Content>
    </P.Portal>
  );
}

export function Switch({ className, disabledReason, ...p }: SW.SwitchProps & { disabledReason?: string }) {
  return (
    <DisabledReason reason={disabledReason}>
      <SW.Root {...p} disabled={p.disabled} className={cn("relative h-6 w-11 shrink-0 rounded-round border border-field-line bg-paper-2 focus-ring transition-colors duration-150 data-[state=checked]:border-accent data-[state=checked]:bg-accent disabled:opacity-45 aria-disabled:opacity-45 after:absolute after:-inset-y-2.5 after:inset-x-0 after:hidden after:content-[''] pointer-coarse:after:block", className)}>
        <SW.Thumb className="block size-4 translate-x-0.5 rounded-round bg-surface shadow-none ring-1 ring-line-strong transition-transform duration-150 data-[state=checked]:translate-x-[22px] data-[state=checked]:ring-0" />
      </SW.Root>
    </DisabledReason>
  );
}

export function Checkbox({ className, disabledReason, ...p }: CB.CheckboxProps & { disabledReason?: string }) {
  return (
    <DisabledReason reason={disabledReason}>
      <CB.Root {...p} className={cn("relative grid size-6 pointer-coarse:size-11 shrink-0 place-items-center rounded-chip focus-ring before:absolute before:size-4 before:rounded-chip before:border before:border-field-line before:bg-surface data-[state=checked]:before:border-accent data-[state=checked]:before:bg-accent data-[state=indeterminate]:before:border-accent data-[state=indeterminate]:before:bg-accent disabled:opacity-45 aria-disabled:opacity-45", className)}>
        <CB.Indicator className="relative text-accent-ink"><Check className="size-3" strokeWidth={2.5} aria-hidden /></CB.Indicator>
      </CB.Root>
    </DisabledReason>
  );
}

export function RadioGroup({ options, className, ...p }: RG.RadioGroupProps & { options: Option[] }) {
  return (
    <RG.Root {...p} className={cn("grid gap-2", className)}>
      {options.map((o) => {
        const id = `${p.name ?? "rg"}-${o.value}`;
        return (
          <div key={o.value} className="flex items-center gap-2">
            <RG.Item id={id} value={o.value} disabled={o.disabled} className="relative grid size-6 pointer-coarse:size-11 place-items-center rounded-round focus-ring before:absolute before:size-4 before:rounded-round before:border before:border-field-line before:bg-surface data-[state=checked]:before:border-accent disabled:opacity-45">
              <RG.Indicator className="relative size-2 rounded-round bg-accent" />
            </RG.Item>
            <label htmlFor={id} className="text-13 text-ink">{o.label}</label>
          </div>
        );
      })}
    </RG.Root>
  );
}
