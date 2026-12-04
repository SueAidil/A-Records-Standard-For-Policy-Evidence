import { z } from "zod";

/**
 * Server environment variables (ARCHITECTURE.md §11).
 * Later tickets add ANTHROPIC_API_KEY / VOYAGE_API_KEY / BLOB_READ_WRITE_TOKEN here.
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
});

export type ServerEnv = z.infer<typeof serverEnvSchema>;

export function parseServerEnv(source: Record<string, string | undefined>): ServerEnv {
  const result = serverEnvSchema.safeParse({
    DATABASE_URL: source.DATABASE_URL || undefined,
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
