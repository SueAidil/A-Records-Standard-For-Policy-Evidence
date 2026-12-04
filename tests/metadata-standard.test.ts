import { describe, expect, it } from "vitest";

import {
  CATEGORIES,
  FIELDS,
  REQUIRED_TO_COMPLETE,
  completeness,
  formToInput,
  isSearchable,
  keywordsFromText,
  recordInputSchema,
} from "@/lib/records/metadata-standard";

const full = {
  recordId: "KPM-POL-2026-0001",
  title: "Guidelines on Digital Learning in Schools",
  documentType: "guideline",
  keywords: ["digital education", "devices"],
  summary: "Sets out how schools roll out digital learning.",
  policyArea: "digital_education",
  authoringAgency: "Ministry of Education Malaysia",
  author: null,
  dateCreated: "2026-01-10",
  dateApproved: "2026-02-01",
  status: "active" as const,
  retentionCategory: "permanent",
  accessClassification: "PUBLIC" as const,
  evidenceContext: "Evidence for the digital education blueprint review.",
  findings: null,
  relatedDecision: null,
};

describe("the records standard", () => {
  it("covers every category from the brief and every field has a category", () => {
    expect([...CATEGORIES]).toEqual(["Identification", "Description", "Context", "Temporal", "Management", "Access", "Evidence"]);
    for (const c of CATEGORIES) expect(FIELDS.some((f) => f.category === c), c).toBe(true);
  });

  it("includes the brief's required elements", () => {
    const labels = FIELDS.map((f) => f.label);
    for (const l of ["Record ID", "Title", "Document type", "Policy area", "Subject / keywords", "Authoring agency", "Date created", "Date approved / issued", "Record status", "Access classification", "Retention category", "Summary / abstract", "Evidence context", "Related policy or decision"]) {
      expect(labels, l).toContain(l);
    }
  });
});

describe("completeness", () => {
  it("is 100% and complete when every required field is filled", () => {
    expect(completeness(full)).toEqual({ percent: 100, complete: true, missing: [] });
  });

  it("names each missing required field and lowers the score", () => {
    const c = completeness({ ...full, summary: null, keywords: [], retentionCategory: "  " });
    expect(c.complete).toBe(false);
    expect(c.missing.map((m) => m.label)).toEqual(["Subject / keywords", "Summary / abstract", "Retention category"]);
    expect(c.percent).toBe(Math.round(((REQUIRED_TO_COMPLETE.length - 3) / REQUIRED_TO_COMPLETE.length) * 100));
  });

  it("ignores optional fields", () => {
    expect(completeness({ ...full, author: null, findings: null, relatedDecision: null }).complete).toBe(true);
  });
});

describe("searchable rule (BRIEF.md)", () => {
  it("needs complete metadata AND active or superseded status", () => {
    expect(isSearchable(full)).toBe(true);
    expect(isSearchable({ ...full, status: "superseded" })).toBe(true);
    expect(isSearchable({ ...full, status: "draft" })).toBe(false);
    expect(isSearchable({ ...full, status: "withdrawn" })).toBe(false);
    expect(isSearchable({ ...full, evidenceContext: null })).toBe(false);
  });
});

describe("validation", () => {
  it("accepts a valid record and normalises the Record ID to upper case", () => {
    const r = recordInputSchema.parse({ ...full, recordId: "kpm-pol-2026-0001" });
    expect(r.recordId).toBe("KPM-POL-2026-0001");
  });

  it("rejects a badly formed Record ID", () => {
    for (const id of ["KPM-2026-0001", "KPM-POL-26-0001", "KPM POL 2026 0001", ""]) {
      expect(recordInputSchema.safeParse({ ...full, recordId: id }).success, id).toBe(false);
    }
  });

  it("rejects values outside the controlled lists", () => {
    expect(recordInputSchema.safeParse({ ...full, documentType: "memo" }).success).toBe(false);
    expect(recordInputSchema.safeParse({ ...full, policyArea: "sports" }).success).toBe(false);
    expect(recordInputSchema.safeParse({ ...full, status: "approved" }).success).toBe(false);
    expect(recordInputSchema.safeParse({ ...full, accessClassification: "SECRET" }).success).toBe(false);
  });

  it("lets a draft be saved with only the basics", () => {
    const r = recordInputSchema.safeParse({
      recordId: "KPM-CIR-2026-0002",
      title: "Circular on school hours",
      documentType: "circular",
      policyArea: "governance_finance",
      authoringAgency: "KPM",
      dateCreated: "2026-03-01",
      status: "draft",
      accessClassification: "PUBLIC",
    });
    expect(r.success).toBe(true);
    if (r.success) expect(completeness(r.data).complete).toBe(false);
  });

  it("turns a submitted form into clean input (keywords split, blanks become null)", () => {
    const f = new FormData();
    for (const [k, v] of Object.entries({ ...full, keywords: "digital education, devices; devices\nteachers", summary: "  ", retentionCategory: "" })) {
      f.set(k, v === null ? "" : String(v));
    }
    const parsed = recordInputSchema.parse(formToInput(f));
    expect(parsed.keywords).toEqual(["digital education", "devices", "teachers"]);
    expect(parsed.summary).toBeNull();
    expect(parsed.retentionCategory).toBeNull();
  });

  it("de-duplicates keywords", () => {
    expect(keywordsFromText("a, b, a;b")).toEqual(["a", "b"]);
  });
});
