import { NextResponse } from "next/server";

import { requireAccess } from "@/lib/auth/guard";
import { withApi } from "@/lib/http";
import { recordInputSchema } from "@/lib/records/metadata-standard";
import { DuplicateRecordIdError, RECORD_EDITORS, createRecord, listRecords } from "@/lib/records/service";

export const dynamic = "force-dynamic";

/** List records visible to the user (clearance applied in the query). */
export const GET = withApi("api/records GET", async (req: Request) => {
  const user = await requireAccess();
  const q = new URL(req.url).searchParams;
  const rows = await listRecords(user, {
    policyArea: q.get("policyArea") ?? undefined,
    documentType: q.get("documentType") ?? undefined,
    status: q.get("status") ?? undefined,
    incompleteOnly: q.get("incomplete") === "1",
  });
  return NextResponse.json({
    records: rows.map((r) => ({
      recordId: r.recordId,
      title: r.title,
      documentType: r.documentType,
      policyArea: r.policyArea,
      status: r.status,
      accessClassification: r.accessClassification,
      completeness: r.completeness,
    })),
  });
});

/** Register a record (records officer or admin). */
export const POST = withApi("api/records POST", async (req: Request) => {
  const user = await requireAccess({ roles: RECORD_EDITORS });
  const parsed = recordInputSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check the record details.", issues: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })) }, { status: 400 });
  }
  try {
    const created = await createRecord(user, parsed.data);
    return NextResponse.json({ recordId: created.recordId }, { status: 201 });
  } catch (err) {
    if (err instanceof DuplicateRecordIdError) {
      return NextResponse.json({ error: `Record ID ${err.recordId} already exists.` }, { status: 409 });
    }
    throw err;
  }
});
