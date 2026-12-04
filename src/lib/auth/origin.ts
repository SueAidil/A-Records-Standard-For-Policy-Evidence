/**
 * Origin check for data-changing API requests (ARCHITECTURE.md §9).
 * Browsers send an Origin header on POST/PUT/PATCH/DELETE; a request that changes data must
 * come from our own site. Auth routes (/api/auth/*) are checked by the auth service itself, and
 * Next.js checks Server Actions on its own.
 */
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function isOriginAllowed(input: {
  method: string;
  pathname: string;
  requestOrigin: string;
  originHeader: string | null;
}): boolean {
  if (!UNSAFE_METHODS.has(input.method.toUpperCase())) return true;
  if (!input.pathname.startsWith("/api/")) return true;
  if (input.pathname.startsWith("/api/auth/")) return true;
  if (!input.originHeader) return false;
  return input.originHeader === input.requestOrigin;
}

/** Pages that need a signed-in user. API routes check sign-in inside each handler instead. */
export const PROTECTED_PAGE_PREFIXES = ["/me", "/dashboard", "/records", "/search", "/verify", "/evaluation"];

export function isProtectedPage(pathname: string): boolean {
  return PROTECTED_PAGE_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}
