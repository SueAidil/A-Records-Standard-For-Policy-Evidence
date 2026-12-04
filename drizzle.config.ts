import { defineConfig } from "drizzle-kit";

// Generating migrations needs no database. Applying them (db:migrate) is done by the project owner only,
// on the Neon dev branch first (AGENTS.md).
export default defineConfig({
  schema: "./src/lib/db/schema.ts",
  out: "./db/migrations",
  dialect: "postgresql",
  dbCredentials: { url: process.env.DATABASE_URL ?? "postgresql://not-configured@localhost/none" },
  strict: true,
  verbose: true,
});
