import { log } from "./log";

/**
 * Safe errors (ARCHITECTURE.md §9): the user sees a plain message and a reference code;
 * the real detail is logged privately under the same code.
 */
export type SafeError = {
  error: string;
  reference: string;
};

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I to avoid misreading

export function newReference(): string {
  const bytes = new Uint8Array(8);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const b of bytes) out += ALPHABET[b % ALPHABET.length];
  return `ERR-${out.slice(0, 4)}-${out.slice(4)}`;
}

export const GENERIC_MESSAGE = "Something went wrong. Please try again, and quote the reference if it keeps happening.";

/** Log the real error and return only what the user may see. */
export function toSafeError(err: unknown, context: Record<string, unknown> = {}, userMessage = GENERIC_MESSAGE): SafeError {
  const reference = newReference();
  log("error", "request failed", { reference, err, ...context });
  return { error: userMessage, reference };
}
