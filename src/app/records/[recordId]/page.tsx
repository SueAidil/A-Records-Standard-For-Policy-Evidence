import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/guard";
import { CATEGORIES, FIELDS, completeness, isSearchable, labelFor } from "@/lib/records/metadata-standard";
import { RECORD_EDITORS, getRecord } from "@/lib/records/service";

export const dynamic = "force-dynamic";

export default async function RecordPage({
  params,
  searchParams,
}: {
  params: Promise<{ recordId: string }>;
  searchParams: Promise<{ saved?: string }>;
}) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const record = await getRecord(user, decodeURIComponent((await params).recordId));
  if (!record) notFound(); // also when above the user's clearance: never confirm it exists
  const { saved } = await searchParams;
  const c = completeness(record);
  const searchable = isSearchable(record);

  const show = (key: (typeof FIELDS)[number]["key"]) => {
    const v = record[key as keyof typeof record];
    if (Array.isArray(v)) return v.length ? v.join(", ") : "—";
    const f = FIELDS.find((x) => x.key === key);
    return f?.options ? labelFor(key, v as string | null) : ((v as string | null) ?? "—");
  };

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      {saved && <p className="mb-4 rounded-md bg-teal-50 px-3 py-2 text-sm text-teal-900">Saved.</p>}
      <p className="font-mono text-sm text-slate-500">{record.recordId}</p>
      <h1 className="mt-1 text-2xl font-semibold">{record.title}</h1>

      <div className={`mt-4 rounded-lg border p-4 text-sm ${c.complete ? "border-teal-200 bg-teal-50" : "border-amber-200 bg-amber-50"}`}>
        <p>
          Metadata completeness <strong>{c.percent}%</strong>
          {searchable ? " · searchable" : c.complete ? " · complete, but only Active or Superseded records are searchable" : " · not searchable yet"}
        </p>
        {!c.complete && <p className="mt-1 text-amber-900">Missing: {c.missing.map((m) => m.label).join(", ")}</p>}
      </div>

      {CATEGORIES.map((category) => (
        <section key={category} className="mt-6">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">{category}</h2>
          <dl className="mt-2 grid grid-cols-[12rem_1fr] gap-x-4 gap-y-2 rounded-lg border border-slate-200 bg-white p-4 text-sm">
            {FIELDS.filter((f) => f.category === category).map((f) => (
              <div key={f.key} className="contents">
                <dt className="text-slate-500">{f.label}</dt>
                <dd className="whitespace-pre-wrap">{show(f.key)}</dd>
              </div>
            ))}
          </dl>
        </section>
      ))}

      <section className="mt-6">
        <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">Versions</h2>
        <p className="mt-2 rounded-lg border border-dashed border-slate-300 p-4 text-sm text-slate-600">
          Document upload and version history arrive in ticket 4.
        </p>
      </section>

      <div className="mt-8 flex gap-3">
        {RECORD_EDITORS.includes(user.role) && (
          <Link
            href={`/records/${encodeURIComponent(record.recordId)}/edit`}
            className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800"
          >
            Edit metadata
          </Link>
        )}
        <Link href="/records" className="rounded-md border border-slate-300 px-4 py-2 text-sm hover:bg-slate-100">
          All records
        </Link>
      </div>
    </main>
  );
}
