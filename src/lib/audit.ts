import "server-only";

import { getDb } from "@/lib/db/client";
import { auditLog } from "@/lib/db/schema";
import { log } from "@/lib/log";

/**
 * Append-only audit trail (ARCHITECTURE.md §6). The database refuses UPDATE and DELETE on
 * audit_log (trigger in migration 0001), so entries cannot be changed after they are written.
 */
export async function writeAudit(entry: {
  actorId: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  detail?: Record<string, unknown>;
}): Promise<void> {
  try {
    await getDb()
      .insert(auditLog)
      .values({
        actorFk: entry.actorId,
        action: entry.action,
        entity: entry.entity,
        entityId: entry.entityId ?? null,
        detail: entry.detail ?? null,
      });
  } catch (err) {
    // Never silent (AGENTS.md): an audit failure is logged, and the caller's action still completes.
    log("error", "audit write failed", { err, action: entry.action, entity: entry.entity });
  }
}
