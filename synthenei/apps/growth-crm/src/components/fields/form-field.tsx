"use client";
// FormField: the way a hand-built dialog renders a standard text/phone/email/money/number input (AUD-077). It is FieldInput with its
// own draft state and a `name`, so a dialog that reads a <form> with FormData gets India-aware behaviour (+91 tidy-up on blur, rupee or
// currency-code prefix, phone and email hints) without building a metadata definition. Server-side validation stays the single judge.
import { useState } from "react";
import type { Option } from "@/components/ui/controls";
import type { ClientField } from "@/lib/metadata/runtime";
import { FieldInput } from "./field-input";

export type FormFieldType = "text" | "long_text" | "phone" | "email" | "money" | "number" | "url";

/** A standard-field definition for FieldInput: no custom-field storage behind it, just the control type, label and limits. */
export function stdFieldDef(key: string, label: string, type: FormFieldType, o: { required?: boolean; maxLength?: number; currency?: string; help?: string } = {}): ClientField {
  return {
    key, label: { en: label }, type, section: null, required: !!o.required, isPii: false, isFilterable: false, edit: true, default: null,
    ...(o.maxLength ? { maxLength: o.maxLength } : {}), ...(o.currency ? { currency: o.currency } : {}), ...(o.help ? { help: { en: o.help } } : {}),
  };
}

export function FormField({ name, label, type = "text", defaultValue = "", error, required, maxLength, currency, help, disabled, options }: {
  name: string; label: string; type?: FormFieldType; defaultValue?: string | number | null; error?: string; required?: boolean;
  maxLength?: number; currency?: string; help?: string; disabled?: boolean; options?: Option[];
}) {
  const [value, setValue] = useState(defaultValue === null || defaultValue === undefined ? "" : String(defaultValue));
  return (
    <FieldInput name={name} def={stdFieldDef(name, label, type, { required, maxLength, currency, help })} value={value} onChange={(v) => setValue(String(v ?? ""))}
      error={error} disabled={disabled} options={options} />
  );
}
