import "server-only";

import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";

import { getServerEnv } from "@/lib/env";
import * as schema from "./schema";

let cached: ReturnType<typeof createDb> | undefined;

function createDb(url: string) {
  return drizzle(neon(url), { schema });
}

/**
 * Server-only database handle. The connection string never reaches the browser:
 * this module imports "server-only", so a client bundle that imports it fails the build.
 */
export function getDb() {
  if (!cached) {
    const { DATABASE_URL } = getServerEnv();
    if (!DATABASE_URL) {
      throw new Error("DATABASE_URL is not configured");
    }
    cached = createDb(DATABASE_URL);
  }
  return cached;
}
