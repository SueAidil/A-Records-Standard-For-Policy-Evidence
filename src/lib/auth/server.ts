import "server-only";

import { createNeonAuth } from "@neon/auth/next/server";

import { getServerEnv } from "@/lib/env";

/**
 * Managed sign-in (Neon Auth, D5). We never write password or hashing code ourselves.
 * Created lazily so a build without auth variables still succeeds; any request that needs
 * sign-in then fails with a logged configuration error instead.
 */
let instance: ReturnType<typeof createNeonAuth> | undefined;

export function getAuth() {
  if (!instance) {
    const { NEON_AUTH_BASE_URL, NEON_AUTH_COOKIE_SECRET } = getServerEnv();
    if (!NEON_AUTH_BASE_URL || !NEON_AUTH_COOKIE_SECRET) {
      throw new Error("Neon Auth is not configured (NEON_AUTH_BASE_URL / NEON_AUTH_COOKIE_SECRET)");
    }
    instance = createNeonAuth({
      baseUrl: NEON_AUTH_BASE_URL,
      cookies: { secret: NEON_AUTH_COOKIE_SECRET },
      logLevel: "warn",
    });
  }
  return instance;
}
