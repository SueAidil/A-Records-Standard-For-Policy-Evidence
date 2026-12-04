CREATE TYPE "public"."classification" AS ENUM('PUBLIC', 'INTERNAL', 'RESTRICTED_SYNTHETIC');--> statement-breakpoint
CREATE TYPE "public"."file_format" AS ENUM('pdf', 'docx', 'txt');--> statement-breakpoint
CREATE TYPE "public"."processing_status" AS ENUM('pending', 'processing', 'ready', 'failed');--> statement-breakpoint
CREATE TYPE "public"."record_status" AS ENUM('draft', 'active', 'superseded', 'withdrawn');--> statement-breakpoint
CREATE TYPE "public"."role" AS ENUM('admin', 'records_officer', 'policy_officer', 'evaluator');--> statement-breakpoint
CREATE TABLE "audit_log" (
	"id" bigint PRIMARY KEY GENERATED ALWAYS AS IDENTITY (sequence name "audit_log_id_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 9223372036854775807 START WITH 1 CACHE 1),
	"actor_fk" uuid,
	"action" text NOT NULL,
	"entity" text NOT NULL,
	"entity_id" text,
	"detail" jsonb,
	"at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "record_versions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_fk" uuid NOT NULL,
	"version_label" text NOT NULL,
	"file_key" text NOT NULL,
	"file_name" text NOT NULL,
	"file_format" "file_format" NOT NULL,
	"size_bytes" bigint NOT NULL,
	"sha256" text NOT NULL,
	"source_reference" text,
	"processing_status" "processing_status" DEFAULT 'pending' NOT NULL,
	"processing_error" text,
	"is_current" boolean DEFAULT false NOT NULL,
	"uploaded_by" uuid,
	"uploaded_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "records" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"record_id" text NOT NULL,
	"title" text NOT NULL,
	"document_type" text NOT NULL,
	"keywords" text[] DEFAULT '{}'::text[] NOT NULL,
	"summary" text,
	"policy_area" text NOT NULL,
	"authoring_agency" text NOT NULL,
	"author" text,
	"date_created" date NOT NULL,
	"date_approved" date,
	"status" "record_status" DEFAULT 'draft' NOT NULL,
	"retention_category" text,
	"access_classification" "classification" DEFAULT 'PUBLIC' NOT NULL,
	"evidence_context" text,
	"findings" text,
	"related_decision" text,
	"metadata_complete" boolean DEFAULT false NOT NULL,
	"created_by" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "records_record_id_unique" UNIQUE("record_id")
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auth_user_id" text,
	"name" text NOT NULL,
	"email" text NOT NULL,
	"role" "role" NOT NULL,
	"clearance" "classification" DEFAULT 'PUBLIC' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_auth_user_id_unique" UNIQUE("auth_user_id"),
	CONSTRAINT "users_email_unique" UNIQUE("email")
);
--> statement-breakpoint
ALTER TABLE "audit_log" ADD CONSTRAINT "audit_log_actor_fk_users_id_fk" FOREIGN KEY ("actor_fk") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_versions" ADD CONSTRAINT "record_versions_record_fk_records_id_fk" FOREIGN KEY ("record_fk") REFERENCES "public"."records"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "record_versions" ADD CONSTRAINT "record_versions_uploaded_by_users_id_fk" FOREIGN KEY ("uploaded_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "records" ADD CONSTRAINT "records_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_log_entity_idx" ON "audit_log" USING btree ("entity","entity_id");--> statement-breakpoint
CREATE UNIQUE INDEX "record_versions_label_uq" ON "record_versions" USING btree ("record_fk","version_label");--> statement-breakpoint
CREATE UNIQUE INDEX "record_versions_sha_uq" ON "record_versions" USING btree ("record_fk","sha256");--> statement-breakpoint
CREATE UNIQUE INDEX "record_versions_one_current_uq" ON "record_versions" USING btree ("record_fk") WHERE "record_versions"."is_current";--> statement-breakpoint
CREATE INDEX "records_policy_area_idx" ON "records" USING btree ("policy_area");--> statement-breakpoint
CREATE INDEX "records_status_idx" ON "records" USING btree ("status");