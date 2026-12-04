"use server";

import { redirect } from "next/navigation";

import { ACCESS_MESSAGES, AccessError } from "@/lib/auth/access";
import { requireAccess } from "@/lib/auth/guard";
import { log } from "@/lib/log";
import { formToInput, recordInputSchema } from "@/lib/records/metadata-standard";
import { DuplicateRecordIdError, RECORD_EDITORS, createRecord, updateRecord } from "@/lib/records/service";

export type RecordFormState = { error?: string; fieldErrors?: Record<string, string> } | null;

function fieldErrors(issues: { path: PropertyKey[]; message: string }[]) {
  const out: Record<string, string> = {};
  for (const i of issues) {
    const k = String(i.path[0] ?? "form");
    out[k] ??= i.message;
  }
  return out;
}

function failure(err: unknown): RecordFormState {
  if (err instanceof AccessError) return { error: ACCESS_MESSAGES[err.status] };
  if (err instanceof DuplicateRecordIdError) return { fieldErrors: { recordId: `Record ID ${err.recordId} already exists.` } };
  log("error", "record save failed", { err });
  return { error: "The record could not be saved. Please try again." };
}

export async function createRecordAction(_prev: RecordFormState, form: FormData): Promise<RecordFormState> {
  const parsed = recordInputSchema.safeParse(formToInput(form));
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error.issues) };
  let recordId: string;
  try {
    const user = await requireAccess({ roles: RECORD_EDITORS });
    recordId = (await createRecord(user, parsed.data)).recordId;
  } catch (err) {
    return failure(err);
  }
  redirect(`/records/${encodeURIComponent(recordId)}?saved=1`);
}

export async function updateRecordAction(recordId: string, _prev: RecordFormState, form: FormData): Promise<RecordFormState> {
  const parsed = recordInputSchema.safeParse({ ...formToInput(form), recordId });
  if (!parsed.success) return { error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error.issues) };
  try {
    const user = await requireAccess({ roles: RECORD_EDITORS });
    await updateRecord(user, recordId, parsed.data);
  } catch (err) {
    return failure(err);
  }
  redirect(`/records/${encodeURIComponent(recordId)}?saved=1`);
}
