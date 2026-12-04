import { redirect } from "next/navigation";

import { Forbidden } from "@/components/Forbidden";
import { RecordForm } from "@/components/RecordForm";
import { getCurrentUser } from "@/lib/auth/guard";
import { RECORD_EDITORS, visibleClassifications } from "@/lib/records/service";

import { createRecordAction } from "../actions";

export const dynamic = "force-dynamic";

export default async function NewRecordPage() {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  if (!RECORD_EDITORS.includes(user.role)) {
    return <Forbidden message="Only records officers and admins can register records. You can still browse the records you have access to." />;
  }
  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Register a record</h1>
      <p className="mt-1 text-sm text-slate-600">
        Describe the record using the AI-ready records standard. You can save with the basics and complete it later; it
        becomes searchable once every required field is filled and its status is Active or Superseded. The document file
        is uploaded on the next screen (ticket 4).
      </p>
      <RecordForm action={createRecordAction} submitLabel="Register record" allowedClassifications={[...visibleClassifications(user)]} />
    </main>
  );
}
