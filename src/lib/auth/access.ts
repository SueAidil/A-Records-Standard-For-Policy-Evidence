/**
 * Access decisions (ARCHITECTURE.md §3). Pure functions: no database, no cookies, so every
 * role × classification case is unit-tested. Server code calls these through guard.ts.
 *
 * Status codes:
 *   401 signed out (or signed in but not an invited app user)
 *   403 signed in, but the role may not use this action
 *   404 the record is above the user's clearance: we never confirm it exists
 */
import { CLASSIFICATIONS, ROLES, canSeeClassification } from "@/lib/db/schema";

export type Role = (typeof ROLES)[number];
export type Classification = (typeof CLASSIFICATIONS)[number];

export type AppUser = {
  id: string;
  name: string;
  email: string;
  role: Role;
  clearance: Classification;
};

export type AccessRequest = {
  /** Roles allowed for the action. Omit for "any signed-in app user". */
  roles?: readonly Role[];
  /** Classification of the record being touched, if any. */
  classification?: Classification;
};

export type AccessDecision = { allowed: true } | { allowed: false; status: 401 | 403 | 404 };

export function decideAccess(user: AppUser | null, req: AccessRequest = {}): AccessDecision {
  if (!user) return { allowed: false, status: 401 };
  if (req.roles && !req.roles.includes(user.role)) return { allowed: false, status: 403 };
  if (req.classification && !canSeeClassification(req.classification, user.clearance)) {
    return { allowed: false, status: 404 };
  }
  return { allowed: true };
}

/** Thrown by guard helpers; converted to a JSON response by the API wrapper. */
export class AccessError extends Error {
  constructor(public readonly status: 401 | 403 | 404) {
    super(status === 401 ? "Sign-in required" : status === 403 ? "Not allowed" : "Not found");
    this.name = "AccessError";
  }
}

export const ACCESS_MESSAGES: Record<401 | 403 | 404, string> = {
  401: "Please sign in.",
  403: "Your role does not allow this action.",
  404: "Not found.",
};
