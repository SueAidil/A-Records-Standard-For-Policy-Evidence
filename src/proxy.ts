import { type NextRequest, NextResponse } from "next/server";

import { isOriginAllowed, isProtectedPage } from "@/lib/auth/origin";
import { getAuth } from "@/lib/auth/server";

/**
 * Next.js 16 "proxy" (formerly middleware). Runs before every request (ARCHITECTURE.md §9):
 * 1. data-changing API calls must come from our own site (Origin check);
 * 2. protected pages need a session, otherwise the visitor goes to /sign-in.
 * Role and clearance are checked again on the server for every page and route (guard.ts).
 */
export default async function proxy(req: NextRequest) {
  const allowed = isOriginAllowed({
    method: req.method,
    pathname: req.nextUrl.pathname,
    requestOrigin: req.nextUrl.origin,
    originHeader: req.headers.get("origin"),
  });
  if (!allowed) {
    return NextResponse.json({ error: "Request refused." }, { status: 403 });
  }

  if (isProtectedPage(req.nextUrl.pathname)) {
    return getAuth().middleware({ loginUrl: "/sign-in" })(req);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};
