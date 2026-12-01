"use client";
import { useRouter } from "next/navigation";
import { Select } from "@/components/ui/controls";

export function RepSwitcher({ reps, value }: { reps: { id: string; name: string }[]; value: string }) {
  const router = useRouter();
  return (
    <label className="flex items-center gap-2 text-[12px] text-ink-3">
      Viewing
      <Select value={value} onValueChange={(v) => router.push(`/sales?rep=${v}`)} className="h-9 w-auto" options={reps.map((r) => ({ value: r.id, label: r.name }))} />
    </label>
  );
}
