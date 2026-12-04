import { describe, expect, it } from "vitest";

import { type RateLimitStore, decide, friendlyRetry, hit, windowStart } from "@/lib/rate-limit";

/** A fake database table: the limiter keeps no state of its own, so the count lives only here. */
function fakeStore() {
  const rows = new Map<string, number>();
  const calls: string[] = [];
  const store: RateLimitStore = {
    async increment(key, start) {
      const k = `${key}|${start.toISOString()}`;
      calls.push(k);
      rows.set(k, (rows.get(k) ?? 0) + 1);
      return rows.get(k)!;
    },
  };
  return { store, rows, calls };
}

const rule = { limit: 3, windowSeconds: 60 };

describe("rate limiting (counted in the database)", () => {
  it("aligns windows", () => {
    expect(windowStart(new Date("2026-12-04T10:00:59Z"), 60).toISOString()).toBe("2026-12-04T10:00:00.000Z");
    expect(windowStart(new Date("2026-12-04T10:01:00Z"), 60).toISOString()).toBe("2026-12-04T10:01:00.000Z");
  });

  it("allows up to the limit, then refuses with a retry time", async () => {
    const { store, calls } = fakeStore();
    const now = new Date("2026-12-04T10:00:20Z");
    const results = [];
    for (let i = 0; i < 4; i++) results.push(await hit(store, "signin:1.2.3.4", rule, now));
    expect(results.slice(0, 3).every((r) => r.allowed)).toBe(true);
    expect(results[3]).toEqual({ allowed: false, count: 4, retryAfterSeconds: 40 });
    // every request went to the store: nothing counted in memory
    expect(calls).toHaveLength(4);
  });

  it("counts across separate limiter calls, because the count comes back from the store", async () => {
    const { store, rows } = fakeStore();
    const now = new Date("2026-12-04T10:00:00Z");
    rows.set(`k|${windowStart(now, 60).toISOString()}`, 3); // e.g. three earlier requests on another server
    expect((await hit(store, "k", rule, now)).allowed).toBe(false);
  });

  it("starts fresh in the next window and keeps keys separate", async () => {
    const { store } = fakeStore();
    const t0 = new Date("2026-12-04T10:00:00Z");
    for (let i = 0; i < 4; i++) await hit(store, "a", rule, t0);
    expect((await hit(store, "a", rule, new Date("2026-12-04T10:01:00Z"))).allowed).toBe(true);
    expect((await hit(store, "b", rule, t0)).allowed).toBe(true);
  });

  it("decides and words the message plainly", () => {
    expect(decide(3, rule, new Date()).allowed).toBe(true);
    expect(friendlyRetry(30)).toMatch(/in a minute/);
    expect(friendlyRetry(600)).toMatch(/10 minutes/);
  });
});
