import "server-only";

import { createNeonAuth } from "@neon/auth/next/server";

import { getServerEnv, resolveCookieSecret } from "@/lib/env";

/**
 * Managed sign-in (Neon Auth, D5). We never write password or hashing code ourselves.
 * Created lazily so a build without auth variables still succeeds; any request that needs
 * sign-in then fails with a logged configuration error instead.
 */
let instance: ReturnType<typeof createNeonAuth> | undefined;

export function getAuth() {
  if (!instance) {
    const env = getServerEnv();
    const secret = resolveCookieSecret(env, process.env.VERCEL_ENV);
    if (!env.NEON_AUTH_BASE_URL || !secret) {
      throw new Error("Neon Auth is not configured (NEON_AUTH_BASE_URL / NEON_AUTH_COOKIE_SECRET)");
    }
    instance = createNeonAuth({
      baseUrl: env.NEON_AUTH_BASE_URL,
      cookies: { secret },
      logLevel: "warn",
    });
  }
  return instance;
}
