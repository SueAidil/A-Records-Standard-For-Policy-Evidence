import { describe, expect, it } from "vitest";

import { type AppUser, type Classification, type Role, decideAccess } from "@/lib/auth/access";
import { CLASSIFICATIONS, ROLES } from "@/lib/db/schema";

const user = (role: Role, clearance: Classification): AppUser => ({
  id: "u1",
  name: "Test",
  email: "t@example.org",
  role,
  clearance,
});

const rank = (c: Classification) => CLASSIFICATIONS.indexOf(c);

describe("decideAccess", () => {
  it("signed out → 401, whatever is asked", () => {
    expect(decideAccess(null)).toEqual({ allowed: false, status: 401 });
    expect(decideAccess(null, { roles: ["admin"], classification: "PUBLIC" })).toEqual({ allowed: false, status: 401 });
  });

  it("any signed-in app user passes when no role or record is involved", () => {
    for (const role of ROLES) expect(decideAccess(user(role, "PUBLIC"))).toEqual({ allowed: true });
  });

  it("wrong role → 403 (checked before the record)", () => {
    expect(decideAccess(user("policy_officer", "PUBLIC"), { roles: ["records_officer"] })).toEqual({ allowed: false, status: 403 });
    expect(decideAccess(user("evaluator", "PUBLIC"), { roles: ["admin"], classification: "RESTRICTED_SYNTHETIC" })).toEqual({
      allowed: false,
      status: 403,
    });
  });

  // Every role × clearance × record classification: visible only when classification <= clearance; otherwise 404.
  for (const role of ROLES) {
    for (const clearance of CLASSIFICATIONS) {
      for (const classification of CLASSIFICATIONS) {
        const expected = rank(classification) <= rank(clearance) ? { allowed: true } : { allowed: false, status: 404 };
        it(`${role} with ${clearance} clearance, record ${classification} → ${expected.allowed ? "allowed" : "404"}`, () => {
          expect(decideAccess(user(role, clearance), { classification })).toEqual(expected);
        });
      }
    }
  }
});
