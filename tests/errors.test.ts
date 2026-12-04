import { afterEach, describe, expect, it, vi } from "vitest";

import { GENERIC_MESSAGE, newReference, toSafeError } from "@/lib/errors";

describe("safe errors", () => {
  afterEach(() => vi.restoreAllMocks());

  it("creates readable reference codes", () => {
    const ref = newReference();
    expect(ref).toMatch(/^ERR-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    expect(newReference()).not.toBe(ref);
  });

  it("never returns the internal message to the user, but logs it with the same reference", () => {
    const spy = vi.spyOn(console, "error").mockImplementation(() => {});
    const secret = "connection to postgres://user:pa55@host failed";

    const safe = toSafeError(new Error(secret), { route: "test" });

    expect(safe.error).toBe(GENERIC_MESSAGE);
    expect(JSON.stringify(safe)).not.toContain("pa55");
    expect(spy).toHaveBeenCalledOnce();
    const logged = String(spy.mock.calls[0]?.[0]);
    expect(logged).toContain(safe.reference);
    expect(logged).toContain(secret);
  });
});
