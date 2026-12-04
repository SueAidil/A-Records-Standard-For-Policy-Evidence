import { describe, expect, it } from "vitest";

import { parseServerEnv, resolveCookieSecret } from "@/lib/env";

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

describe("auth environment", () => {
  it("requires a cookie secret of at least 32 characters, without echoing it", () => {
    const short = "too-short-secret";
    expect(() => parseServerEnv({ NEON_AUTH_COOKIE_SECRET: short })).toThrow(/NEON_AUTH_COOKIE_SECRET/);
    try {
      parseServerEnv({ NEON_AUTH_COOKIE_SECRET: short });
    } catch (e) {
      expect(String(e)).not.toContain(short);
    }
    expect(parseServerEnv({ NEON_AUTH_COOKIE_SECRET: "x".repeat(32) }).NEON_AUTH_COOKIE_SECRET).toHaveLength(32);
  });
});

describe("cookie secret", () => {
  const db = "postgresql://u:p@ep-x.ap-southeast-1.aws.neon.tech/db";
  it("uses the explicit secret when set", () => {
    expect(resolveCookieSecret({ NEON_AUTH_COOKIE_SECRET: "s".repeat(40), DATABASE_URL: db }, "preview")).toBe("s".repeat(40));
  });
  it("derives a stable 32+ character secret on previews, without containing the database URL", () => {
    const a = resolveCookieSecret({ DATABASE_URL: db }, "preview")!;
    expect(a.length).toBeGreaterThanOrEqual(32);
    expect(resolveCookieSecret({ DATABASE_URL: db }, "preview")).toBe(a);
    expect(a).not.toContain("neon.tech");
    expect(resolveCookieSecret({ DATABASE_URL: `${db}2` }, "preview")).not.toBe(a);
  });
  it("never derives one in production", () => {
    expect(resolveCookieSecret({ DATABASE_URL: db }, "production")).toBeUndefined();
  });
});
