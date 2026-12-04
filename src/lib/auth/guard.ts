import "server-only";

import { eq } from "drizzle-orm";

import { getDb } from "@/lib/db/client";
import { users } from "@/lib/db/schema";

import { AccessError, type AccessRequest, type AppUser, decideAccess } from "./access";
import { getAuth } from "./server";

/**
 * The signed-in app user, or null. A valid sign-in without a matching row in `users`
 * (i.e. not invited) is treated as signed out.
 */
export async function getCurrentUser(): Promise<AppUser | null> {
  const { data: session } = await getAuth().getSession();
  const authUserId = session?.user?.id;
  if (!authUserId) return null;

  const [row] = await getDb()
    .select({ id: users.id, name: users.name, email: users.email, role: users.role, clearance: users.clearance })
    .from(users)
    .where(eq(users.authUserId, String(authUserId)))
    .limit(1);
  return row ?? null;
}

/** Throws AccessError(401/403/404) unless the request is allowed; returns the user otherwise. */
export async function requireAccess(req: AccessRequest = {}): Promise<AppUser> {
  const user = await getCurrentUser();
  const decision = decideAccess(user, req);
  if (!decision.allowed) throw new AccessError(decision.status);
  return user as AppUser;
}
