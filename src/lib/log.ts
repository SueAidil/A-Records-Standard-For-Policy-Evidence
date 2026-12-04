/**
 * Server-side structured logging. Detail goes here (Vercel logs), never to the user.
 */
type Level = "info" | "warn" | "error";

export function log(level: Level, message: string, context: Record<string, unknown> = {}) {
  const entry = { level, message, at: new Date().toISOString(), ...context };
  const line = JSON.stringify(entry, (_key, value) =>
    value instanceof Error ? { name: value.name, message: value.message, stack: value.stack } : value,
  );
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.info(line);
}
