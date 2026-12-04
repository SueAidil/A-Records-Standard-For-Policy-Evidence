import { NextResponse } from "next/server";

import { requireAccess } from "@/lib/auth/guard";
import { withApi } from "@/lib/http";
import { recordInputSchema } from "@/lib/records/metadata-standard";
import { RECORD_EDITORS, getRecord, updateRecord } from "@/lib/records/service";

export const dynamic = "force-dynamic";

type Ctx = { params: Promise<{ recordId: string }> };

export const GET = withApi("api/records/:id GET", async (_req: Request, ctx: Ctx) => {
  const user = await requireAccess();
  const record = await getRecord(user, (await ctx.params).recordId);
  if (!record) return NextResponse.json({ error: "Not found." }, { status: 404 });
  const { id: _id, createdBy: _c, ...visible } = record;
  void _id;
  void _c;
  return NextResponse.json({ record: visible });
});

/** Edit metadata (not files). Record ID cannot change. Above clearance → 404. */
export const PATCH = withApi("api/records/:id PATCH", async (req: Request, ctx: Ctx) => {
  const user = await requireAccess({ roles: RECORD_EDITORS });
  const { recordId } = await ctx.params;
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const parsed = recordInputSchema.safeParse({ ...(body ?? {}), recordId });
  if (!parsed.success) {
    return NextResponse.json({ error: "Please check the record details.", issues: parsed.error.issues.map((i) => ({ field: i.path.join("."), message: i.message })) }, { status: 400 });
  }
  const result = await updateRecord(user, recordId, parsed.data);
  return NextResponse.json(result);
});
