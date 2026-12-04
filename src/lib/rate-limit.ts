/**
 * Rate limiting counted in the database, never in server memory (ARCHITECTURE.md §9, §10).
 * Fixed windows: one row per (key, window start); each request adds 1 in a single upsert.
 */
import { sql } from "drizzle-orm";

export type RateLimitRule = { limit: number; windowSeconds: number };

export const RULES = {
  signIn: { limit: 10, windowSeconds: 15 * 60 },
  passwordReset: { limit: 5, windowSeconds: 60 * 60 },
  ask: { limit: 30, windowSeconds: 60 * 60 }, // used from T5
  upload: { limit: 20, windowSeconds: 60 * 60 }, // used from T4
} as const satisfies Record<string, RateLimitRule>;

export type RateLimitResult = { allowed: true; count: number } | { allowed: false; count: number; retryAfterSeconds: number };

export function windowStart(now: Date, windowSeconds: number): Date {
  const ms = windowSeconds * 1000;
  return new Date(Math.floor(now.getTime() / ms) * ms);
}

export function decide(count: number, rule: RateLimitRule, now: Date): RateLimitResult {
  if (count <= rule.limit) return { allowed: true, count };
  const end = windowStart(now, rule.windowSeconds).getTime() + rule.windowSeconds * 1000;
  return { allowed: false, count, retryAfterSeconds: Math.max(1, Math.ceil((end - now.getTime()) / 1000)) };
}

/** Minimal database surface, so tests can supply a fake and prove nothing is held in memory. */
export type RateLimitStore = {
  increment(key: string, windowStartAt: Date): Promise<number>;
};

export async function hit(store: RateLimitStore, key: string, rule: RateLimitRule, now = new Date()): Promise<RateLimitResult> {
  const count = await store.increment(key, windowStart(now, rule.windowSeconds));
  return decide(count, rule, now);
}

/** The real store: one atomic upsert per request in Postgres. */
export function dbStore(db: { execute: (q: ReturnType<typeof sql>) => Promise<unknown> }): RateLimitStore {
  return {
    async increment(key, windowStartAt) {
      const result = (await db.execute(sql`
        insert into rate_limit_buckets (key, window_start, count)
        values (${key}, ${windowStartAt.toISOString()}, 1)
        on conflict (key, window_start) do update set count = rate_limit_buckets.count + 1
        returning count
      `)) as { rows?: { count: number | string }[] };
      const row = result.rows?.[0];
      if (!row) throw new Error("rate limit upsert returned no row");
      return Number(row.count);
    },
  };
}

export class RateLimitError extends Error {
  constructor(public readonly retryAfterSeconds: number) {
    super("Too many requests");
    this.name = "RateLimitError";
  }
}

export function friendlyRetry(seconds: number): string {
  const minutes = Math.ceil(seconds / 60);
  return minutes <= 1 ? "Too many attempts. Please try again in a minute." : `Too many attempts. Please try again in ${minutes} minutes.`;
}
