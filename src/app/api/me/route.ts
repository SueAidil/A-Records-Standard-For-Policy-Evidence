import { NextResponse } from "next/server";

import { requireAccess } from "@/lib/auth/guard";
import { withApi } from "@/lib/http";

export const dynamic = "force-dynamic";

/** The signed-in user's role and clearance (only the fields the screen needs). */
export const GET = withApi("api/me", async () => {
  const user = await requireAccess();
  return NextResponse.json({ name: user.name, role: user.role, clearance: user.clearance });
});
