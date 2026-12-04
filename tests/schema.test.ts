import { getTableConfig } from "drizzle-orm/pg-core";
import { describe, expect, it } from "vitest";

import {
  CLASSIFICATIONS,
  RECORD_STATUSES,
  ROLES,
  auditLog,
  canSeeClassification,
  recordVersions,
  records,
  users,
} from "@/lib/db/schema";

describe("fixed lists match ARCHITECTURE.md", () => {
  it("roles", () => {
    expect([...ROLES]).toEqual(["admin", "records_officer", "policy_officer", "evaluator"]);
  });
  it("classifications are ordered lowest to highest", () => {
    expect([...CLASSIFICATIONS]).toEqual(["PUBLIC", "INTERNAL", "RESTRICTED_SYNTHETIC"]);
  });
  it("record statuses", () => {
    expect([...RECORD_STATUSES]).toEqual(["draft", "active", "superseded", "withdrawn"]);
  });
});

describe("clearance rule: classification <= clearance", () => {
  const cases: [string, string, boolean][] = [
    ["PUBLIC", "PUBLIC", true],
    ["INTERNAL", "PUBLIC", false],
    ["RESTRICTED_SYNTHETIC", "PUBLIC", false],
    ["PUBLIC", "INTERNAL", true],
    ["INTERNAL", "INTERNAL", true],
    ["RESTRICTED_SYNTHETIC", "INTERNAL", false],
    ["PUBLIC", "RESTRICTED_SYNTHETIC", true],
    ["INTERNAL", "RESTRICTED_SYNTHETIC", true],
    ["RESTRICTED_SYNTHETIC", "RESTRICTED_SYNTHETIC", true],
  ];
  it.each(cases)("record %s, clearance %s → %s", (record, clearance, expected) => {
    expect(
      canSeeClassification(record as (typeof CLASSIFICATIONS)[number], clearance as (typeof CLASSIFICATIONS)[number]),
    ).toBe(expected);
  });
});

describe("table rules", () => {
  it("record_id and email are unique", () => {
    expect(getTableConfig(records).columns.find((c) => c.name === "record_id")?.isUnique).toBe(true);
    expect(getTableConfig(users).columns.find((c) => c.name === "email")?.isUnique).toBe(true);
  });

  it("required record-standard fields are NOT NULL", () => {
    const cols = getTableConfig(records).columns;
    for (const name of ["record_id", "title", "document_type", "policy_area", "authoring_agency", "date_created", "status", "access_classification"]) {
      expect(cols.find((c) => c.name === name)?.notNull, name).toBe(true);
    }
  });

  it("versions: unique label and checksum per record, one current version per record", () => {
    const names = getTableConfig(recordVersions).indexes.map((i) => i.config.name);
    expect(names).toEqual(
      expect.arrayContaining(["record_versions_label_uq", "record_versions_sha_uq", "record_versions_one_current_uq"]),
    );
  });

  it("audit_log exists with the columns the architecture lists", () => {
    const cols = getTableConfig(auditLog).columns.map((c) => c.name);
    expect(cols).toEqual(expect.arrayContaining(["actor_fk", "action", "entity", "entity_id", "detail", "at"]));
  });
});
