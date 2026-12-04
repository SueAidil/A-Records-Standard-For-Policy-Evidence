"use client";

import { useActionState, useState } from "react";

import type { RecordFormState } from "@/app/records/actions";
import { CATEGORIES, FIELDS, type RecordMetadata, completeness } from "@/lib/records/metadata-standard";

type Values = Partial<Record<keyof RecordMetadata, string>>;

export function RecordForm(props: {
  action: (prev: RecordFormState, form: FormData) => Promise<RecordFormState>;
  initial?: Values;
  lockRecordId?: boolean;
  submitLabel: string;
  allowedClassifications: string[];
}) {
  const [state, formAction, pending] = useActionState(props.action, null);
  const [values, setValues] = useState<Values>({ status: "draft", accessClassification: "PUBLIC", ...props.initial });

  const live = completeness({
    ...values,
    keywords: (values.keywords ?? "").split(/[,;\n]/).map((k) => k.trim()).filter(Boolean),
  } as Partial<RecordMetadata>);

  const set = (key: keyof RecordMetadata) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) =>
    setValues((v) => ({ ...v, [key]: e.target.value }));

  return (
    <form action={formAction} className="mt-6">
      <div className="sticky top-0 z-10 -mx-6 mb-6 border-b border-slate-200 bg-slate-50/95 px-6 py-3 backdrop-blur">
        <div className="flex items-center justify-between text-sm">
          <span>
            Metadata completeness: <strong>{live.percent}%</strong>
            {live.complete ? " · complete (AI-ready once active)" : ` · ${live.missing.length} required field(s) missing`}
          </span>
          <button
            type="submit"
            disabled={pending}
            className="rounded-md bg-teal-700 px-4 py-2 font-medium text-white hover:bg-teal-800 disabled:opacity-60"
          >
            {pending ? "Saving…" : props.submitLabel}
          </button>
        </div>
        <div className="mt-2 h-1.5 w-full rounded bg-slate-200" aria-hidden>
          <div className={`h-1.5 rounded ${live.complete ? "bg-teal-600" : "bg-amber-500"}`} style={{ width: `${live.percent}%` }} />
        </div>
      </div>

      {state?.error && (
        <p role="alert" className="mb-4 rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
          {state.error}
        </p>
      )}

      {CATEGORIES.map((category) => (
        <fieldset key={category} className="mb-6 rounded-lg border border-slate-200 bg-white p-5">
          <legend className="px-1 text-sm font-semibold uppercase tracking-wide text-slate-500">{category}</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            {FIELDS.filter((f) => f.category === category).map((f) => {
              const id = `f-${f.key}`;
              const err = state?.fieldErrors?.[f.key];
              const value = values[f.key] ?? "";
              const common = {
                id,
                name: f.key,
                value,
                onChange: set(f.key),
                "aria-invalid": Boolean(err) || undefined,
                "aria-describedby": `${id}-help`,
                className: `w-full rounded-md border bg-white px-3 py-2 text-sm ${err ? "border-red-500" : "border-slate-300"} focus:border-teal-600 focus:outline-none`,
              };
              const wide = f.kind === "textarea" || f.key === "title";
              let options = f.options ? Object.entries(f.options) : [];
              if (f.key === "accessClassification") options = options.filter(([k]) => props.allowedClassifications.includes(k));
              return (
                <div key={f.key} className={wide ? "sm:col-span-2" : ""}>
                  <label htmlFor={id} className="text-sm font-medium">
                    {f.label}
                    {f.toSave ? <span className="text-red-700"> *</span> : f.toComplete ? <span className="text-amber-700"> †</span> : null}
                  </label>
                  <div className="mt-1">
                    {f.kind === "textarea" ? (
                      <textarea rows={3} {...common} />
                    ) : f.kind === "select" ? (
                      <select {...common}>
                        {!f.toSave && <option value="">— not set —</option>}
                        {f.toSave && !value && <option value="">Choose…</option>}
                        {options.map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <input
                        type={f.kind === "date" ? "date" : "text"}
                        readOnly={f.key === "recordId" && props.lockRecordId}
                        {...common}
                        className={`${common.className} ${f.key === "recordId" && props.lockRecordId ? "bg-slate-100" : ""}`}
                      />
                    )}
                  </div>
                  <p id={`${id}-help`} className={`mt-1 text-xs ${err ? "text-red-700" : "text-slate-500"}`}>
                    {err ?? f.help}
                  </p>
                </div>
              );
            })}
          </div>
        </fieldset>
      ))}
      <p className="text-xs text-slate-500">
        <span className="text-red-700">*</span> needed to save · <span className="text-amber-700">†</span> needed for the
        record to be complete and searchable
      </p>
    </form>
  );
}
