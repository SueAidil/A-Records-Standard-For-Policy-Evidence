import { describe, expect, it } from "vitest";

import { isOriginAllowed, isProtectedPage } from "@/lib/auth/origin";

const base = { requestOrigin: "https://app.example.org" };

describe("Origin check", () => {
  it("lets reads through", () => {
    expect(isOriginAllowed({ ...base, method: "GET", pathname: "/api/records", originHeader: null })).toBe(true);
  });
  it("allows a change from our own site", () => {
    expect(isOriginAllowed({ ...base, method: "POST", pathname: "/api/records", originHeader: "https://app.example.org" })).toBe(true);
  });
  it("refuses a change from another site", () => {
    expect(isOriginAllowed({ ...base, method: "POST", pathname: "/api/records", originHeader: "https://evil.example.com" })).toBe(false);
    expect(isOriginAllowed({ ...base, method: "DELETE", pathname: "/api/records/1", originHeader: "https://evil.example.com" })).toBe(false);
  });
  it("refuses a change with no Origin header", () => {
    expect(isOriginAllowed({ ...base, method: "PATCH", pathname: "/api/records/1", originHeader: null })).toBe(false);
  });
  it("leaves auth routes and page Server Actions to their own checks", () => {
    expect(isOriginAllowed({ ...base, method: "POST", pathname: "/api/auth/sign-in/email", originHeader: null })).toBe(true);
    expect(isOriginAllowed({ ...base, method: "POST", pathname: "/sign-in", originHeader: null })).toBe(true);
  });
});

describe("protected pages", () => {
  it("covers the app's signed-in pages, not the public ones", () => {
    for (const p of ["/me", "/records", "/records/KPM-1", "/search", "/verify/abc", "/evaluation", "/dashboard"]) {
      expect(isProtectedPage(p), p).toBe(true);
    }
    for (const p of ["/", "/sign-in", "/forgot-password", "/reset-password", "/api/health", "/recordsx"]) {
      expect(isProtectedPage(p), p).toBe(false);
    }
  });
});
