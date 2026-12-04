import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { getDb } from "@/lib/db/client";
import { getServerEnv } from "@/lib/env";
import { toSafeError } from "@/lib/errors";

export const dynamic = "force-dynamic";

/**
 * Health check: reports whether the database is reachable. Returns no data from it.
 */
export async function GET() {
  const startedAt = Date.now();

  let configured = false;
  try {
    configured = Boolean(getServerEnv().DATABASE_URL);
  } catch (err) {
    return NextResponse.json({ app: "ok", database: "misconfigured", ...toSafeError(err, { route: "health" }) }, { status: 503 });
  }

  if (!configured) {
    return NextResponse.json({ app: "ok", database: "not_configured" }, { status: 503 });
  }

  try {
    await getDb().execute(sql`select 1`);
    return NextResponse.json({ app: "ok", database: "ok", latencyMs: Date.now() - startedAt });
  } catch (err) {
    return NextResponse.json({ app: "ok", database: "unreachable", ...toSafeError(err, { route: "health" }) }, { status: 503 });
  }
}
