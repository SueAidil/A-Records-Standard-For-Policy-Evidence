import { z } from "zod";

/**
 * Server environment variables (ARCHITECTURE.md §11).
 * Ticket 2 adds the Neon Auth pair. Later tickets add ANTHROPIC_API_KEY / VOYAGE_API_KEY / BLOB_READ_WRITE_TOKEN here.
 * Never prefix secrets with NEXT_PUBLIC_.
 */
const serverEnvSchema = z.object({
  DATABASE_URL: z
    .string()
    .url()
    .refine((u) => u.startsWith("postgres://") || u.startsWith("postgresql://"), {
      message: "DATABASE_URL must be a Postgres connection string",
    })
    .optional(),
  NEON_AUTH_BASE_URL: z.string().url().optional(),
  NEON_AUTH_COOKIE_SECRET: z.string().min(32, { message: "must be at least 32 characters" }).optional(),
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse({
    DATABASE_URL: source.DATABASE_URL || undefined,
    NEON_AUTH_BASE_URL: source.NEON_AUTH_BASE_URL || undefined,
    NEON_AUTH_COOKIE_SECRET: source.NEON_AUTH_COOKIE_SECRET || undefined,
  });
  if (!result.success) {
    // Report which variable is wrong, never its value.
    const names = result.error.issues.map((i) => i.path.join(".")).join(", ");
    throw new Error(`Invalid server environment variables: ${names}`);
  }
  return result.data;
}

export function getServerEnv(): ServerEnv {
  return parseServerEnv(process.env);
}
