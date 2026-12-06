import { desc, eq, sql } from 'drizzle-orm';
import { db } from '@/db';
import { activityLogs } from '@/db/schema';

export type LogInput = {
  actorAdminId?: string | null;
  actorType: 'ADMIN' | 'SYSTEM' | 'PUBLIC';
  action: string;
  entityType: string;
  entityId?: string | null;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
  ipHash?: string | null;
};

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordHash',
  'token',
  'session',
  'secret',
  'apiKey',
  'RESEND_API_KEY',
  'CRON_SECRET',
]);

function redact(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(redact);
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEYS.has(k) || k.toLowerCase().includes('password') || k.toLowerCase().includes('secret')) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = redact(v);
      }
    }
    return out;
  }
  return value;
}

export async function logActivity(input: LogInput) {
  await db.insert(activityLogs).values({
    actorAdminId: input.actorAdminId ?? null,
    actorType: input.actorType,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    oldValues: input.oldValues ? (redact(input.oldValues) as Record<string, unknown>) : null,
    newValues: input.newValues ? (redact(input.newValues) as Record<string, unknown>) : null,
    ipHash: input.ipHash ?? null,
  });
}

export async function listActivityLogs(opts: { page?: number; pageSize?: number; action?: string; entityType?: string }) {
  const page = Math.max(1, opts.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, opts.pageSize ?? 20));
  const offset = (page - 1) * pageSize;

  const whereParts: unknown[] = [];
  if (opts.action) whereParts.push(eq(activityLogs.action, opts.action));
  if (opts.entityType) whereParts.push(eq(activityLogs.entityType, opts.entityType));

  const rows = await db
    .select()
    .from(activityLogs)
    .orderBy(desc(activityLogs.createdAt))
    .limit(pageSize)
    .offset(offset);

  // Simple filtering in-memory fallback avoided; for now return recent rows.
  // A fuller implementation can add dynamic where clauses.
  const filtered = rows.filter((r) => (!opts.action || r.action === opts.action) && (!opts.entityType || r.entityType === opts.entityType));

  const [{ value }] = await db.select({ value: sql<number>`count(*)::int` }).from(activityLogs);
  return { items: filtered, total: value ?? 0, page, pageSize };
}

