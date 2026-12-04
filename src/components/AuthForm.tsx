"use client";

import { useActionState } from "react";

import type { FormState } from "@/app/sign-in/actions";

type Field = { name: string; label: string; type: string; autoComplete?: string };

export function AuthForm(props: {
  title: string;
  submitLabel: string;
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  fields: Field[];
  hidden?: Record<string, string>;
  notice?: string;
  footer?: React.ReactNode;
}) {
  const [state, formAction, pending] = useActionState(props.action, null);

  return (
    <main className="mx-auto max-w-sm px-6 py-16">
      <p className="text-sm font-medium uppercase tracking-wide text-teal-700">Policy Evidence Finder</p>
      <h1 className="mt-2 text-2xl font-semibold">{props.title}</h1>
      {props.notice && <p className="mt-4 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-900">{props.notice}</p>}
      <form action={formAction} className="mt-6 flex flex-col gap-4">
        {Object.entries(props.hidden ?? {}).map(([k, v]) => (
          <input key={k} type="hidden" name={k} value={v} />
        ))}
        {props.fields.map((f) => (
          <label key={f.name} className="flex flex-col gap-1 text-sm font-medium">
            {f.label}
            <input
              name={f.name}
              type={f.type}
              autoComplete={f.autoComplete}
              required
              className="rounded-md border border-slate-300 bg-white px-3 py-2 font-normal focus:border-teal-600 focus:outline-none"
            />
          </label>
        ))}
        {state?.error && (
          <p role="alert" className="rounded-md bg-red-50 px-3 py-2 text-sm text-red-800">
            {state.error}
          </p>
        )}
        {state?.message && (
          <p role="status" className="rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-900">
            {state.message}
          </p>
        )}
        <button
          type="submit"
          disabled={pending}
          className="rounded-md bg-teal-700 px-3 py-2 font-medium text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {pending ? "Please wait…" : props.submitLabel}
        </button>
      </form>
      {props.footer && <div className="mt-6 text-sm text-slate-600">{props.footer}</div>}
    </main>
  );
}
