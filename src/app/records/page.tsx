import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentUser } from "@/lib/auth/guard";
import { DOCUMENT_TYPES, POLICY_AREAS, STATUS_LABELS, isSearchable, labelFor } from "@/lib/records/metadata-standard";
import { RECORD_EDITORS, listRecords } from "@/lib/records/service";

export const dynamic = "force-dynamic";

type Search = { policyArea?: string; documentType?: string; status?: string; incomplete?: string };

export default async function RecordsPage({ searchParams }: { searchParams: Promise<Search> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const q = await searchParams;
  const rows = await listRecords(user, {
    policyArea: q.policyArea || undefined,
    documentType: q.documentType || undefined,
    status: q.status || undefined,
    incompleteOnly: q.incomplete === "1",
  });
  const incomplete = rows.filter((r) => !r.completeness.complete).length;
  const canEdit = RECORD_EDITORS.includes(user.role);

  const select = (name: keyof Search, label: string, options: Record<string, string>) => (
    <label className="flex flex-col gap-1 text-xs font-medium text-slate-600">
      {label}
      <select name={name} defaultValue={q[name] ?? ""} className="rounded-md border border-slate-300 bg-white px-2 py-1.5 text-sm">
        <option value="">All</option>
        {Object.entries(options).map(([k, v]) => (
          <option key={k} value={k}>
            {v}
          </option>
        ))}
      </select>
    </label>
  );

  return (
    <main className="mx-auto max-w-5xl px-6 py-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Records</h1>
          <p className="mt-1 text-sm text-slate-600">
            {rows.length} record(s) you can see · <span className={incomplete ? "text-amber-700" : ""}>{incomplete} with incomplete metadata</span>
          </p>
        </div>
        {canEdit && (
          <Link href="/records/new" className="rounded-md bg-teal-700 px-4 py-2 text-sm font-medium text-white hover:bg-teal-800">
            Register record
          </Link>
        )}
      </div>

      <form className="mt-6 flex flex-wrap items-end gap-3">
        {select("policyArea", "Policy area", POLICY_AREAS)}
        {select("documentType", "Document type", DOCUMENT_TYPES)}
        {select("status", "Status", STATUS_LABELS)}
        <label className="flex items-center gap-2 pb-2 text-sm">
          <input type="checkbox" name="incomplete" value="1" defaultChecked={q.incomplete === "1"} /> Incomplete only
        </label>
        <button className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-sm hover:bg-slate-100">Filter</button>
      </form>

      {rows.length === 0 ? (
        <p className="mt-10 rounded-lg border border-dashed border-slate-300 p-8 text-center text-slate-600">
          No records yet.{canEdit && " Register the first one with the button above."}
        </p>
      ) : (
        <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Record ID</th>
                <th className="px-4 py-3">Title</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Policy area</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Access</th>
                <th className="px-4 py-3">Metadata</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.id} className="border-t border-slate-100 align-top">
                  <td className="px-4 py-3 font-mono text-xs">
                    <Link className="text-teal-800 underline" href={`/records/${encodeURIComponent(r.recordId)}`}>
                      {r.recordId}
                    </Link>
                  </td>
                  <td className="px-4 py-3">{r.title}</td>
                  <td className="px-4 py-3">{labelFor("documentType", r.documentType)}</td>
                  <td className="px-4 py-3">{labelFor("policyArea", r.policyArea)}</td>
                  <td className="px-4 py-3">{STATUS_LABELS[r.status]}</td>
                  <td className="px-4 py-3 text-xs">{r.accessClassification}</td>
                  <td className="px-4 py-3">
                    {r.completeness.complete ? (
                      <span className="text-teal-800">
                        100%{isSearchable(r) ? " · searchable" : " · not searchable (status)"}
                      </span>
                    ) : (
                      <span className="text-amber-800" title={r.completeness.missing.map((m) => m.label).join(", ")}>
                        {r.completeness.percent}% · missing {r.completeness.missing.map((m) => m.label).join(", ")}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
