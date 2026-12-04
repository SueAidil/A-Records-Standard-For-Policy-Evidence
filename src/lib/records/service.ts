import "server-only";

import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";

import type { AppUser, Role } from "@/lib/auth/access";
import { AccessError } from "@/lib/auth/access";
import { writeAudit } from "@/lib/audit";
import { getDb } from "@/lib/db/client";
import { CLASSIFICATIONS, records } from "@/lib/db/schema";

import { type RecordInput, completeness } from "./metadata-standard";

/** Roles that may register and edit records (ARCHITECTURE.md §3: records officer; admin has "all"). */
export const RECORD_EDITORS: readonly Role[] = ["records_officer", "admin"];

export class DuplicateRecordIdError extends Error {
  constructor(public readonly recordId: string) {
    super(`Record ID ${recordId} already exists`);
    this.name = "DuplicateRecordIdError";
  }
}

/** Classifications at or below the user's clearance; used inside every query (never filtered afterwards). */
export function visibleClassifications(user: AppUser) {
  return CLASSIFICATIONS.slice(0, CLASSIFICATIONS.indexOf(user.clearance) + 1);
}

export type RecordFilters = { policyArea?: string; documentType?: string; status?: string; incompleteOnly?: boolean };

const LIST_COLUMNS = {
  id: records.id,
  recordId: records.recordId,
  title: records.title,
  documentType: records.documentType,
  policyArea: records.policyArea,
  status: records.status,
  accessClassification: records.accessClassification,
  metadataComplete: records.metadataComplete,
  updatedAt: records.updatedAt,
  // the fields completeness() needs, so the list can show what is missing
  keywords: records.keywords,
  summary: records.summary,
  authoringAgency: records.authoringAgency,
  dateCreated: records.dateCreated,
  dateApproved: records.dateApproved,
  retentionCategory: records.retentionCategory,
  evidenceContext: records.evidenceContext,
};

export async function listRecords(user: AppUser, filters: RecordFilters = {}) {
  const conditions = [inArray(records.accessClassification, visibleClassifications(user))];
  if (filters.policyArea) conditions.push(eq(records.policyArea, filters.policyArea));
  if (filters.documentType) conditions.push(eq(records.documentType, filters.documentType));
  if (filters.status) conditions.push(sql`${records.status} = ${filters.status}`);
  if (filters.incompleteOnly) conditions.push(eq(records.metadataComplete, false));

  const rows = await getDb()
    .select(LIST_COLUMNS)
    .from(records)
    .where(and(...conditions))
    .orderBy(asc(records.metadataComplete), desc(records.updatedAt))
    .limit(500);

  return rows.map((r) => ({ ...r, completeness: completeness(r) }));
}

/** Returns null when the record does not exist OR is above the user's clearance (callers answer 404). */
export async function getRecord(user: AppUser, recordId: string) {
  const [row] = await getDb()
    .select()
    .from(records)
    .where(and(eq(records.recordId, recordId.toUpperCase()), inArray(records.accessClassification, visibleClassifications(user))))
    .limit(1);
  return row ?? null;
}

function assertEditor(user: AppUser) {
  if (!RECORD_EDITORS.includes(user.role)) throw new AccessError(403);
}

function assertCanClassify(user: AppUser, input: RecordInput) {
  // Nobody can create a record they would not be allowed to see.
  if (!visibleClassifications(user).includes(input.accessClassification)) throw new AccessError(403);
}

function isUniqueViolation(err: unknown): boolean {
  const e = err as { code?: string; cause?: { code?: string } };
  return e?.code === "23505" || e?.cause?.code === "23505";
}

export async function createRecord(user: AppUser, input: RecordInput) {
  assertEditor(user);
  assertCanClassify(user, input);
  const metadataComplete = completeness(input).complete;
  try {
    const [row] = await getDb()
      .insert(records)
      .values({ ...input, metadataComplete, createdBy: user.id })
      .returning({ id: records.id, recordId: records.recordId });
    await writeAudit({ actorId: user.id, action: "record_registered", entity: "record", entityId: row!.recordId, detail: { metadataComplete } });
    return row!;
  } catch (err) {
    if (isUniqueViolation(err)) throw new DuplicateRecordIdError(input.recordId);
    throw err;
  }
}

/** Edits metadata only (never files). The Record ID cannot change once registered. */
export async function updateRecord(user: AppUser, recordId: string, input: RecordInput) {
  assertEditor(user);
  const existing = await getRecord(user, recordId);
  if (!existing) throw new AccessError(404);
  assertCanClassify(user, input);

  const { recordId: _ignored, ...changes } = input;
  void _ignored;
  const metadataComplete = completeness({ ...changes, recordId: existing.recordId }).complete;
  await getDb()
    .update(records)
    .set({ ...changes, metadataComplete })
    .where(eq(records.id, existing.id));

  const changed = (Object.keys(changes) as (keyof typeof changes)[]).filter(
    (k) => JSON.stringify(existing[k as keyof typeof existing] ?? null) !== JSON.stringify(changes[k] ?? null),
  );
  await writeAudit({ actorId: user.id, action: "record_metadata_edited", entity: "record", entityId: existing.recordId, detail: { changed, metadataComplete } });
  return { recordId: existing.recordId, metadataComplete };
}
