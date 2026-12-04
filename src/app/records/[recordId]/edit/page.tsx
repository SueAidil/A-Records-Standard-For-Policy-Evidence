import { notFound, redirect } from "next/navigation";

import { Forbidden } from "@/components/Forbidden";
import { RecordForm } from "@/components/RecordForm";
import { getCurrentUser } from "@/lib/auth/guard";
import { RECORD_EDITORS, getRecord, visibleClassifications } from "@/lib/records/service";

import { updateRecordAction } from "../../actions";

export const dynamic = "force-dynamic";

export default async function EditRecordPage({ params }: { params: Promise<{ recordId: string }> }) {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  const record = await getRecord(user, decodeURIComponent((await params).recordId));
  if (!record) notFound();
  if (!RECORD_EDITORS.includes(user.role)) {
    return <Forbidden message="Only records officers and admins can edit record metadata." />;
  }
  const initial = {
    recordId: record.recordId,
    title: record.title,
    documentType: record.documentType,
    keywords: record.keywords.join(", "),
    summary: record.summary ?? "",
    policyArea: record.policyArea,
    authoringAgency: record.authoringAgency,
    author: record.author ?? "",
    dateCreated: record.dateCreated,
    dateApproved: record.dateApproved ?? "",
    status: record.status,
    retentionCategory: record.retentionCategory ?? "",
    accessClassification: record.accessClassification,
    evidenceContext: record.evidenceContext ?? "",
    findings: record.findings ?? "",
    relatedDecision: record.relatedDecision ?? "",
  };
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <p className="font-mono text-sm text-slate-500">{record.recordId}</p>
      <h1 className="mt-1 text-2xl font-semibold">Edit metadata</h1>
      <p className="mt-1 text-sm text-slate-600">The Record ID cannot change. Files are never edited; new versions are added in ticket 4.</p>
      <RecordForm
        action={updateRecordAction.bind(null, record.recordId)}
        initial={initial}
        lockRecordId
        submitLabel="Save changes"
        allowedClassifications={[...visibleClassifications(user)]}
      />
    </main>
  );
}
