import { NextResponse } from "next/server";

import { ACCESS_MESSAGES, AccessError } from "@/lib/auth/access";
import { toSafeError } from "@/lib/errors";
import { RateLimitError, friendlyRetry } from "@/lib/rate-limit";

/**
 * Wraps an API route so access, rate-limit and unexpected errors all become safe JSON responses.
 * Unexpected errors are logged with a reference code (ARCHITECTURE.md §9).
 */
export function withApi<Args extends unknown[]>(route: string, handler: (...args: Args) => Promise<Response>) {
  return async (...args: Args): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (err) {
      return errorResponse(err, route);
    }
  };
}

export function errorResponse(err: unknown, route: string): Response {
  if (err instanceof AccessError) {
    return NextResponse.json({ error: ACCESS_MESSAGES[err.status] }, { status: err.status });
  }
  if (err instanceof RateLimitError) {
    return NextResponse.json(
      { error: friendlyRetry(err.retryAfterSeconds) },
      { status: 429, headers: { "Retry-After": String(err.retryAfterSeconds) } },
    );
  }
  return NextResponse.json(toSafeError(err, { route }), { status: 500 });
}

/** Best-effort client IP for rate-limit keys (Vercel sets x-forwarded-for). */
export function clientIp(headers: Headers): string {
  return headers.get("x-forwarded-for")?.split(",")[0]?.trim() || headers.get("x-real-ip") || "unknown";
}
