/**
 * THE RECORDS STANDARD (research core; ARCHITECTURE.md §0, §6; project brief §5).
 *
 * One definition drives the register form, server validation, the completeness score,
 * the "searchable" rule, the records list flag and (from Ticket 4) the metadata header
 * embedded with every chunk. Change the standard here and everything follows.
 *
 * Two levels of "required":
 *  - toSave:     the minimum to register a record at all (identification + context).
 *  - toComplete: everything the standard requires for a record to be AI-ready.
 *    A record is searchable only when it is complete AND active or superseded.
 *
 * Technical elements (file format, source, checksum) and version belong to each uploaded
 * version (Ticket 4), not to the record.
 */
import { z } from "zod";

import { CLASSIFICATIONS, RECORD_STATUSES } from "@/lib/db/schema";

export const CATEGORIES = [
  "Identification",
  "Description",
  "Context",
  "Temporal",
  "Management",
  "Access",
  "Evidence",
] as const;
export type Category = (typeof CATEGORIES)[number];

export const DOCUMENT_TYPES = {
  circular: "Circular",
  policy_paper: "Policy paper",
  guideline: "Guideline",
  report: "Government report",
  evaluation_report: "Evaluation report",
  research_report: "Research report",
  minutes: "Minutes / decision record",
  other: "Other",
} as const;

export const POLICY_AREAS = {
  curriculum: "Curriculum and assessment",
  digital_education: "Digital education",
  teacher_development: "Teacher development",
  school_infrastructure: "School infrastructure",
  early_childhood: "Early childhood education",
  special_education: "Special and inclusive education",
  tvet: "TVET",
  student_welfare: "Student welfare",
  governance_finance: "Governance and finance",
  other: "Other",
} as const;

export const RETENTION_CATEGORIES = {
  permanent: "Permanent (archival value)",
  long_term: "Long term (25 years)",
  medium_term: "Medium term (7 years)",
  short_term: "Short term (2 years)",
} as const;

export const STATUS_LABELS: Record<(typeof RECORD_STATUSES)[number], string> = {
  draft: "Draft",
  active: "Active",
  superseded: "Superseded",
  withdrawn: "Withdrawn",
};

/** e.g. KPM-POL-2026-0001: agency - type code - year - sequence */
export const RECORD_ID_PATTERN = /^[A-Z]{2,10}-[A-Z]{2,5}-\d{4}-\d{4}$/;
export const RECORD_ID_HINT = "Format AGENCY-TYPE-YEAR-NUMBER, e.g. KPM-POL-2026-0001";

type FieldKind = "text" | "textarea" | "date" | "select" | "keywords";

export type FieldDef = {
  key: keyof RecordMetadata;
  label: string;
  category: Category;
  kind: FieldKind;
  toSave: boolean;
  toComplete: boolean;
  help: string;
  options?: Record<string, string>;
};

export type RecordMetadata = {
  recordId: string;
  title: string;
  documentType: string;
  keywords: string[];
  summary: string | null;
  policyArea: string;
  authoringAgency: string;
  author: string | null;
  dateCreated: string;
  dateApproved: string | null;
  status: (typeof RECORD_STATUSES)[number];
  retentionCategory: string | null;
  accessClassification: (typeof CLASSIFICATIONS)[number];
  evidenceContext: string | null;
  findings: string | null;
  relatedDecision: string | null;
};

const CLASSIFICATION_LABELS: Record<(typeof CLASSIFICATIONS)[number], string> = {
  PUBLIC: "Public",
  INTERNAL: "Internal",
  RESTRICTED_SYNTHETIC: "Restricted (synthetic test data only)",
};

export const FIELDS: readonly FieldDef[] = [
  { key: "recordId", label: "Record ID", category: "Identification", kind: "text", toSave: true, toComplete: true, help: RECORD_ID_HINT },
  { key: "title", label: "Title", category: "Identification", kind: "text", toSave: true, toComplete: true, help: "The document's official title." },
  { key: "documentType", label: "Document type", category: "Description", kind: "select", toSave: true, toComplete: true, help: "What kind of record this is.", options: DOCUMENT_TYPES },
  { key: "keywords", label: "Subject / keywords", category: "Description", kind: "keywords", toSave: false, toComplete: true, help: "Comma-separated, at least one. Use terms an officer would search for." },
  { key: "summary", label: "Summary / abstract", category: "Description", kind: "textarea", toSave: false, toComplete: true, help: "Two to four sentences on what the record says." },
  { key: "policyArea", label: "Policy area", category: "Context", kind: "select", toSave: true, toComplete: true, help: "The main policy area the record serves.", options: POLICY_AREAS },
  { key: "authoringAgency", label: "Authoring agency", category: "Context", kind: "text", toSave: true, toComplete: true, help: "Ministry, division or agency that issued it." },
  { key: "author", label: "Author", category: "Context", kind: "text", toSave: false, toComplete: false, help: "Person or unit, if known." },
  { key: "dateCreated", label: "Date created", category: "Temporal", kind: "date", toSave: true, toComplete: true, help: "When the document was produced." },
  { key: "dateApproved", label: "Date approved / issued", category: "Temporal", kind: "date", toSave: false, toComplete: true, help: "When it was approved or issued." },
  { key: "status", label: "Record status", category: "Management", kind: "select", toSave: true, toComplete: true, help: "Only active and superseded records can be searched.", options: STATUS_LABELS },
  { key: "retentionCategory", label: "Retention category", category: "Management", kind: "select", toSave: false, toComplete: true, help: "How long the record must be kept.", options: RETENTION_CATEGORIES },
  { key: "accessClassification", label: "Access classification", category: "Access", kind: "select", toSave: true, toComplete: true, help: "Users only see records at or below their clearance.", options: CLASSIFICATION_LABELS },
  { key: "evidenceContext", label: "Evidence context", category: "Evidence", kind: "textarea", toSave: false, toComplete: true, help: "What this record is evidence of, and for which policy question." },
  { key: "findings", label: "Key findings", category: "Evidence", kind: "textarea", toSave: false, toComplete: false, help: "Main findings or decisions, if any." },
  { key: "relatedDecision", label: "Related policy or decision", category: "Evidence", kind: "text", toSave: false, toComplete: false, help: "Policy, decision or circular this record supports." },
];

export const REQUIRED_TO_COMPLETE = FIELDS.filter((f) => f.toComplete);

function isFilled(value: unknown): boolean {
  if (Array.isArray(value)) return value.some((v) => String(v).trim().length > 0);
  return value !== null && value !== undefined && String(value).trim().length > 0;
}

export type Completeness = { percent: number; complete: boolean; missing: { key: string; label: string }[] };

/** Share of the standard's required fields that are filled (0–100, whole numbers). */
export function completeness(record: Partial<RecordMetadata>): Completeness {
  const missing = REQUIRED_TO_COMPLETE.filter((f) => !isFilled(record[f.key])).map((f) => ({ key: f.key, label: f.label }));
  const filled = REQUIRED_TO_COMPLETE.length - missing.length;
  return {
    percent: Math.round((filled / REQUIRED_TO_COMPLETE.length) * 100),
    complete: missing.length === 0,
    missing,
  };
}

/** The rule from BRIEF.md: a record is not searchable until its required metadata is complete. */
export function isSearchable(record: Pick<RecordMetadata, "status"> & Partial<RecordMetadata>): boolean {
  return completeness(record).complete && (record.status === "active" || record.status === "superseded");
}

// ---------- Validation (server side; the form uses the same rules) ----------

const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .transform((v) => (v.length ? v : null))
    .nullable()
    .optional()
    .transform((v) => v ?? null);

const optionalDate = z
  .string()
  .trim()
  .transform((v) => (v.length ? v : null))
  .nullable()
  .optional()
  .transform((v) => v ?? null)
  .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), "Use a valid date");

const keyOf = <T extends Record<string, string>>(o: T) => Object.keys(o) as [keyof T & string, ...(keyof T & string)[]];

export const keywordsFromText = (text: string): string[] =>
  Array.from(new Set(text.split(/[,;\n]/).map((k) => k.trim()).filter(Boolean))).slice(0, 30);

export const recordInputSchema = z.object({
  recordId: z.string().trim().toUpperCase().regex(RECORD_ID_PATTERN, RECORD_ID_HINT),
  title: z.string().trim().min(3, "Title is required").max(300),
  documentType: z.enum(keyOf(DOCUMENT_TYPES), { message: "Choose a document type" }),
  keywords: z.array(z.string().trim().min(1).max(60)).max(30).default([]),
  summary: optionalText(2000),
  policyArea: z.enum(keyOf(POLICY_AREAS), { message: "Choose a policy area" }),
  authoringAgency: z.string().trim().min(2, "Authoring agency is required").max(200),
  author: optionalText(200),
  dateCreated: z.string().trim().regex(/^\d{4}-\d{2}-\d{2}$/, "Date created is required"),
  dateApproved: optionalDate,
  status: z.enum(RECORD_STATUSES),
  retentionCategory: z
    .enum(keyOf(RETENTION_CATEGORIES))
    .nullable()
    .optional()
    .transform((v) => v ?? null),
  accessClassification: z.enum(CLASSIFICATIONS),
  evidenceContext: optionalText(2000),
  findings: optionalText(4000),
  relatedDecision: optionalText(300),
});

export type RecordInput = z.infer<typeof recordInputSchema>;

/** Turns a submitted form into the shape the schema expects (empty selects become null). */
export function formToInput(form: FormData): Record<string, unknown> {
  const get = (k: string) => {
    const v = form.get(k);
    return typeof v === "string" ? v : "";
  };
  const orNull = (k: string) => (get(k).trim() ? get(k) : null);
  return {
    recordId: get("recordId"),
    title: get("title"),
    documentType: get("documentType"),
    keywords: keywordsFromText(get("keywords")),
    summary: get("summary"),
    policyArea: get("policyArea"),
    authoringAgency: get("authoringAgency"),
    author: get("author"),
    dateCreated: get("dateCreated"),
    dateApproved: get("dateApproved"),
    status: get("status") || "draft",
    retentionCategory: orNull("retentionCategory"),
    accessClassification: get("accessClassification") || "PUBLIC",
    evidenceContext: get("evidenceContext"),
    findings: get("findings"),
    relatedDecision: get("relatedDecision"),
  };
}

export function labelFor(field: FieldDef["key"], value: string | null | undefined): string {
  if (!value) return "—";
  const def = FIELDS.find((f) => f.key === field);
  return (def?.options as Record<string, string> | undefined)?.[value] ?? value;
}
