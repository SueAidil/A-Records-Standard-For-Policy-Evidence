/**
 * Core tables for Ticket 1 (ARCHITECTURE.md §6): users, records, record_versions, audit_log.
 * Later tickets add chunks, queries and rate-limit tables in their own migrations.
 *
 * Changes ship as generated migration files (npm run db:generate). Never `drizzle-kit push`.
 */
import { sql } from "drizzle-orm";
import {
  bigint,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";

// ---------- Fixed lists (ARCHITECTURE.md §3, §6) ----------

export const ROLES = ["admin", "records_officer", "policy_officer", "evaluator"] as const;

/** Ordered from lowest to highest. A record is visible when its classification <= the user's clearance. */
export const CLASSIFICATIONS = ["PUBLIC", "INTERNAL", "RESTRICTED_SYNTHETIC"] as const;

export const RECORD_STATUSES = ["draft", "active", "superseded", "withdrawn"] as const;

export const PROCESSING_STATUSES = ["pending", "processing", "ready", "failed"] as const;

export const FILE_FORMATS = ["pdf", "docx", "txt"] as const;

export const roleEnum = pgEnum("role", ROLES);
export const classificationEnum = pgEnum("classification", CLASSIFICATIONS);
export const recordStatusEnum = pgEnum("record_status", RECORD_STATUSES);
export const processingStatusEnum = pgEnum("processing_status", PROCESSING_STATUSES);
export const fileFormatEnum = pgEnum("file_format", FILE_FORMATS);

const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

// ---------- users ----------

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  authUserId: text("auth_user_id").unique(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  role: roleEnum("role").notNull(),
  clearance: classificationEnum("clearance").notNull().default("PUBLIC"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

// ---------- records (the records standard; required fields NOT NULL) ----------

export const records = pgTable(
  "records",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    // Identification
    recordId: text("record_id").notNull().unique(), // e.g. KPM-POL-2026-0001 (format rule in Ticket 3)
    title: text("title").notNull(),
    // Description
    documentType: text("document_type").notNull(),
    keywords: text("keywords").array().notNull().default(sql`'{}'::text[]`),
    summary: text("summary"),
    // Context
    policyArea: text("policy_area").notNull(),
    authoringAgency: text("authoring_agency").notNull(),
    author: text("author"),
    // Temporal
    dateCreated: date("date_created").notNull(),
    dateApproved: date("date_approved"),
    // Management
    status: recordStatusEnum("status").notNull().default("draft"),
    retentionCategory: text("retention_category"),
    // Access
    accessClassification: classificationEnum("access_classification").notNull().default("PUBLIC"),
    // Evidence
    evidenceContext: text("evidence_context"),
    findings: text("findings"),
    relatedDecision: text("related_decision"),
    // Computed by the metadata standard module (Ticket 3); feeds the searchable rule
    metadataComplete: boolean("metadata_complete").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id),
    ...timestamps,
  },
  (t) => [
    index("records_policy_area_idx").on(t.policyArea),
    index("records_status_idx").on(t.status),
  ],
);

// ---------- record_versions (append-only; never overwrite or delete once cited) ----------

export const recordVersions = pgTable(
  "record_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    recordFk: uuid("record_fk")
      .notNull()
      .references(() => records.id, { onDelete: "restrict" }),
    versionLabel: text("version_label").notNull(),
    fileKey: text("file_key").notNull(),
    fileName: text("file_name").notNull(),
    fileFormat: fileFormatEnum("file_format").notNull(),
    sizeBytes: bigint("size_bytes", { mode: "number" }).notNull(),
    sha256: text("sha256").notNull(),
    sourceReference: text("source_reference"),
    processingStatus: processingStatusEnum("processing_status").notNull().default("pending"),
    processingError: text("processing_error"),
    isCurrent: boolean("is_current").notNull().default(false),
    uploadedBy: uuid("uploaded_by").references(() => users.id),
    uploadedAt: timestamp("uploaded_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("record_versions_label_uq").on(t.recordFk, t.versionLabel),
    uniqueIndex("record_versions_sha_uq").on(t.recordFk, t.sha256),
    // At most one current version per record
    uniqueIndex("record_versions_one_current_uq").on(t.recordFk).where(sql`${t.isCurrent}`),
  ],
);

// ---------- audit_log (append-only) ----------

export const auditLog = pgTable(
  "audit_log",
  {
    id: bigint("id", { mode: "number" }).primaryKey().generatedAlwaysAsIdentity(),
    actorFk: uuid("actor_fk").references(() => users.id),
    action: text("action").notNull(),
    entity: text("entity").notNull(),
    entityId: text("entity_id"),
    detail: jsonb("detail"),
    at: timestamp("at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_log_entity_idx").on(t.entity, t.entityId)],
);

// ---------- rate_limit_buckets (counted in the database, never in memory; Ticket 2) ----------

export const rateLimitBuckets = pgTable(
  "rate_limit_buckets",
  {
    key: text("key").notNull(),
    windowStart: timestamp("window_start", { withTimezone: true }).notNull(),
    count: integer("count").notNull().default(0),
  },
  (t) => [primaryKey({ columns: [t.key, t.windowStart] }), index("rate_limit_buckets_window_idx").on(t.windowStart)],
);

/** Clearance check used by later tickets (and tested now): classification <= clearance. */
export function classificationRank(c: (typeof CLASSIFICATIONS)[number]): number {
  return CLASSIFICATIONS.indexOf(c);
}

export function canSeeClassification(
  record: (typeof CLASSIFICATIONS)[number],
  clearance: (typeof CLASSIFICATIONS)[number],
): boolean {
  return classificationRank(record) <= classificationRank(clearance);
}
