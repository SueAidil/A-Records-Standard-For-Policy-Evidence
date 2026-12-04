import { describe, expect, it } from "vitest";

import { parseServerEnv } from "@/lib/env";

describe("server environment", () => {
  it("accepts a Postgres connection string", () => {
    const env = parseServerEnv({ DATABASE_URL: "postgresql://u:p@ep-x.ap-southeast-1.aws.neon.tech/db?sslmode=require" });
    expect(env.DATABASE_URL).toContain("neon.tech");
  });

  it("treats a missing or empty DATABASE_URL as not configured", () => {
    expect(parseServerEnv({}).DATABASE_URL).toBeUndefined();
    expect(parseServerEnv({ DATABASE_URL: "" }).DATABASE_URL).toBeUndefined();
  });

  it("rejects a non-Postgres URL without echoing its value", () => {
    const bad = "https://secret-host.example/abc";
    expect(() => parseServerEnv({ DATABASE_URL: bad })).toThrow(/DATABASE_URL/);
    try {
      parseServerEnv({ DATABASE_URL: bad });
    } catch (e) {
      expect(String(e)).not.toContain("secret-host");
    }
  });
});
